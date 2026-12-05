package api

import (
	"net/http"

	"BoothBait/internal/model"
)

// This file is where task BE11 (admin API and auth) starts. BE11 edits admin*.go
// only: what it needs from the rest of the server goes into AdminDeps, its state
// into adminAPI, and its handlers replace the ones here. withToken, readJSON,
// respond and newRateLimiter are there for it to use.

// AdminDeps are what the admin API needs from the rest of the server.
type AdminDeps struct{}

type adminAPI struct {
	server *Server
	deps   AdminDeps
}

func newAdminAPI(server *Server, deps AdminDeps) *adminAPI {
	return &adminAPI{server: server, deps: deps}
}

func (a *adminAPI) register(mux *http.ServeMux) {
	for _, route := range []string{
		model.RouteAdminLogin, model.RouteAdminConfig, model.RouteAdminSetConfig,
		model.RouteAdminStart, model.RouteAdminPause, model.RouteAdminResume,
		model.RouteAdminResetMap, model.RouteAdminWipe,
		model.RouteAdminPOIs, model.RouteAdminSetPOI, model.RouteAdminDeletePOI,
		model.RouteAdminPairPOI,
		model.RouteAdminPools, model.RouteAdminPool, model.RouteAdminSetPool,
		model.RouteAdminStats, model.RouteAdminPrizes,
	} {
		mux.HandleFunc(route, notAvailable)
	}
}
