package api

import (
	"bytes"
	"encoding/json/v2"
	"log"
	"net/http"
	"net/http/httptest"
	"os"
	"slices"
	"strings"
	"testing"
	"time"

	"BoothBait/internal/model"
)

const adminPassword = "correct horse battery"

// adminRig is the admin API on its own, with fakes for everything it needs.
type adminRig struct {
	t        *testing.T
	api      *adminAPI
	server   *Server
	handler  http.Handler
	log      *callLog
	settings *fakeAdminSettings
	venue    *fakeAdminVenue
	clock    *fakeAdminClock
	tablets  *fakeAdminTablets
	pools    *fakeAdminPools
	board    *fakeAdminBoard
	saved    int
	token    string
}

func newAdminRig(t *testing.T) *adminRig {
	t.Helper()
	log := &callLog{}
	cfg := model.DefaultConfig()
	cfg.Prizes = []model.Prize{{Place: 2, Name: "Second"}, {Place: 1, Name: "First"}}
	rig := &adminRig{
		t:        t,
		log:      log,
		settings: &fakeAdminSettings{log: log, cfg: cfg},
		venue: &fakeAdminVenue{log: log, list: model.AdminPOIList{
			POIs:   []model.AdminPOI{{ID: "booth", Kind: model.POIBooth}, {ID: "spot-1", Kind: model.POISpot}},
			Bosses: []model.Boss{{ID: "clion", Name: "CLion"}},
		}},
		clock:   &fakeAdminClock{log: log, game: model.Game{Status: model.GameRunning}},
		tablets: &fakeAdminTablets{response: model.PairingCodeResponse{PairingCode: "ABC234", ExpiresAt: 99}},
		pools:   &fakeAdminPools{log: log, pools: map[model.BossID]model.QuestionPool{"clion": shippedPool(t, "clion")}},
		board:   &fakeAdminBoard{log: log},
	}
	config := testConfig(t)
	config.AdminPassword = adminPassword
	rig.server = New(config, Deps{})
	rig.api = newAdminAPI(rig.server, AdminDeps{
		Settings: rig.settings, Venue: rig.venue, Clock: rig.clock, Tablets: rig.tablets,
		Pools: rig.pools, Board: rig.board, Players: fakeAdminPlayers{log},
		Changed: func() { rig.saved++; log.add("saved") },
	})
	mux := http.NewServeMux()
	rig.api.register(mux)
	rig.handler = mux
	return rig
}

func shippedPool(t *testing.T, boss string) model.QuestionPool {
	t.Helper()
	data, err := os.ReadFile("../../data/questions/" + boss + ".json")
	if err != nil {
		t.Fatal(err)
	}
	pool, err := model.ParseQuestionPool(data)
	if err != nil {
		t.Fatal(err)
	}
	return pool
}

// login logs in and keeps the token.
func (r *adminRig) login() *adminRig {
	r.t.Helper()
	response := send(r.handler, http.MethodPost, "/api/admin/login", "", `{"password":"`+adminPassword+`"}`)
	r.token = decode[model.LoginResponse](r.t, response, http.StatusOK).Token
	return r
}

// do makes a request with the admin token.
func (r *adminRig) do(method, path, body string) *httptest.ResponseRecorder {
	return send(r.handler, method, path, r.token, body)
}

func TestAdminLogin(t *testing.T) {
	rig := newAdminRig(t)
	now := time.Date(2026, 12, 5, 12, 0, 0, 0, time.UTC)
	rig.api.sessions.now = func() time.Time { return now }

	response := send(rig.handler, http.MethodPost, "/api/admin/login", "", `{"password":"`+adminPassword+`"}`)

	got := decode[model.LoginResponse](t, response, http.StatusOK)
	if len(got.Token) < 20 {
		t.Errorf("token %q is too short", got.Token)
	}
	if want := model.ToUnixMs(now.Add(adminSessionLife)); got.ExpiresAt != want {
		t.Errorf("expiresAt = %d, want %d", got.ExpiresAt, want)
	}
	rig.token = got.Token
	decode[model.Config](t, rig.do(http.MethodGet, "/api/admin/config", ""), http.StatusOK)
	// Every login gets its own token, and both work.
	other := decode[model.LoginResponse](t, send(rig.handler, http.MethodPost, "/api/admin/login", "", `{"password":"`+adminPassword+`"}`), http.StatusOK)
	if other.Token == got.Token {
		t.Error("two logins got the same token")
	}
	decode[model.Config](t, send(rig.handler, http.MethodGet, "/api/admin/config", other.Token, ""), http.StatusOK)
	decode[model.Config](t, rig.do(http.MethodGet, "/api/admin/config", ""), http.StatusOK)
}

func TestAdminLoginErrors(t *testing.T) {
	rig := newAdminRig(t)
	login := func(body string) *httptest.ResponseRecorder {
		return send(rig.handler, http.MethodPost, "/api/admin/login", "", body)
	}

	wantError(t, login(`{"password":"wrong"}`), model.ErrWrongPassword)
	wantError(t, login(`{"password":""}`), model.ErrWrongPassword)
	wantError(t, login(`{"password":"`+adminPassword+`x"}`), model.ErrWrongPassword)
	wantError(t, login(`{"password":"`+adminPassword[:5]+`"}`), model.ErrWrongPassword)
	wantError(t, login(`{}`), model.ErrWrongPassword)
	wantError(t, login(`not json`), model.ErrBadRequest)
	wantError(t, login(`{"password":"x","extra":1}`), model.ErrBadRequest)
}

func TestAdminIsOffWithoutAPassword(t *testing.T) {
	rig := newAdminRig(t)
	rig.server.config.AdminPassword = ""

	// Not even the empty password gets in.
	for _, body := range []string{`{"password":""}`, `{"password":"anything"}`} {
		wantError(t, send(rig.handler, http.MethodPost, "/api/admin/login", "", body), model.ErrAdminDisabled)
	}
	wantError(t, send(rig.handler, http.MethodGet, "/api/admin/config", "", ""), model.ErrUnauthorized)
	wantError(t, send(rig.handler, http.MethodGet, "/api/admin/config", "anything", ""), model.ErrUnauthorized)
}

func TestAdminLoginIsRateLimited(t *testing.T) {
	rig := newAdminRig(t)
	now := time.Date(2026, 12, 5, 12, 0, 0, 0, time.UTC)
	rig.api.login.now = func() time.Time { return now }
	login := func(address, password string) *httptest.ResponseRecorder {
		request := httptest.NewRequest(http.MethodPost, "/api/admin/login", strings.NewReader(`{"password":"`+password+`"}`))
		request.RemoteAddr = address
		response := httptest.NewRecorder()
		rig.handler.ServeHTTP(response, request)
		return response
	}

	for range loginAttempts {
		wantError(t, login("203.0.113.5:1000", "wrong"), model.ErrWrongPassword)
	}
	// Even the right password waits once the guesses are used up.
	wantError(t, login("203.0.113.5:1000", adminPassword), model.ErrTooManyRequests)
	// Someone else is not affected.
	decode[model.LoginResponse](t, login("203.0.113.6:1000", adminPassword), http.StatusOK)
	// A successful login does not use up attempts.
	for range 2 * loginAttempts {
		decode[model.LoginResponse](t, login("203.0.113.7:1000", adminPassword), http.StatusOK)
	}
	now = now.Add(loginWindow)
	decode[model.LoginResponse](t, login("203.0.113.5:1000", adminPassword), http.StatusOK)
}

func TestAdminTokensExpire(t *testing.T) {
	rig := newAdminRig(t)
	now := time.Date(2026, 12, 5, 12, 0, 0, 0, time.UTC)
	rig.api.sessions.now = func() time.Time { return now }
	rig.login()

	now = now.Add(adminSessionLife - time.Second)
	decode[model.Config](t, rig.do(http.MethodGet, "/api/admin/config", ""), http.StatusOK)
	now = now.Add(time.Second)
	wantError(t, rig.do(http.MethodGet, "/api/admin/config", ""), model.ErrUnauthorized)
	if len(rig.api.sessions.expires) != 0 {
		t.Error("an expired session is still kept")
	}
}

func TestAdminSessionsAreBounded(t *testing.T) {
	sessions := newAdminSessions()
	now := time.Date(2026, 12, 5, 12, 0, 0, 0, time.UTC)
	sessions.now = func() time.Time { return now }
	first, _ := sessions.issue()
	for range maxAdminSessions {
		now = now.Add(time.Second)
		sessions.issue()
	}

	if len(sessions.expires) > maxAdminSessions {
		t.Errorf("%d sessions kept, want at most %d", len(sessions.expires), maxAdminSessions)
	}
	if _, err := sessions.authenticate(t.Context(), first); err == nil {
		t.Error("the oldest session survived")
	}
}

// TestAdminRoutesNeedAToken calls every route but the login without a token, with
// a player's token and with a made-up one.
func TestAdminRoutesNeedAToken(t *testing.T) {
	rig := newAdminRig(t)
	rig.login()
	for _, route := range model.Routes {
		method, path, _ := strings.Cut(route, " ")
		if !strings.HasPrefix(path, "/api/admin/") || route == model.RouteAdminLogin {
			continue
		}
		path = strings.NewReplacer("{poiId}", "booth", "{bossId}", "clion").Replace(path)
		for _, token := range []string{"", "ana", "made-up"} {
			response := send(rig.handler, method, path, token, `{}`)
			if got := decode[model.APIError](t, response, http.StatusUnauthorized); got.Code != model.ErrUnauthorized {
				t.Errorf("%s with token %q: code %q", route, token, got.Code)
			}
		}
	}
	if got := rig.log.all(); len(got) != 0 {
		t.Errorf("a request without a token reached the game: %v", got)
	}
}

func TestAdminConfig(t *testing.T) {
	rig := newAdminRig(t).login()

	got := decode[model.Config](t, rig.do(http.MethodGet, "/api/admin/config", ""), http.StatusOK)
	if len(got.Prizes) != 2 {
		t.Errorf("config has %d prizes, want 2", len(got.Prizes))
	}

	got.Rounds.FlagResetIntervalMs = 123_000
	body, err := json.Marshal(got)
	if err != nil {
		t.Fatal(err)
	}
	saved := decode[model.Config](t, rig.do(http.MethodPut, "/api/admin/config", string(body)), http.StatusOK)

	if saved.Rounds.FlagResetIntervalMs != 123_000 || rig.settings.cfg.Rounds.FlagResetIntervalMs != 123_000 {
		t.Errorf("the change was not kept: %+v", saved.Rounds)
	}
	// The clock takes the change up after it is set, and the saver after both.
	if got, want := rig.log.String(), "settings.set,clock.settings,saved"; got != want {
		t.Errorf("calls = %s, want %s", got, want)
	}
}

func TestAdminConfigErrors(t *testing.T) {
	rig := newAdminRig(t).login()
	rig.settings.err = model.APIError{Code: model.ErrInvalidConfig, Message: "rounds.joinWindowMs must be positive; prizes[0].place must be at least 1"}

	response := rig.do(http.MethodPut, "/api/admin/config", `{}`)

	got := decode[model.APIError](t, response, http.StatusBadRequest)
	if got != rig.settings.err {
		t.Errorf("error = %+v, want the settings' own %+v", got, rig.settings.err)
	}
	// A refused change reaches neither the clock nor the saver.
	if got, want := rig.log.String(), "settings.set"; got != want {
		t.Errorf("calls = %s, want %s", got, want)
	}
	wantError(t, rig.do(http.MethodPut, "/api/admin/config", `{"nope":1}`), model.ErrBadRequest)
	wantError(t, rig.do(http.MethodPut, "/api/admin/config", `[`), model.ErrBadRequest)
}

func TestAdminGameActions(t *testing.T) {
	tests := []struct {
		path, call string
	}{
		{"start", "clock.start"},
		{"pause", "clock.pause"},
		{"resume", "clock.resume"},
		{"reset-map", "clock.reset"},
	}
	for _, test := range tests {
		t.Run(test.path, func(t *testing.T) {
			rig := newAdminRig(t).login()
			rig.clock.game = model.Game{Status: model.GamePaused}

			response := rig.do(http.MethodPost, "/api/admin/game/"+test.path, "")

			if got := decode[model.Game](t, response, http.StatusOK); got.Status != model.GamePaused {
				t.Errorf("game = %+v", got)
			}
			if got, want := rig.log.String(), test.call+",saved"; got != want {
				t.Errorf("calls = %s, want %s", got, want)
			}
		})
	}
}

// The booth screen's button clears the cooldowns without a token, as the team chose for the demo.
func TestResetCooldownsNeedsNoToken(t *testing.T) {
	rig := newAdminRig(t)
	rig.clock.game = model.Game{Status: model.GameRunning}

	response := send(rig.handler, http.MethodPost, "/api/demo/reset-cooldowns", "", "")

	if got := decode[model.Game](t, response, http.StatusOK); got.Status != model.GameRunning {
		t.Errorf("game = %+v", got)
	}
	if got, want := rig.log.String(), "clock.reset-cooldowns,saved"; got != want {
		t.Errorf("calls = %s, want %s", got, want)
	}
}

func TestAdminGameActionsRefused(t *testing.T) {
	for _, action := range []string{"start", "pause", "resume"} {
		t.Run(action, func(t *testing.T) {
			rig := newAdminRig(t).login()
			rig.clock.err = model.APIError{Code: model.ErrInvalidState, Message: "only a running game can be paused"}

			wantError(t, rig.do(http.MethodPost, "/api/admin/game/"+action, ""), model.ErrInvalidState)

			if rig.saved != 0 {
				t.Error("a refused action was saved")
			}
		})
	}
}

func TestAdminWipe(t *testing.T) {
	rig := newAdminRig(t).login()
	players := connect(t, rig.server.hub, model.RolePlayer, "p1")
	tablet := connect(t, rig.server.hub, model.RoleTablet, "booth")
	rig.clock.game = model.Game{Status: model.GameNotStarted}

	response := rig.do(http.MethodPost, "/api/admin/game/wipe", `{"confirm":"WIPE"}`)

	if got := decode[model.Game](t, response, http.StatusOK); got.Status != model.GameNotStarted {
		t.Errorf("game = %+v", got)
	}
	// Fights are cancelled while their players still exist, and the saver sees the
	// finished wipe.
	if got, want := rig.log.String(), "clock.wipe,players.wipe,board.wipe,saved"; got != want {
		t.Errorf("calls = %s, want %s", got, want)
	}
	if stopCode(players) != model.CloseUnauthorized {
		t.Errorf("player connection closed with %d, want %d", stopCode(players), model.CloseUnauthorized)
	}
	if stopCode(tablet) != 0 {
		t.Error("a wipe disconnected a tablet, whose pairing stays")
	}
}

func TestAdminWipeNeedsConfirmation(t *testing.T) {
	rig := newAdminRig(t).login()
	for _, body := range []string{`{}`, `{"confirm":""}`, `{"confirm":"wipe"}`, `{"confirm":"yes"}`, `{"confirm":" WIPE"}`} {
		wantError(t, rig.do(http.MethodPost, "/api/admin/game/wipe", body), model.ErrConfirmationRequired)
	}
	wantError(t, rig.do(http.MethodPost, "/api/admin/game/wipe", ``), model.ErrBadRequest)
	wantError(t, rig.do(http.MethodPost, "/api/admin/game/wipe", `{"confirm":"WIPE","x":1}`), model.ErrBadRequest)
	if got := rig.log.all(); len(got) != 0 {
		t.Errorf("an unconfirmed wipe did %v", got)
	}
}

func TestAdminPOIs(t *testing.T) {
	rig := newAdminRig(t).login()

	got := decode[model.AdminPOIList](t, rig.do(http.MethodGet, "/api/admin/pois", ""), http.StatusOK)
	if len(got.POIs) != 2 || len(got.Bosses) != 1 {
		t.Errorf("list = %+v", got)
	}

	boss := model.BossID("clion")
	response := rig.do(http.MethodPut, "/api/admin/pois/spot-2",
		`{"name":"CLion corner","kind":"spot","bossId":"clion","capturable":true,"mapX":0.25,"mapY":0.5}`)

	poi := decode[model.AdminPOI](t, response, http.StatusOK)
	if poi.ID != "spot-2" || poi.Name != "CLion corner" || poi.BossID == nil || *poi.BossID != boss {
		t.Errorf("POI = %+v", poi)
	}
	want := model.POIRequest{Name: "CLion corner", Kind: model.POISpot, BossID: &boss, Capturable: true, MapX: 0.25, MapY: 0.5}
	if rig.venue.request.Name != want.Name || rig.venue.request.MapX != want.MapX || rig.venue.request.MapY != want.MapY ||
		!rig.venue.request.Capturable || *rig.venue.request.BossID != boss || rig.venue.put[0] != "spot-2" {
		t.Errorf("venue got %q %+v, want spot-2 %+v", rig.venue.put, rig.venue.request, want)
	}
	if rig.saved != 1 {
		t.Errorf("saved %d times, want 1", rig.saved)
	}
}

func TestAdminPOIErrors(t *testing.T) {
	for _, code := range []model.ErrorCode{model.ErrInvalidPOI, model.ErrUnknownBoss, model.ErrBoothExists, model.ErrPOIBusy} {
		t.Run(string(code), func(t *testing.T) {
			rig := newAdminRig(t).login()
			rig.venue.err = model.APIError{Code: code, Message: "no"}

			wantError(t, rig.do(http.MethodPut, "/api/admin/pois/x", `{"name":"x","kind":"spot","bossId":null,"capturable":false,"mapX":0,"mapY":0}`), code)

			if rig.saved != 0 {
				t.Error("a refused POI was saved")
			}
		})
	}
	rig := newAdminRig(t).login()
	wantError(t, rig.do(http.MethodPut, "/api/admin/pois/x", `{"name":"x","oops":1}`), model.ErrBadRequest)
	wantError(t, rig.do(http.MethodPut, "/api/admin/pois/x", `{"name":"x","kind":"spot","mapX":"left"}`), model.ErrBadRequest)
	if len(rig.venue.put) != 0 {
		t.Error("a bad body reached the venue")
	}
}

func TestAdminDeletePOI(t *testing.T) {
	rig := newAdminRig(t).login()
	spot := connect(t, rig.server.hub, model.RoleTablet, "spot-1")
	booth := connect(t, rig.server.hub, model.RoleTablet, "booth")

	response := rig.do(http.MethodDelete, "/api/admin/pois/spot-1", "")

	if response.Code != http.StatusNoContent || response.Body.Len() != 0 {
		t.Errorf("answer %d with body %q, want 204 and none", response.Code, response.Body)
	}
	if !slices.Equal(rig.venue.deleted, []model.POIID{"spot-1"}) {
		t.Errorf("deleted %v", rig.venue.deleted)
	}
	if stopCode(spot) != model.CloseUnauthorized || stopCode(booth) != 0 {
		t.Errorf("tablet connections closed with %d at spot-1 and %d at the booth", stopCode(spot), stopCode(booth))
	}
	if rig.saved != 1 {
		t.Errorf("saved %d times, want 1", rig.saved)
	}
}

func TestAdminDeletePOIErrors(t *testing.T) {
	for _, code := range []model.ErrorCode{model.ErrNotFound, model.ErrPOIBusy} {
		rig := newAdminRig(t).login()
		tablet := connect(t, rig.server.hub, model.RoleTablet, "spot-1")
		rig.venue.err = model.APIError{Code: code, Message: "no"}

		wantError(t, rig.do(http.MethodDelete, "/api/admin/pois/spot-1", ""), code)

		if rig.saved != 0 || stopCode(tablet) != 0 {
			t.Errorf("%s: a refused delete saved %d times and closed the tablet with %d", code, rig.saved, stopCode(tablet))
		}
	}
}

func TestAdminPairingCode(t *testing.T) {
	rig := newAdminRig(t).login()

	response := rig.do(http.MethodPost, "/api/admin/pois/spot-1/pairing-code", "")

	got := decode[model.PairingCodeResponse](t, response, http.StatusOK)
	if got != rig.tablets.response || !slices.Equal(rig.tablets.asked, []model.POIID{"spot-1"}) {
		t.Errorf("got %+v for %v", got, rig.tablets.asked)
	}
	wantError(t, rig.do(http.MethodPost, "/api/admin/pois/nowhere/pairing-code", ""), model.ErrNotFound)
}

func TestAdminPools(t *testing.T) {
	rig := newAdminRig(t).login()

	list := decode[model.PoolList](t, rig.do(http.MethodGet, "/api/admin/pools", ""), http.StatusOK)
	if len(list.Pools) != 1 || list.Pools[0].BossID != "clion" {
		t.Errorf("pools = %+v", list)
	}
	pool := decode[model.QuestionPool](t, rig.do(http.MethodGet, "/api/admin/pools/clion", ""), http.StatusOK)
	if pool.BossID != "clion" || len(pool.Questions) == 0 || pool.Questions[0].Prompt == "" {
		t.Errorf("pool = %+v", pool.BossID)
	}
	wantError(t, rig.do(http.MethodGet, "/api/admin/pools/nobody", ""), model.ErrNotFound)

	rig.pools.pools = map[model.BossID]model.QuestionPool{}
	empty := rig.do(http.MethodGet, "/api/admin/pools", "")
	if !strings.Contains(empty.Body.String(), `"pools":[]`) {
		t.Errorf("no pools sent as %s, want an empty list", empty.Body)
	}
}

func TestAdminSetPool(t *testing.T) {
	rig := newAdminRig(t).login()
	pool := shippedPool(t, "clion")
	pool.BossName = "CLion (renamed)"
	body, err := json.Marshal(pool)
	if err != nil {
		t.Fatal(err)
	}

	response := rig.do(http.MethodPut, "/api/admin/pools/clion", string(body))

	got := decode[model.PoolSummary](t, response, http.StatusOK)
	if got.BossID != "clion" || got.BossName != "CLion (renamed)" || got.Easy+got.Medium+got.Hard != len(pool.Questions) {
		t.Errorf("summary = %+v", got)
	}
	if rig.pools.pools["clion"].BossName != "CLion (renamed)" {
		t.Error("the pool was not replaced")
	}
	// The venue reads the boss names after the pool is in, and the saver after that.
	if got, want := rig.log.String(), "pools.put,venue.sync,saved"; got != want {
		t.Errorf("calls = %s, want %s", got, want)
	}
}

func TestAdminSetPoolErrors(t *testing.T) {
	rig := newAdminRig(t).login()
	pool := shippedPool(t, "clion")
	broken := pool
	broken.Questions = nil
	brokenBody, _ := json.Marshal(broken)
	goodBody, _ := json.Marshal(pool)

	// The pool breaks the format.
	wantError(t, rig.do(http.MethodPut, "/api/admin/pools/clion", string(brokenBody)), model.ErrInvalidPool)
	// The pool is another boss's.
	wantError(t, rig.do(http.MethodPut, "/api/admin/pools/rustrover", string(goodBody)), model.ErrInvalidPool)
	// Not JSON of the type.
	wantError(t, rig.do(http.MethodPut, "/api/admin/pools/clion", `{"bossId":1}`), model.ErrBadRequest)
	wantError(t, rig.do(http.MethodPut, "/api/admin/pools/clion", `{"bossId":"clion","extra":true}`), model.ErrBadRequest)

	if got, want := rig.log.String(), "pools.put"; got != want {
		t.Errorf("calls = %s, want only the refused put", got)
	}
	if rig.pools.pools["clion"].BossName != pool.BossName || len(rig.pools.pools["clion"].Questions) != len(pool.Questions) {
		t.Error("a refused pool replaced the old one")
	}
}

func TestAdminSetPoolAcceptsALargePool(t *testing.T) {
	rig := newAdminRig(t).login()
	pool := shippedPool(t, "clion")
	// The size of a body is far over the limit of other requests.
	body, _ := json.Marshal(pool)
	if len(body) <= adminBodyBytes {
		t.Skipf("the shipped pool is only %d bytes", len(body))
	}

	decode[model.PoolSummary](t, rig.do(http.MethodPut, "/api/admin/pools/clion", string(body)), http.StatusOK)

	// And a body far over the pool limit is refused.
	huge := `{"bossId":"clion","bossName":"` + strings.Repeat("x", poolBodyBytes) + `"}`
	wantError(t, rig.do(http.MethodPut, "/api/admin/pools/clion", huge), model.ErrBadRequest)
}

func TestAdminStats(t *testing.T) {
	rig := newAdminRig(t).login()

	got := decode[model.Stats](t, rig.do(http.MethodGet, "/api/admin/stats", ""), http.StatusOK)

	if got.Players != 3 || got.ActiveRounds != 1 || len(got.POIs) != 1 {
		t.Errorf("stats = %+v", got)
	}
	if want := []model.POIID{"booth", "spot-1"}; !slices.Equal(rig.board.pois, want) {
		t.Errorf("stats asked for %v, want every POI %v", rig.board.pois, want)
	}
}

func TestAdminPrizes(t *testing.T) {
	rig := newAdminRig(t).login()

	got := decode[model.PrizeList](t, rig.do(http.MethodGet, "/api/admin/prizes", ""), http.StatusOK)

	if len(got.Places) != 2 || !slices.Equal(rig.board.prizes, rig.settings.cfg.Prizes) {
		t.Errorf("prizes = %+v for %+v", got, rig.board.prizes)
	}
}

// TestAdminPartsThatAreMissing checks that each route answers that it is not
// available, as internal, and never unauthorized.
func TestAdminPartsThatAreMissing(t *testing.T) {
	config := testConfig(t)
	config.AdminPassword = adminPassword
	server := New(config, Deps{})
	api := newAdminAPI(server, AdminDeps{})
	mux := http.NewServeMux()
	api.register(mux)
	token, _ := api.sessions.issue()

	for _, route := range model.Routes {
		method, path, _ := strings.Cut(route, " ")
		if !strings.HasPrefix(path, "/api/admin/") || route == model.RouteAdminLogin {
			continue
		}
		path = strings.NewReplacer("{poiId}", "booth", "{bossId}", "clion").Replace(path)
		body := `{"confirm":"WIPE"}`
		if method == http.MethodPut {
			body = `{}`
		}
		response := send(mux, method, path, token, body)
		if got := decode[model.APIError](t, response, http.StatusInternalServerError); got.Code != model.ErrInternal {
			t.Errorf("%s: code %q", route, got.Code)
		}
	}
}

func TestAdminUnexpectedErrorsStayInTheLog(t *testing.T) {
	rig := newAdminRig(t).login()
	rig.clock.err = errSomethingElse
	var logged bytes.Buffer
	log.SetOutput(&logged)
	t.Cleanup(func() { log.SetOutput(os.Stderr) })

	response := rig.do(http.MethodPost, "/api/admin/game/start", "")

	got := decode[model.APIError](t, response, http.StatusInternalServerError)
	if got.Code != model.ErrInternal || strings.Contains(got.Message, "fire") {
		t.Errorf("error = %+v", got)
	}
	if !strings.Contains(logged.String(), errSomethingElse.Error()) {
		t.Errorf("log %q does not say what failed", logged.String())
	}
}

// TestAdminLogsNoSecrets makes good and bad logins, and checks that neither the
// password, a guess nor a token reaches the log.
func TestAdminLogsNoSecrets(t *testing.T) {
	rig := newAdminRig(t)
	var logged bytes.Buffer
	log.SetOutput(&logged)
	t.Cleanup(func() { log.SetOutput(os.Stderr) })

	wantError(t, send(rig.handler, http.MethodPost, "/api/admin/login", "", `{"password":"my-secret-guess"}`), model.ErrWrongPassword)
	rig.login()
	rig.do(http.MethodPut, "/api/admin/config", `{broken`)
	response := send(rig.handler, http.MethodPost, "/api/admin/login", "", `{"password":"my-secret-guess","x":1}`)

	for _, secret := range []string{adminPassword, "my-secret-guess", rig.token} {
		if strings.Contains(logged.String(), secret) {
			t.Errorf("the log holds %q", secret)
		}
		for _, body := range []string{response.Body.String()} {
			if strings.Contains(body, secret) {
				t.Errorf("an error body holds %q", secret)
			}
		}
	}
}

func TestPasswordMatches(t *testing.T) {
	tests := []struct {
		given, want string
		ok          bool
	}{
		{"a", "a", true},
		{"", "", true},
		{"a", "b", false},
		{"a", "", false},
		{"", "a", false},
		{"abc", "ab", false},
		{"ab", "abc", false},
		{"é", "é", true},
	}
	for _, test := range tests {
		if got := passwordMatches(test.given, test.want); got != test.ok {
			t.Errorf("passwordMatches(%q, %q) = %v", test.given, test.want, got)
		}
	}
}
