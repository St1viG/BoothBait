// Package api serves the HTTP API and the WebSocket that docs/API.md describes.
package api

import (
	"cmp"
	"io"
	"log"
	"net/http"
	"runtime/debug"
	"strings"
	"time"

	"BoothBait/internal/model"
)

// Pairing codes can be guessed, so each client gets few tries.
const (
	pairingAttempts = 10
	pairingWindow   = time.Minute
	// A sign-in with Google cannot be guessed, but each failed one asks Google's
	// keys: a client that keeps failing is slowed down.
	googleAttempts = 20
	googleWindow   = time.Minute
)

// Server serves the API.
type Server struct {
	config      Config
	hub         *Hub
	players     Players
	rounds      Rounds
	tablets     Tablets
	playerViews PlayerViews
	tabletViews TabletViews
	display     *displayAPI

	pairingLimit *rateLimiter
	googleLimit  *rateLimiter
	mux          *http.ServeMux

	// helloTimeout and pingInterval are the contract's, shortened by tests.
	helloTimeout time.Duration
	pingInterval time.Duration
}

// New builds the server.
func New(config Config, deps Deps) *Server {
	if deps.Hub == nil {
		deps.Hub = NewHub()
	}
	s := &Server{
		config:       config,
		hub:          deps.Hub,
		players:      cmp.Or(deps.Players, Players(noPlayers{})),
		rounds:       cmp.Or(deps.Rounds, Rounds(noRounds{})),
		tablets:      cmp.Or(deps.Tablets, Tablets(noTablets{})),
		playerViews:  cmp.Or(deps.PlayerViews, PlayerViews(noViews{})),
		tabletViews:  cmp.Or(deps.TabletViews, TabletViews(noViews{})),
		pairingLimit: newRateLimiter(pairingAttempts, pairingWindow),
		googleLimit:  newRateLimiter(googleAttempts, googleWindow),
		mux:          http.NewServeMux(),
		helloTimeout: model.HelloTimeout,
		pingInterval: model.PingInterval,
	}
	s.display = newDisplayAPI(s, deps.Display)

	s.mux.HandleFunc("GET /health", handleHealth)
	s.playerRoutes()
	s.tabletRoutes()
	newAdminAPI(s, deps.Admin).register(s.mux)
	s.display.register(s.mux)
	s.mux.HandleFunc(model.RouteWebSocket, s.serveWebSocket)
	return s
}

// Handler is what the HTTP server serves.
func (s *Server) Handler() http.Handler {
	return recoverPanics(allowPublicOrigin(s.config.PublicURL, explainUnknownPaths(s.mux)))
}

// explainUnknownPaths answers an unknown path under /api/ with an APIError, like
// any failed request, where the mux would send plain text. A catch-all route
// would do the same, but would also turn a wrong method into not found.
func explainUnknownPaths(mux *http.ServeMux) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if _, pattern := mux.Handler(r); pattern == "" && strings.HasPrefix(r.URL.Path, "/api/") {
			w = &notFoundWriter{ResponseWriter: w, request: r}
		}
		mux.ServeHTTP(w, r)
	})
}

// notFoundWriter replaces the answer of a 404 and passes any other on. It is only
// used for the mux's own answers.
type notFoundWriter struct {
	http.ResponseWriter
	request  *http.Request
	replaced bool
}

func (w *notFoundWriter) WriteHeader(status int) {
	if status != http.StatusNotFound {
		w.ResponseWriter.WriteHeader(status)
		return
	}
	w.replaced = true
	writeError(w.ResponseWriter, w.request, errNoEndpoint)
}

func (w *notFoundWriter) Write(body []byte) (int, error) {
	if w.replaced {
		return len(body), nil
	}
	return w.ResponseWriter.Write(body)
}

func handleHealth(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	_, _ = io.WriteString(w, `{"status":"ok"}`+"\n")
}

// notAvailable answers a route that nothing implements yet.
func notAvailable(w http.ResponseWriter, r *http.Request) {
	writeError(w, r, errUnavailable)
}

// recoverPanics answers a request whose handler panics with internal.
func recoverPanics(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			switch p := recover(); p {
			case nil:
			case http.ErrAbortHandler:
				panic(p)
			default:
				log.Printf("panic serving %s %s: %v\n%s", r.Method, r.URL.Path, p, debug.Stack())
				writeJSON(w, http.StatusInternalServerError, errInternal)
			}
		}()
		next.ServeHTTP(w, r)
	})
}
