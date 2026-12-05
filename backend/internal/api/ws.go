package api

import (
	"context"
	"encoding/json/v2"
	"errors"
	"log"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/coder/websocket"

	"BoothBait/internal/model"
)

const (
	// maxHelloBytes is far more than a Hello needs.
	maxHelloBytes = 4 << 10
	// writeTimeout is how long a message may take to leave before the connection
	// counts as lost.
	writeTimeout = 10 * time.Second
)

// snapshotFunc builds the snapshot of one connection.
type snapshotFunc func(context.Context) (model.Payload, error)

// serveWebSocket waits for a client's Hello, sends it a snapshot and then what
// the hub has for it. The client sends nothing else.
func (s *Server) serveWebSocket(w http.ResponseWriter, r *http.Request) {
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{
		// A page of the server's own host is always accepted.
		OriginPatterns: []string{originPattern(s.config.PublicURL)},
	})
	if err != nil {
		return // Accept has answered.
	}
	client, ok := s.hub.add()
	if !ok {
		_ = conn.Close(websocket.StatusGoingAway, "the server is shutting down")
		return
	}
	defer s.hub.remove(client)
	defer conn.CloseNow()

	hello, ok := s.readHello(r.Context(), conn, client)
	if !ok {
		return
	}
	id, snapshot, err := s.subscribe(r.Context(), hello)
	if err != nil {
		closeFailed(conn, err)
		return
	}
	// Joining before the snapshot is built means that nothing published in between
	// is lost.
	s.hub.join(client, hello.Role, id)
	s.stream(listen(r.Context(), conn, client), conn, client, snapshot)
}

// listen reads from a connection whose client has nothing more to say, which
// also answers its control frames. A message from the client stops it. The
// returned context is cancelled when the client is gone.
//
// websocket.Conn.CloseRead is not used: on a message it closes the connection
// from its own reader, which then waits 15 seconds for itself to end.
func listen(parent context.Context, conn *websocket.Conn, client *client) context.Context {
	ctx, cancel := context.WithCancel(parent)
	go func() {
		if _, _, err := conn.Read(parent); err == nil {
			client.close(int(websocket.StatusPolicyViolation), "nothing may follow the hello")
			return
		}
		cancel()
	}()
	return ctx
}

// readHello reads the client's first message. It closes the connection and
// reports false if that is not a Hello, or does not come in time.
func (s *Server) readHello(ctx context.Context, conn *websocket.Conn, client *client) (model.Hello, bool) {
	conn.SetReadLimit(maxHelloBytes)

	// A read context that expires drops the connection without a close code, so
	// the timeout closes it from the side instead.
	read, watched := make(chan struct{}), make(chan struct{})
	go func() {
		defer close(watched)
		timeout := time.NewTimer(s.helloTimeout)
		defer timeout.Stop()
		select {
		case <-read:
		case <-client.stopped:
			_ = conn.Close(websocket.StatusCode(client.closeCode), client.closeReason)
		case <-timeout.C:
			_ = conn.Close(model.CloseBadHello, "no hello in time")
		}
	}()
	kind, data, err := conn.Read(ctx)
	close(read)
	<-watched
	if err != nil {
		return model.Hello{}, false
	}

	hello, ok := parseHello(kind, data)
	if !ok {
		_ = conn.Close(model.CloseBadHello, "the first message is not a hello")
	}
	return hello, ok
}

// parseHello accepts a text message holding a Hello. Players and tablets need a
// token; a display's is ignored.
func parseHello(kind websocket.MessageType, data []byte) (model.Hello, bool) {
	var hello model.Hello
	if kind != websocket.MessageText ||
		json.Unmarshal(data, &hello, json.RejectUnknownMembers(true)) != nil ||
		hello.Type != model.MsgHello {
		return hello, false
	}
	switch hello.Role {
	case model.RolePlayer, model.RoleTablet:
		return hello, hello.Token != nil && *hello.Token != ""
	case model.RoleDisplay:
		return hello, true
	}
	return hello, false
}

// subscribe returns who a Hello is from, as the id its messages are addressed to,
// and how to build its snapshot.
func (s *Server) subscribe(ctx context.Context, hello model.Hello) (string, snapshotFunc, error) {
	switch hello.Role {
	case model.RolePlayer:
		return byToken(ctx, *hello.Token, s.players.Authenticate, s.playerViews.PlayerSnapshot)
	case model.RoleTablet:
		return byToken(ctx, *hello.Token, s.tablets.Authenticate, s.tabletViews.TabletSnapshot)
	default:
		return "", func(ctx context.Context) (model.Payload, error) { return s.display.snapshot(ctx) }, nil
	}
}

// byToken is subscribe for a role with tokens. Its snapshot checks the token
// again. The first snapshot is built after the connection has joined, so this
// also catches a token revoked before the hub could know whose connection it was.
func byToken[ID ~string, S model.Payload](
	ctx context.Context,
	token string,
	find lookup[ID],
	view func(context.Context, ID) (S, error),
) (string, snapshotFunc, error) {
	id, err := find(ctx, token)
	snapshot := func(ctx context.Context) (model.Payload, error) {
		current, err := find(ctx, token)
		if err != nil {
			return nil, err
		}
		return view(ctx, current)
	}
	return string(id), snapshot, err
}

// stream sends a connection its first snapshot and then its queue, until the
// client goes or the hub stops it.
func (s *Server) stream(ctx context.Context, conn *websocket.Conn, client *client, snapshot snapshotFunc) {
	ping := time.NewTicker(s.pingInterval)
	defer ping.Stop()

	entry := outgoing{snapshot: true}
	for !client.isStopped() {
		data := entry.data
		if entry.snapshot {
			var err error
			if data, err = snapshotMessage(ctx, snapshot); err != nil {
				if ctx.Err() == nil {
					closeFailed(conn, err)
				}
				return
			}
		}
		// A stop beats whatever is waiting, also after a slow snapshot: a revoked
		// client gets nothing more.
		if client.isStopped() {
			break
		}
		if writeMessage(conn, data) != nil {
			return
		}

		select {
		case <-client.stopped:
		case <-ctx.Done():
			return
		case entry = <-client.queue:
		case <-ping.C:
			data, _ := encode(model.Ping{})
			entry = outgoing{data: data}
		}
	}
	_ = conn.Close(websocket.StatusCode(client.closeCode), client.closeReason)
}

// snapshotMessage builds a snapshot and encodes it as a message.
func snapshotMessage(ctx context.Context, snapshot snapshotFunc) ([]byte, error) {
	payload, err := snapshot(ctx)
	if err != nil {
		return nil, err
	}
	data, ok := encode(payload)
	if !ok {
		return nil, errInternal
	}
	return data, nil
}

// writeMessage sends one message. Its context is its own: cancelling a write drops the
// connection without a close code.
func writeMessage(conn *websocket.Conn, data []byte) error {
	ctx, cancel := context.WithTimeout(context.Background(), writeTimeout)
	defer cancel()
	return conn.Write(ctx, websocket.MessageText, data)
}

// closeFailed closes a connection whose token or snapshot could not be had. Only
// a token that is not valid is closed as unauthorized, which makes the client
// drop it.
func closeFailed(conn *websocket.Conn, err error) {
	if apiError, ok := errors.AsType[model.APIError](err); ok && apiError.Code == model.ErrUnauthorized {
		_ = conn.Close(model.CloseUnauthorized, "the token is not valid")
		return
	}
	log.Printf("websocket: %v", err)
	_ = conn.Close(websocket.StatusInternalError, "something went wrong")
}

// originPattern matches the origin of the public URL. The library reads patterns
// as globs, so characters such as the brackets of an IPv6 address are escaped.
func originPattern(publicURL *url.URL) string {
	origin := publicURL.Scheme + "://" + publicURL.Host
	return strings.NewReplacer(`\`, `\\`, `*`, `\*`, `?`, `\?`, `[`, `\[`).Replace(origin)
}
