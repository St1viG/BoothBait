package main

import (
	"context"
	"errors"
	"net"
	"net/http"
	"os"
	"os/exec"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"

	"BoothBait/internal/api"
)

func TestRunServesUntilCancelled(t *testing.T) {
	listener := listenLocal(t)
	handler, hub := newAPI(t)
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()

	done := make(chan error, 1)
	go func() { done <- run(ctx, listener, handler, hub) }()

	client := &http.Client{Timeout: 5 * time.Second}
	response, err := client.Get("http://" + listener.Addr().String() + "/health")
	if err != nil {
		t.Fatalf("GET /health: %v", err)
	}
	response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Errorf("status = %d, want %d", response.StatusCode, http.StatusOK)
	}

	cancel()
	waitForRun(t, done)

	if _, err := listener.Accept(); !errors.Is(err, net.ErrClosed) {
		t.Errorf("Accept() after run = %v, want %v", err, net.ErrClosed)
	}
}

func TestRunClosesWebSockets(t *testing.T) {
	listener := listenLocal(t)
	handler, hub := newAPI(t)
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()

	done := make(chan error, 1)
	go func() { done <- run(ctx, listener, handler, hub) }()

	dialCtx, stopDialing := context.WithTimeout(t.Context(), 5*time.Second)
	defer stopDialing()
	conn, _, err := websocket.Dial(dialCtx, "http://"+listener.Addr().String()+"/api/ws", nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	defer conn.CloseNow()

	cancel()
	// Reading answers the server's close, which run waits for.
	_, _, err = conn.Read(dialCtx)
	if got := websocket.CloseStatus(err); got != websocket.StatusGoingAway {
		t.Errorf("closed with %d (%v), want %d", got, err, websocket.StatusGoingAway)
	}
	waitForRun(t, done)
}

func TestRunReportsServeError(t *testing.T) {
	listener := listenLocal(t)
	listener.Close()
	handler, hub := newAPI(t)

	if err := run(t.Context(), listener, handler, hub); !errors.Is(err, net.ErrClosed) {
		t.Errorf("run() = %v, want %v", err, net.ErrClosed)
	}
}

// The test runs itself again as the server, with a setting that stops it right
// after it has logged why.
func TestLogsGoToStdout(t *testing.T) {
	if os.Getenv("RUN_MAIN") == "1" {
		main()
		return
	}
	command := exec.CommandContext(t.Context(), os.Args[0], "-test.run=^TestLogsGoToStdout$")
	command.Env = append(os.Environ(), "RUN_MAIN=1", "PUBLIC_URL=nonsense")
	var stdout, stderr strings.Builder
	command.Stdout, command.Stderr = &stdout, &stderr

	if err := command.Run(); err == nil {
		t.Fatal("main accepted a bad PUBLIC_URL")
	}
	if !strings.Contains(stdout.String(), "PUBLIC_URL") {
		t.Errorf("stdout %q does not have the log; stderr %q", stdout.String(), stderr.String())
	}
}

// newAPI builds the server as main does, with an empty environment.
func newAPI(t *testing.T) (http.Handler, *api.Hub) {
	t.Helper()
	config, err := api.LoadConfig(func(string) string { return "" })
	if err != nil {
		t.Fatalf("LoadConfig: %v", err)
	}
	hub := api.NewHub()
	return api.New(config, api.Deps{Hub: hub}).Handler(), hub
}

// waitForRun waits for run to return without an error.
func waitForRun(t *testing.T, done <-chan error) {
	t.Helper()
	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("run() = %v, want nil", err)
		}
	case <-time.After(10 * time.Second):
		t.Fatal("run() did not return after cancel")
	}
}

// listenLocal opens a listener on a free local port.
func listenLocal(t *testing.T) net.Listener {
	t.Helper()
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen: %v", err)
	}
	t.Cleanup(func() { listener.Close() })
	return listener
}
