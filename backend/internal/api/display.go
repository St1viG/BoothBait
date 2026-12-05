package api

import (
	"context"
	"net/http"

	"BoothBait/internal/model"
)

// This file is where task BE12 (display API) starts. BE12 edits display*.go only:
// what it needs from the rest of the server goes into DisplayDeps, its state into
// displayAPI, and its code replaces the stubs here. The game publishes live
// messages through the Hub.

// DisplayDeps are what the display API needs from the rest of the server.
type DisplayDeps struct{}

type displayAPI struct {
	server *Server
	deps   DisplayDeps
}

func newDisplayAPI(server *Server, deps DisplayDeps) *displayAPI {
	return &displayAPI{server: server, deps: deps}
}

func (d *displayAPI) register(mux *http.ServeMux) {
	mux.HandleFunc(model.RouteDisplay, notAvailable)
}

// snapshot is what a display gets over the WebSocket.
func (d *displayAPI) snapshot(context.Context) (model.DisplaySnapshot, error) {
	return model.DisplaySnapshot{}, errUnavailable
}
