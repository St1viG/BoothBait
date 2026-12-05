package load

import (
	"context"
	"encoding/json/jsontext"
	"encoding/json/v2"
	"errors"
	"fmt"
	"net"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/coder/websocket"

	"BoothBait/internal/model"
)

// Message is one WebSocket message of the server, with the time it arrived.
type Message struct {
	Type model.MessageType
	// At is the server's time when it sent the message.
	At   model.UnixMs
	Data jsontext.Value
	// Delay is how long it took to arrive, by the clocks of both machines. On one
	// machine that is the true delay, to a millisecond.
	Delay time.Duration
}

// Decode reads the data of the message into v.
func (m Message) Decode(v any) error { return json.Unmarshal(m.Data, v) }

// Handler is called for every message, in order, from the reader of the socket.
// It must not block.
type Handler func(Message)

// SocketOptions change how a socket behaves.
type SocketOptions struct {
	// Stuck sends the hello and then never reads again, like a phone that is
	// frozen in a pocket, to see whether the server copes with a slow consumer. Its
	// receive buffer is made as small as the system allows.
	Stuck bool
	// NoReconnect leaves a dropped socket dropped.
	NoReconnect bool
}

// Sockets are the WebSockets of a load test. They reconnect like the app does and
// count their drops.
type Sockets struct {
	base string
	rec  *Recorder
	ctx  context.Context
	wg   sync.WaitGroup
	open atomic.Int64

	mu    sync.Mutex
	stuck []*Socket
	// suffix is added to the names of the delays recorded, to tell phases apart.
	suffix atomic.Pointer[string]
}

// Phase marks the delays recorded from now on with a suffix, such as " [flood]".
func (s *Sockets) Phase(suffix string) { s.suffix.Store(&suffix) }

func (s *Sockets) delayName(role model.Role, kind model.MessageType) string {
	suffix := ""
	if p := s.suffix.Load(); p != nil {
		suffix = *p
	}
	return fmt.Sprintf("ws %s %s%s", role, kind, suffix)
}

// NewSockets returns a set of sockets that end when ctx is done.
func NewSockets(ctx context.Context, base string, rec *Recorder) *Sockets {
	address := "ws" + strings.TrimPrefix(strings.TrimRight(base, "/"), "http") + "/api/ws"
	return &Sockets{base: address, rec: rec, ctx: ctx}
}

// Connected returns the number of connected sockets.
func (s *Sockets) Connected() int { return int(s.open.Load()) }

// Wait waits for every socket to end, which they do when the context is done.
func (s *Sockets) Wait() { s.wg.Wait() }

// Socket is one connection.
type Socket struct {
	role  model.Role
	token string
	opts  SocketOptions

	mu     sync.Mutex
	closed bool
	conn   *websocket.Conn
	// ended is closed when the socket gave up for good.
	ended chan struct{}
	// lastClose is the close code of the connection that dropped last.
	lastClose atomic.Int64
}

// Ended is closed when the socket will not reconnect.
func (k *Socket) Ended() <-chan struct{} { return k.ended }

// LastClose is the close code of the last drop, or -1.
func (k *Socket) LastClose() int { return int(k.lastClose.Load()) }

// Close drops the connection and stops reconnecting.
func (k *Socket) Close() {
	k.mu.Lock()
	k.closed = true
	conn := k.conn
	k.mu.Unlock()
	if conn != nil {
		conn.CloseNow()
	}
}

func (k *Socket) isClosed() bool {
	k.mu.Lock()
	defer k.mu.Unlock()
	return k.closed
}

// Connect opens a socket and starts reading it. Messages go to handler.
func (s *Sockets) Connect(role model.Role, token string, handler Handler, opts SocketOptions) *Socket {
	k := &Socket{role: role, token: token, opts: opts, ended: make(chan struct{})}
	k.lastClose.Store(-1)
	if opts.Stuck {
		s.mu.Lock()
		s.stuck = append(s.stuck, k)
		s.mu.Unlock()
	}
	s.wg.Add(1)
	go func() {
		defer s.wg.Done()
		defer close(k.ended)
		s.run(k, handler)
	}()
	return k
}

func (s *Sockets) run(k *Socket, handler Handler) {
	for attempt := 0; ; attempt++ {
		if s.ctx.Err() != nil || k.isClosed() {
			return
		}
		if attempt > 0 {
			s.rec.Count("ws reconnect " + string(k.role))
			select {
			case <-time.After(time.Duration(200+attempt*100) * time.Millisecond):
			case <-s.ctx.Done():
				return
			}
		}
		code, err := s.session(k, handler)
		if s.ctx.Err() != nil || k.isClosed() {
			return
		}
		k.lastClose.Store(int64(code))
		s.rec.Count(fmt.Sprintf("ws drop %s %d", k.role, code))
		if err != nil && code == model.CloseUnauthorized {
			return
		}
		if k.opts.NoReconnect {
			return
		}
	}
}

// session is one connection from dial to drop. It returns the close code, or -1
// if the connection did not end with one.
func (s *Sockets) session(k *Socket, handler Handler) (int, error) {
	dial := &websocket.DialOptions{}
	if k.opts.Stuck {
		dial.HTTPClient = &http.Client{Transport: &http.Transport{
			DialContext: func(ctx context.Context, network, address string) (net.Conn, error) {
				conn, err := (&net.Dialer{}).DialContext(ctx, network, address)
				if tcp, ok := conn.(*net.TCPConn); ok {
					_ = tcp.SetReadBuffer(1)
				}
				return conn, err
			},
		}}
	}
	dialCtx, cancel := context.WithTimeout(s.ctx, 20*time.Second)
	conn, _, err := websocket.Dial(dialCtx, s.base, dial)
	cancel()
	if err != nil {
		s.rec.Count("ws dial failed " + string(k.role))
		return -1, err
	}
	conn.SetReadLimit(8 << 20)
	k.mu.Lock()
	if k.closed {
		k.mu.Unlock()
		conn.CloseNow()
		return -1, nil
	}
	k.conn = conn
	k.mu.Unlock()
	defer conn.CloseNow()
	s.open.Add(1)
	defer s.open.Add(-1)

	var token *string
	if k.token != "" {
		token = &k.token
	}
	hello, err := json.Marshal(model.Hello{Type: model.MsgHello, Role: k.role, Token: token})
	if err != nil {
		return -1, err
	}
	if err := conn.Write(s.ctx, websocket.MessageText, hello); err != nil {
		return -1, err
	}
	if k.opts.Stuck {
		<-s.ctx.Done()
		return -1, nil
	}
	for {
		_, data, err := conn.Read(s.ctx)
		received := time.Now()
		if err != nil {
			return int(websocket.CloseStatus(err)), err
		}
		var envelope struct {
			Type model.MessageType `json:"type"`
			At   model.UnixMs      `json:"at"`
			Data jsontext.Value    `json:"data"`
		}
		if err := json.Unmarshal(data, &envelope); err != nil {
			s.rec.Count("ws undecodable " + string(k.role))
			continue
		}
		delay := max(received.Sub(envelope.At.Time()), 0)
		s.rec.Observe(s.delayName(k.role, envelope.Type), delay)
		handler(Message{Type: envelope.Type, At: envelope.At, Data: envelope.Data, Delay: delay})
	}
}

// Tablet is a POI tablet: a WebSocket that keeps the code its QR shows, which is
// what phones scan.
type Tablet struct {
	Socket *Socket

	mu    sync.Mutex
	url   string
	round *model.Round
}

// Tablet connects a tablet with a token from pairing.
func (s *Sockets) Tablet(_ context.Context, _ *Client, token string) *Tablet {
	t := &Tablet{}
	t.Socket = s.Connect(model.RoleTablet, token, func(m Message) {
		if m.Type != model.MsgTabletSnapshot {
			return
		}
		var snapshot model.TabletSnapshot
		if m.Decode(&snapshot) != nil {
			return
		}
		t.mu.Lock()
		defer t.mu.Unlock()
		t.round = snapshot.Round
		t.url = ""
		if snapshot.QR != nil {
			t.url = snapshot.QR.URL
		}
	}, SocketOptions{})
	return t
}

// Code is the code the tablet shows now, or empty.
func (t *Tablet) Code() string {
	t.mu.Lock()
	defer t.mu.Unlock()
	if i := strings.Index(t.url, "code="); i >= 0 {
		return t.url[i+len("code="):]
	}
	return ""
}

// RoundStatus is the status of the round at the tablet's POI, or empty.
func (t *Tablet) RoundStatus() model.RoundStatus {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.round == nil {
		return ""
	}
	return t.round.Status
}

// Display opens a display's WebSocket. It counts the messages it gets, and with
// stuck it never reads them.
func (s *Sockets) Display(stuck bool) *Socket {
	return s.Connect(model.RoleDisplay, "", func(Message) {}, SocketOptions{Stuck: stuck})
}

// drainStuck reads what the server left for each connection that never read, and
// reports whether it has closed them. A connection the server still holds open
// and writes to for ten seconds more counts as alive.
func (s *Sockets) drainStuck() []StuckResult {
	s.mu.Lock()
	stuck := append([]*Socket(nil), s.stuck...)
	s.mu.Unlock()
	results := make([]StuckResult, len(stuck))
	var wg sync.WaitGroup
	for i, k := range stuck {
		results[i].Role = k.role
		wg.Add(1)
		go func() {
			defer wg.Done()
			k.mu.Lock()
			conn := k.conn
			k.mu.Unlock()
			if conn == nil {
				results[i].Dropped, results[i].Code = true, -1
				return
			}
			deadline := time.Now().Add(15 * time.Second)
			for time.Now().Before(deadline) {
				ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
				_, data, err := conn.Read(ctx)
				cancel()
				if err == nil {
					results[i].Messages++
					results[i].Bytes += len(data)
					continue
				}
				results[i].LastError = err.Error()
				code := int(websocket.CloseStatus(err))
				if code < 0 && errors.Is(err, context.DeadlineExceeded) {
					return // nothing more came and nothing closed: alive
				}
				results[i].Dropped, results[i].Code = true, code
				return
			}
		}()
	}
	wg.Wait()
	return results
}
