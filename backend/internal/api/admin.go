package api

import (
	"net/http"
	"time"

	"BoothBait/internal/model"
)

// Limits of the admin API.
const (
	// adminBodyBytes is the most a request of the admin panel holds, other than a
	// question pool.
	adminBodyBytes = maxBodyBytes
	// poolBodyBytes holds a pool of a few hundred questions with room to spare.
	poolBodyBytes = 2 << 20

	// loginAttempts and loginWindow bound the guesses at the password, per client.
	loginAttempts = 10
	loginWindow   = time.Minute
)

// The interfaces in this file are what the admin API needs from the rest of the
// server. Each is satisfied by a real part of the game (checked in
// admin_assert_test.go), and is small so that a test can fake it. Expected
// failures are model.APIErrors with the codes of docs/API.md; the API sends them
// as they are.

// AdminSettings holds the settings of the game: venue.Settings.
type AdminSettings interface {
	Config() model.Config
	// Set replaces every setting, or refuses with invalid_config.
	Set(cfg model.Config) error
}

// AdminVenue holds the POIs: venue.Venue.
type AdminVenue interface {
	List() model.AdminPOIList
	Put(id model.POIID, request model.POIRequest) (model.AdminPOI, error)
	Delete(id model.POIID) error
	// SyncBosses reads the names of the bosses again after a pool changed.
	SyncBosses()
}

// AdminClock runs the game: game.Clock.
type AdminClock interface {
	Start() (model.Game, error)
	Pause() (model.Game, error)
	Resume() (model.Game, error)
	ResetMap() model.Game
	// ResetCooldowns removes every cooldown and keeps flags, points and fights.
	ResetCooldowns() model.Game
	// Wipe cancels the fights and forgets scores, flags, cooldowns and fights.
	Wipe() model.Game
	// SettingsChanged takes up changed settings. The API calls it after every
	// change of the settings, so nothing else has to.
	SettingsChanged() model.Game
}

// AdminTablets makes the pairing codes: qr.Tablets.
type AdminTablets interface {
	NewPairingCode(poi model.POIID) (model.PairingCodeResponse, error)
}

// AdminPools holds the question pools: quiz.Library.
type AdminPools interface {
	Summaries() []model.PoolSummary
	Pool(boss model.BossID) (model.QuestionPool, bool)
	// Put replaces the pool of a boss, or refuses it with invalid_pool.
	Put(pool model.QuestionPool) error
}

// AdminBoard reads the leaderboard: game.Leaderboard.
type AdminBoard interface {
	Prizes(prizes []model.Prize) model.PrizeList
	Stats(pois []model.POIID) model.Stats
	// Wipe forgets the time spent on every place.
	Wipe()
}

// AdminPlayers holds the players: player.Registry.
type AdminPlayers interface {
	// Wipe forgets every player.
	Wipe()
}

// AdminDeps are what the admin API needs from the rest of the server. A part
// that is nil makes the routes that need it answer that they are not available.
// The password is the server's ADMIN_PASSWORD, which is in Config.
type AdminDeps struct {
	// Settings is the *venue.Settings.
	Settings AdminSettings
	// Venue is the *venue.Venue.
	Venue AdminVenue
	// Clock is the *game.Clock.
	Clock AdminClock
	// Tablets is the *qr.Tablets.
	Tablets AdminTablets
	// Pools is the *quiz.Library. A replaced pool lives in it and is saved with the
	// rest of the state: the API does not write the question files.
	Pools AdminPools
	// Board is the *game.Leaderboard.
	Board AdminBoard
	// Players is the *player.Registry, which a wipe empties.
	Players AdminPlayers
	// Changed is called after every successful change that is saved: the
	// store.Saver's Changed. It may be nil.
	Changed func()
}

type adminAPI struct {
	server   *Server
	deps     AdminDeps
	sessions *adminSessions
	login    *rateLimiter
}

func newAdminAPI(server *Server, deps AdminDeps) *adminAPI {
	return &adminAPI{
		server:   server,
		deps:     deps,
		sessions: newAdminSessions(),
		login:    newRateLimiter(loginAttempts, loginWindow),
	}
}

// route is a handler that needs an admin token.
func (a *adminAPI) route(handle http.HandlerFunc) http.HandlerFunc {
	return withToken(a.sessions.authenticate, func(w http.ResponseWriter, r *http.Request, _ struct{}) {
		handle(w, r)
	})
}

// RouteDemoResetCooldowns clears every player's cooldowns, from the button on the
// booth screen. It takes no token, as the team chose for testing and the demo:
// anyone who can reach the server can call it. It lives here, and not in the
// model's routes, while the contract (C0) is being changed by its owner.
const RouteDemoResetCooldowns = "POST /api/demo/reset-cooldowns"

func (a *adminAPI) register(mux *http.ServeMux) {
	mux.HandleFunc(model.RouteAdminLogin, a.handleLogin)
	mux.HandleFunc(RouteDemoResetCooldowns, a.handleResetCooldowns)
	for route, handle := range map[string]http.HandlerFunc{
		model.RouteAdminConfig:    a.handleConfig,
		model.RouteAdminSetConfig: a.handleSetConfig,
		model.RouteAdminStart:     a.handleStart,
		model.RouteAdminPause:     a.handlePause,
		model.RouteAdminResume:    a.handleResume,
		model.RouteAdminResetMap:  a.handleResetMap,
		model.RouteAdminWipe:      a.handleWipe,
		model.RouteAdminPOIs:      a.handlePOIs,
		model.RouteAdminSetPOI:    a.handleSetPOI,
		model.RouteAdminDeletePOI: a.handleDeletePOI,
		model.RouteAdminPairPOI:   a.handlePairPOI,
		model.RouteAdminPools:     a.handlePools,
		model.RouteAdminPool:      a.handlePool,
		model.RouteAdminSetPool:   a.handleSetPool,
		model.RouteAdminStats:     a.handleStats,
		model.RouteAdminPrizes:    a.handlePrizes,
	} {
		mux.HandleFunc(route, a.route(handle))
	}
}

// changed tells the saver that something it keeps has changed.
func (a *adminAPI) changed() {
	if a.deps.Changed != nil {
		a.deps.Changed()
	}
}
