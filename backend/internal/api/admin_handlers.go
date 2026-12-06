package api

import (
	"fmt"
	"net/http"

	"BoothBait/internal/model"
	"BoothBait/internal/quiz"
)

var errWipeNotConfirmed = model.APIError{
	Code:    model.ErrConfirmationRequired,
	Message: fmt.Sprintf("send {\"confirm\": %q} to wipe the game", model.WipeConfirmation),
}

func (a *adminAPI) handleConfig(w http.ResponseWriter, r *http.Request) {
	if a.deps.Settings == nil {
		notAvailable(w, r)
		return
	}
	writeJSON(w, http.StatusOK, a.deps.Settings.Config())
}

// handleSetConfig replaces every setting. The clock takes the change up at once,
// since it holds the schedule, and the saver is told.
func (a *adminAPI) handleSetConfig(w http.ResponseWriter, r *http.Request) {
	if a.deps.Settings == nil {
		notAvailable(w, r)
		return
	}
	var cfg model.Config
	if err := readJSON(w, r, &cfg, adminBodyBytes); err != nil {
		writeError(w, r, err)
		return
	}
	if err := a.deps.Settings.Set(cfg); err != nil {
		writeError(w, r, err)
		return
	}
	if a.deps.Clock != nil {
		a.deps.Clock.SettingsChanged()
	}
	a.changed()
	writeJSON(w, http.StatusOK, a.deps.Settings.Config())
}

// game answers a game action with the game as it is then.
func (a *adminAPI) game(w http.ResponseWriter, r *http.Request, act func(AdminClock) (model.Game, error)) {
	if a.deps.Clock == nil {
		notAvailable(w, r)
		return
	}
	game, err := act(a.deps.Clock)
	if err == nil {
		a.changed()
	}
	respond(w, r, http.StatusOK, game, err)
}

func (a *adminAPI) handleStart(w http.ResponseWriter, r *http.Request) {
	a.game(w, r, AdminClock.Start)
}

func (a *adminAPI) handlePause(w http.ResponseWriter, r *http.Request) {
	a.game(w, r, AdminClock.Pause)
}

func (a *adminAPI) handleResume(w http.ResponseWriter, r *http.Request) {
	a.game(w, r, AdminClock.Resume)
}

func (a *adminAPI) handleResetMap(w http.ResponseWriter, r *http.Request) {
	a.game(w, r, func(c AdminClock) (model.Game, error) { return c.ResetMap(), nil })
}

// handleResetCooldowns needs no token: see RouteDemoResetCooldowns.
func (a *adminAPI) handleResetCooldowns(w http.ResponseWriter, r *http.Request) {
	a.game(w, r, func(c AdminClock) (model.Game, error) { return c.ResetCooldowns(), nil })
}

// handleWipe deletes the players, points and history, and leaves the settings,
// the POIs, the pools and the pairings. The clock cancels the fights first, while
// their players are still known; then the players go, and their connections are
// closed, since their tokens are dead.
func (a *adminAPI) handleWipe(w http.ResponseWriter, r *http.Request) {
	if a.deps.Clock == nil || a.deps.Players == nil || a.deps.Board == nil {
		notAvailable(w, r)
		return
	}
	var request model.WipeRequest
	if err := readJSON(w, r, &request, adminBodyBytes); err != nil {
		writeError(w, r, err)
		return
	}
	if request.Confirm != model.WipeConfirmation {
		writeError(w, r, errWipeNotConfirmed)
		return
	}
	game := a.deps.Clock.Wipe()
	a.deps.Players.Wipe()
	a.deps.Board.Wipe()
	a.server.hub.RevokePlayers()
	a.changed()
	writeJSON(w, http.StatusOK, game)
}

func (a *adminAPI) handlePOIs(w http.ResponseWriter, r *http.Request) {
	if a.deps.Venue == nil {
		notAvailable(w, r)
		return
	}
	writeJSON(w, http.StatusOK, a.deps.Venue.List())
}

// handleSetPOI creates the POI or replaces it.
func (a *adminAPI) handleSetPOI(w http.ResponseWriter, r *http.Request) {
	if a.deps.Venue == nil {
		notAvailable(w, r)
		return
	}
	var request model.POIRequest
	if err := readJSON(w, r, &request, adminBodyBytes); err != nil {
		writeError(w, r, err)
		return
	}
	poi, err := a.deps.Venue.Put(model.POIID(r.PathValue("poiId")), request)
	if err == nil {
		a.changed()
	}
	respond(w, r, http.StatusOK, poi, err)
}

// handleDeletePOI removes a POI. The venue unpairs its tablet; this closes the
// tablet's connection, whose token is dead.
func (a *adminAPI) handleDeletePOI(w http.ResponseWriter, r *http.Request) {
	if a.deps.Venue == nil {
		notAvailable(w, r)
		return
	}
	id := model.POIID(r.PathValue("poiId"))
	if err := a.deps.Venue.Delete(id); err != nil {
		writeError(w, r, err)
		return
	}
	a.server.hub.RevokeTablet(id)
	a.changed()
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusNoContent)
}

func (a *adminAPI) handlePairPOI(w http.ResponseWriter, r *http.Request) {
	if a.deps.Tablets == nil {
		notAvailable(w, r)
		return
	}
	code, err := a.deps.Tablets.NewPairingCode(model.POIID(r.PathValue("poiId")))
	respond(w, r, http.StatusOK, code, err)
}

func (a *adminAPI) handlePools(w http.ResponseWriter, r *http.Request) {
	if a.deps.Pools == nil {
		notAvailable(w, r)
		return
	}
	pools := a.deps.Pools.Summaries()
	if pools == nil {
		pools = []model.PoolSummary{}
	}
	writeJSON(w, http.StatusOK, model.PoolList{Pools: pools})
}

func (a *adminAPI) handlePool(w http.ResponseWriter, r *http.Request) {
	if a.deps.Pools == nil {
		notAvailable(w, r)
		return
	}
	boss := model.BossID(r.PathValue("bossId"))
	pool, ok := a.deps.Pools.Pool(boss)
	if !ok {
		writeError(w, r, model.APIError{Code: model.ErrNotFound, Message: fmt.Sprintf("no question pool for boss %q", boss)})
		return
	}
	writeJSON(w, http.StatusOK, pool)
}

// handleSetPool replaces the pool of a boss. Running fights keep the questions
// they started with. The venue then reads the boss names again.
func (a *adminAPI) handleSetPool(w http.ResponseWriter, r *http.Request) {
	if a.deps.Pools == nil {
		notAvailable(w, r)
		return
	}
	var pool model.QuestionPool
	if err := readJSON(w, r, &pool, poolBodyBytes); err != nil {
		// Not JSON of the right type is bad_request, as anywhere; the pool's own
		// rules are checked by the library, as invalid_pool.
		writeError(w, r, err)
		return
	}
	if want := model.BossID(r.PathValue("bossId")); pool.BossID != want {
		writeError(w, r, model.APIError{
			Code:    model.ErrInvalidPool,
			Message: fmt.Sprintf("bossId %q must be %q, the boss in the path", pool.BossID, want),
		})
		return
	}
	if err := a.deps.Pools.Put(pool); err != nil {
		writeError(w, r, err)
		return
	}
	if a.deps.Venue != nil {
		a.deps.Venue.SyncBosses()
	}
	a.changed()
	writeJSON(w, http.StatusOK, quiz.Summarize(pool))
}

func (a *adminAPI) handleStats(w http.ResponseWriter, r *http.Request) {
	if a.deps.Board == nil || a.deps.Venue == nil {
		notAvailable(w, r)
		return
	}
	pois := a.deps.Venue.List().POIs
	ids := make([]model.POIID, len(pois))
	for i, poi := range pois {
		ids[i] = poi.ID
	}
	writeJSON(w, http.StatusOK, a.deps.Board.Stats(ids))
}

func (a *adminAPI) handlePrizes(w http.ResponseWriter, r *http.Request) {
	if a.deps.Board == nil || a.deps.Settings == nil {
		notAvailable(w, r)
		return
	}
	writeJSON(w, http.StatusOK, a.deps.Board.Prizes(a.deps.Settings.Config().Prizes))
}
