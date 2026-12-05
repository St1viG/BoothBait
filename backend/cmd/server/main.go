// Command server runs the BoothBait backend.
package main

import (
	"context"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"BoothBait/internal/api"
)

const (
	readHeaderTimeout = 5 * time.Second
	shutdownTimeout   = 5 * time.Second
)

func main() {
	// The deployment collects the logs from stdout.
	log.SetOutput(os.Stdout)

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	config, err := api.LoadConfig(os.Getenv)
	if err != nil {
		log.Fatal(err)
	}
	listener, err := net.Listen("tcp", config.Addr)
	if err != nil {
		log.Fatal(err)
	}
	log.Printf("listening on %s", listener.Addr())

	// The services of the game join Deps as their tasks are built.
	hub := api.NewHub()
	server := api.New(config, api.Deps{Hub: hub})

	if err := run(ctx, listener, server.Handler(), hub); err != nil {
		log.Fatal(err)
	}
}

// run serves handler on listener until ctx is cancelled, then shuts down, giving
// requests in flight time to finish and closing the WebSockets of the hub. It
// closes the listener before returning.
func run(ctx context.Context, listener net.Listener, handler http.Handler, hub *api.Hub) error {
	server := &http.Server{
		Handler:           handler,
		ReadHeaderTimeout: readHeaderTimeout,
	}

	serveErr := make(chan error, 1)
	go func() { serveErr <- server.Serve(listener) }()

	select {
	case err := <-serveErr:
		return err
	case <-ctx.Done():
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()
	err := server.Shutdown(shutdownCtx)
	// Shutdown leaves WebSockets alone, because their connections are hijacked.
	hub.Close(shutdownCtx)
	<-serveErr
	return err
}
