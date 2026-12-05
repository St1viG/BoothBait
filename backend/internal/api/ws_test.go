package api

import (
	"context"
	"encoding/json/v2"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/coder/websocket"

	"BoothBait/internal/model"
)

// serveWebSockets runs a server until the test ends. Pings are off unless
// configure, which runs before it serves, turns them on.
func serveWebSockets(t *testing.T, deps Deps, configure ...func(*Server)) (*Server, string) {
	t.Helper()
	server := New(testConfig(t), deps)
	server.pingInterval = time.Hour
	for _, change := range configure {
		change(server)
	}
	running := httptest.NewServer(server.Handler())
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		server.hub.Close(ctx)
		running.Close()
	})
	return server, running.URL
}

func deadline(t *testing.T) context.Context {
	t.Helper()
	ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
	t.Cleanup(cancel)
	return ctx
}

func dial(t *testing.T, address string) *websocket.Conn {
	t.Helper()
	conn, _, err := websocket.Dial(deadline(t), address+"/api/ws", nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	t.Cleanup(func() { conn.CloseNow() })
	return conn
}

func write(t *testing.T, conn *websocket.Conn, kind websocket.MessageType, text string) {
	t.Helper()
	if err := conn.Write(deadline(t), kind, []byte(text)); err != nil {
		t.Fatalf("write: %v", err)
	}
}

func read(t *testing.T, conn *websocket.Conn) message {
	t.Helper()
	_, data, err := conn.Read(deadline(t))
	if err != nil {
		t.Fatalf("read: %v", err)
	}
	var m message
	if err := json.Unmarshal(data, &m); err != nil {
		t.Fatalf("decoding %s: %v", data, err)
	}
	return m
}

// wantMessages reads the next messages and checks their types, in order.
func wantMessages(t *testing.T, conn *websocket.Conn, types ...model.MessageType) (last message) {
	t.Helper()
	for _, want := range types {
		if last = read(t, conn); last.Type != want {
			t.Fatalf("got %s %s, want %s", last.Type, last.Data, want)
		}
	}
	return last
}

// wantClose checks that the next thing to arrive is the end of the connection.
func wantClose(t *testing.T, conn *websocket.Conn, code websocket.StatusCode) {
	t.Helper()
	_, data, err := conn.Read(deadline(t))
	if err == nil {
		t.Fatalf("got %s, want close %d", data, code)
	}
	if got := websocket.CloseStatus(err); got != code {
		t.Fatalf("closed with %d (%v), want %d", got, err, code)
	}
}

// subscribe connects and says hello, and reads the snapshot that follows.
func subscribe(t *testing.T, address string, role model.Role, token string) *websocket.Conn {
	t.Helper()
	conn := dial(t, address)
	write(t, conn, websocket.MessageText, `{"type":"hello","role":"`+string(role)+`","token":"`+token+`"}`)
	wantMessages(t, conn, model.MessageType(string(role)+".snapshot"))
	return conn
}

func TestWebSocketSnapshots(t *testing.T) {
	_, address := serveWebSockets(t, testDeps())

	player := dial(t, address)
	write(t, player, websocket.MessageText, `{"type":"hello","role":"player","token":"bo"}`)
	var snapshot model.PlayerSnapshot
	if err := json.Unmarshal(wantMessages(t, player, model.MsgPlayerSnapshot).Data, &snapshot); err != nil {
		t.Fatal(err)
	}
	if snapshot.Profile.ID != "p2" {
		t.Errorf("snapshot of %q, want p2", snapshot.Profile.ID)
	}

	subscribe(t, address, model.RoleTablet, "tablet")
}

func TestWebSocketBadHello(t *testing.T) {
	_, address := serveWebSockets(t, testDeps())
	tests := []struct {
		name string
		kind websocket.MessageType
		text string
	}{
		{"not JSON", websocket.MessageText, `hello`},
		{"null", websocket.MessageText, `null`},
		{"not a hello", websocket.MessageText, `{"type":"ping","role":"player","token":"ana"}`},
		{"unknown role", websocket.MessageText, `{"type":"hello","role":"admin","token":"ana"}`},
		{"player without a token", websocket.MessageText, `{"type":"hello","role":"player","token":null}`},
		{"tablet with an empty token", websocket.MessageText, `{"type":"hello","role":"tablet","token":""}`},
		{"unknown field", websocket.MessageText, `{"type":"hello","role":"player","token":"ana","id":"p2"}`},
		{"binary", websocket.MessageBinary, `{"type":"hello","role":"player","token":"ana"}`},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			conn := dial(t, address)
			write(t, conn, test.kind, test.text)
			wantClose(t, conn, model.CloseBadHello)
		})
	}
}

func TestWebSocketHelloTimeout(t *testing.T) {
	_, address := serveWebSockets(t, testDeps(), func(s *Server) { s.helloTimeout = 20 * time.Millisecond })

	wantClose(t, dial(t, address), model.CloseBadHello)
}

func TestWebSocketBadToken(t *testing.T) {
	_, address := serveWebSockets(t, testDeps())
	for _, hello := range []string{
		`{"type":"hello","role":"player","token":"stale"}`,
		`{"type":"hello","role":"tablet","token":"ana"}`,
	} {
		conn := dial(t, address)
		write(t, conn, websocket.MessageText, hello)
		wantClose(t, conn, model.CloseUnauthorized)
	}
}

// A missing service must not close as unauthorized: the client would drop its
// token.
func TestWebSocketWithoutServices(t *testing.T) {
	tests := map[string]Deps{
		"no players": {},
		"no views":   {Players: newFakePlayers()},
	}
	for name, deps := range tests {
		t.Run(name, func(t *testing.T) {
			_, address := serveWebSockets(t, deps)
			conn := dial(t, address)
			write(t, conn, websocket.MessageText, `{"type":"hello","role":"player","token":"ana"}`)
			wantClose(t, conn, websocket.StatusInternalError)
		})
	}
}

// revokedAfterFirstLookup loses its tokens right after the first lookup, as a
// tablet paired again while the old one connects would.
type revokedAfterFirstLookup struct {
	*fakePlayers
	looked atomic.Bool
}

func (r *revokedAfterFirstLookup) Authenticate(context.Context, string) (model.PlayerID, error) {
	if r.looked.Swap(true) {
		return "", errUnauthorized
	}
	return "p1", nil
}

func TestWebSocketTokenRevokedWhileConnecting(t *testing.T) {
	deps := testDeps()
	deps.Players = &revokedAfterFirstLookup{fakePlayers: newFakePlayers()}
	_, address := serveWebSockets(t, deps)

	conn := dial(t, address)
	write(t, conn, websocket.MessageText, `{"type":"hello","role":"player","token":"ana"}`)

	wantClose(t, conn, model.CloseUnauthorized)
}

func TestWebSocketKeepsMessagesSentWhileTheSnapshotIsBuilt(t *testing.T) {
	building, build := make(chan struct{}), make(chan struct{})
	var first sync.Once
	deps := testDeps()
	deps.PlayerViews = fakeViews{before: func() {
		first.Do(func() {
			close(building)
			<-build
		})
	}}
	server, address := serveWebSockets(t, deps)

	conn := dial(t, address)
	write(t, conn, websocket.MessageText, `{"type":"hello","role":"player","token":"ana"}`)
	<-building
	server.hub.ToPlayer("p1", model.FightResult{})
	close(build)

	wantMessages(t, conn, model.MsgPlayerSnapshot, model.MsgFightResult)
}

func TestWebSocketMessagesReachTheirClients(t *testing.T) {
	server, address := serveWebSockets(t, testDeps())
	ana := subscribe(t, address, model.RolePlayer, "ana")
	bo := subscribe(t, address, model.RolePlayer, "bo")
	tablet := subscribe(t, address, model.RoleTablet, "tablet")

	server.hub.ToPlayer("p1", model.FightResult{})
	server.hub.ToTablet("booth", model.TabletSnapshot{})
	server.hub.ToAll(model.Game{})

	wantMessages(t, ana, model.MsgFightResult, model.MsgGameUpdated)
	wantMessages(t, bo, model.MsgGameUpdated)
	wantMessages(t, tablet, model.MsgTabletSnapshot, model.MsgGameUpdated)
}

func TestWebSocketReset(t *testing.T) {
	server, address := serveWebSockets(t, testDeps())
	conn := subscribe(t, address, model.RolePlayer, "ana")

	server.hub.Reset(model.ResetMap)

	var reset model.GameReset
	if err := json.Unmarshal(wantMessages(t, conn, model.MsgGameReset).Data, &reset); err != nil {
		t.Fatal(err)
	}
	if reset.Kind != model.ResetMap {
		t.Errorf("kind = %q, want %q", reset.Kind, model.ResetMap)
	}
	wantMessages(t, conn, model.MsgPlayerSnapshot)
}

func TestWebSocketPings(t *testing.T) {
	_, address := serveWebSockets(t, testDeps(), func(s *Server) { s.pingInterval = 10 * time.Millisecond })
	conn := subscribe(t, address, model.RolePlayer, "ana")

	ping := wantMessages(t, conn, model.MsgPing, model.MsgPing)

	if string(ping.Data) != "{}" || ping.At == 0 {
		t.Errorf("ping = %+v, want a time and empty data", ping)
	}
}

func TestWebSocketEmailSendsANewSnapshot(t *testing.T) {
	server, address := serveWebSockets(t, testDeps())
	conn := subscribe(t, address, model.RolePlayer, "ana")

	response := send(server.Handler(), http.MethodPut, "/api/me/email", "ana", `{"email":"a@example.com","consent":true}`)
	decode[model.Profile](t, response, http.StatusOK)

	wantMessages(t, conn, model.MsgPlayerSnapshot)
}

func TestWebSocketPairingDisconnectsTheOldTablet(t *testing.T) {
	server, address := serveWebSockets(t, testDeps())
	tablet := subscribe(t, address, model.RoleTablet, "tablet")

	response := send(server.Handler(), http.MethodPost, "/api/tablet/pair", "", `{"pairingCode":"good"}`)
	decode[model.PairResponse](t, response, http.StatusOK)

	wantClose(t, tablet, model.CloseUnauthorized)
}

func TestWebSocketClientMustNotSend(t *testing.T) {
	_, address := serveWebSockets(t, testDeps())
	conn := subscribe(t, address, model.RolePlayer, "ana")

	write(t, conn, websocket.MessageText, `{"type":"answer"}`)

	wantClose(t, conn, websocket.StatusPolicyViolation)
}

func TestWebSocketForgetsClientsThatLeave(t *testing.T) {
	server, address := serveWebSockets(t, testDeps())
	conn := subscribe(t, address, model.RolePlayer, "ana")
	if err := conn.Close(websocket.StatusNormalClosure, ""); err != nil {
		t.Fatalf("close: %v", err)
	}

	// Close waits for every connection to be removed.
	ctx := deadline(t)
	for {
		server.hub.mu.Lock()
		count := len(server.hub.clients)
		server.hub.mu.Unlock()
		if count == 0 {
			return
		}
		if ctx.Err() != nil {
			t.Fatalf("%d clients are still registered", count)
		}
		time.Sleep(time.Millisecond)
	}
}

func TestWebSocketOrigins(t *testing.T) {
	_, address := serveWebSockets(t, testDeps())
	tests := []struct {
		origin   string
		accepted bool
	}{
		{address, true},
		{"https://game.example", true},
		{"http://game.example", false},
		{"https://evil.example", false},
		{"https://game.example.evil.example", false},
	}
	for _, test := range tests {
		conn, response, err := websocket.Dial(deadline(t), address+"/api/ws", &websocket.DialOptions{
			HTTPHeader: http.Header{"Origin": {test.origin}},
		})
		if err == nil {
			conn.CloseNow()
		}
		if accepted := err == nil; accepted != test.accepted {
			t.Errorf("origin %s: accepted = %v, want %v (%v)", test.origin, accepted, test.accepted, err)
		}
		if !test.accepted && (response == nil || response.StatusCode != http.StatusForbidden) {
			t.Errorf("origin %s: response = %v, want 403", test.origin, response)
		}
	}
}

func TestOriginPatternEscapesGlobs(t *testing.T) {
	config, err := LoadConfig(env(map[string]string{"PUBLIC_URL": "http://[::1]:5173/play"}))
	if err != nil {
		t.Fatal(err)
	}
	if got, want := originPattern(config.PublicURL), `http://\[::1]:5173`; got != want {
		t.Errorf("originPattern = %q, want %q", got, want)
	}
}

func TestWebSocketShutdown(t *testing.T) {
	server, address := serveWebSockets(t, testDeps())
	subscribed := subscribe(t, address, model.RolePlayer, "ana")
	silent := dial(t, address)

	ctx := deadline(t)
	closed := make(chan struct{})
	go func() {
		server.hub.Close(ctx)
		close(closed)
	}()
	wantClose(t, subscribed, websocket.StatusGoingAway)
	wantClose(t, silent, websocket.StatusGoingAway)
	<-closed
	if ctx.Err() != nil {
		t.Error("Close gave up on a connection")
	}

	wantClose(t, dial(t, address), websocket.StatusGoingAway)
}

func TestWebSocketNeedsAnUpgrade(t *testing.T) {
	server := New(testConfig(t), testDeps())

	response := send(server.Handler(), http.MethodGet, "/api/ws", "", "")

	if response.Code != http.StatusUpgradeRequired || !strings.Contains(response.Body.String(), "Connection") {
		t.Errorf("status = %d %s, want 426", response.Code, response.Body)
	}
}
