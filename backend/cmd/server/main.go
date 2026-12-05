// Command server runs the BoothBait backend.
package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"BoothBait/internal/api"
	"BoothBait/internal/store"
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
	if err := serve(ctx, config); err != nil {
		log.Print(err)
		stop() // os.Exit does not run the deferred stop
		os.Exit(1)
	}
}

// serve opens the saved game, serves it until ctx is done, and shuts down in the
// order that loses nothing: the HTTP server and the WebSockets, then the services,
// then the last save, then the database.
func serve(ctx context.Context, config api.Config) (err error) {
	st, err := store.Open(config.DBPath)
	if err != nil {
		return fmt.Errorf("opening the database %q: %w", config.DBPath, err)
	}
	defer func() { err = errors.Join(err, st.Close()) }()

	server, err := newApp(ctx, config, st, options{})
	if err != nil {
		return err
	}
	defer func() {
		closing, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
		defer cancel()
		err = errors.Join(err, server.Close(closing))
	}()

	listener, err := net.Listen("tcp", config.Addr)
	if err != nil {
		return err
	}
	log.Printf("listening on %s, saving to %s", listener.Addr(), config.DBPath)
	return run(ctx, listener, server.Handler(), server.hub)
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
