package api

import (
	"encoding/json/v2"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"BoothBait/internal/model"
	"BoothBait/internal/qr"
	"BoothBait/internal/quiz"
	"BoothBait/internal/venue"
)

// busyBoard says that the POI "busy" has a round, and is the part of the rounds
// that qr.Tablets and the venue read.
type busyBoard struct{ *venue.Venue }

func (busyBoard) RoundAt(poi model.POIID) *model.Round {
	if poi == "busy" {
		return &model.Round{}
	}
	return nil
}

// TestAdminWithTheRealSettingsVenueAndPools runs the routes over the parts that
// own their rules, so that their errors are seen to reach the client unchanged.
func TestAdminWithTheRealSettingsVenueAndPools(t *testing.T) {
	pools, err := quiz.LoadPools(os.DirFS("../../data/questions"))
	if err != nil {
		t.Fatal(err)
	}
	library, err := quiz.NewLibrary(pools)
	if err != nil {
		t.Fatal(err)
	}
	settings, err := venue.NewSettings(nil)
	if err != nil {
		t.Fatal(err)
	}
	v, err := venue.New(nil, library)
	if err != nil {
		t.Fatal(err)
	}
	tablets := qr.NewTablets(v.Records(), v, busyBoard{v})
	v.Attach(venue.Links{Busy: venue.BusyFromRounds(busyBoard{v}), Tablets: tablets})

	rig := newAdminRig(t)
	rig.settings, rig.venue, rig.pools = nil, nil, nil
	rig.api.deps.Settings, rig.api.deps.Venue, rig.api.deps.Pools, rig.api.deps.Tablets = settings, v, library, tablets
	rig.login()

	// An invalid configuration is the settings' own error, naming every problem.
	cfg := settings.Config()
	cfg.Rounds.JoinWindowMs = 0
	cfg.Prizes = []model.Prize{{Place: 0, Name: ""}}
	body, _ := json.Marshal(cfg)
	got := decode[model.APIError](t, rig.do(http.MethodPut, "/api/admin/config", string(body)), http.StatusBadRequest)
	if got.Code != model.ErrInvalidConfig || !strings.Contains(got.Message, "joinWindowMs") || !strings.Contains(got.Message, "prizes[0]") {
		t.Errorf("error = %+v, want both settings named", got)
	}
	cfg = settings.Config()
	cfg.Combat.PlayerHealth++
	body, _ = json.Marshal(cfg)
	decode[model.Config](t, rig.do(http.MethodPut, "/api/admin/config", string(body)), http.StatusOK)
	if settings.Config().Combat.PlayerHealth != cfg.Combat.PlayerHealth {
		t.Error("the settings did not change")
	}

	// The POI rules.
	put := func(id, body string) *httptest.ResponseRecorder {
		return rig.do(http.MethodPut, "/api/admin/pois/"+id, body)
	}
	spot := `{"name":"Spot","kind":"spot","bossId":"clion","capturable":true,"mapX":0.1,"mapY":0.2}`
	if poi := decode[model.AdminPOI](t, put("spot-1", spot), http.StatusOK); poi.TabletPaired || poi.BossID == nil {
		t.Errorf("POI = %+v", poi)
	}
	wantError(t, put("Bad_Id", spot), model.ErrInvalidPOI)
	wantError(t, put("spot-2", strings.Replace(spot, "clion", "nobody", 1)), model.ErrUnknownBoss)
	wantError(t, put("second-booth", strings.Replace(spot, `"spot"`, `"booth"`, 1)), model.ErrBoothExists)
	decode[model.AdminPOI](t, put("busy", spot), http.StatusOK)
	wantError(t, put("busy", spot), model.ErrPOIBusy)
	wantError(t, rig.do(http.MethodDelete, "/api/admin/pois/busy", ""), model.ErrPOIBusy)
	wantError(t, rig.do(http.MethodDelete, "/api/admin/pois/nowhere", ""), model.ErrNotFound)
	wantError(t, rig.do(http.MethodPost, "/api/admin/pois/nowhere/pairing-code", ""), model.ErrNotFound)

	// A pairing code works once, and the list shows the tablet after it is used.
	code := decode[model.PairingCodeResponse](t, rig.do(http.MethodPost, "/api/admin/pois/spot-1/pairing-code", ""), http.StatusOK)
	if len(code.PairingCode) != 6 || code.ExpiresAt == 0 {
		t.Errorf("pairing code = %+v", code)
	}
	if _, err := tablets.Pair(t.Context(), code.PairingCode); err != nil {
		t.Fatal(err)
	}
	paired := false
	for _, poi := range decode[model.AdminPOIList](t, rig.do(http.MethodGet, "/api/admin/pois", ""), http.StatusOK).POIs {
		paired = paired || (poi.ID == "spot-1" && poi.TabletPaired)
	}
	if !paired {
		t.Error("the list does not show the paired tablet")
	}
	if rig.api.deps.Venue.(*venue.Venue) != v {
		t.Fatal("rig is not using the real venue")
	}
	if response := rig.do(http.MethodDelete, "/api/admin/pois/spot-1", ""); response.Code != http.StatusNoContent {
		t.Errorf("delete answered %d", response.Code)
	}
	if tablets.Paired("spot-1") {
		t.Error("deleting the POI left its tablet paired")
	}

	// Replacing a pool changes the boss's name in the POI list.
	pool, _ := library.Pool("clion")
	pool.BossName = "CLion Prime"
	body, _ = json.Marshal(pool)
	decode[model.PoolSummary](t, rig.do(http.MethodPut, "/api/admin/pools/clion", string(body)), http.StatusOK)
	renamed := false
	for _, boss := range decode[model.AdminPOIList](t, rig.do(http.MethodGet, "/api/admin/pois", ""), http.StatusOK).Bosses {
		renamed = renamed || boss.Name == "CLion Prime"
	}
	if !renamed {
		t.Error("the POI list still has the old boss name")
	}
	pool.Questions = pool.Questions[:1]
	body, _ = json.Marshal(pool)
	wantError(t, rig.do(http.MethodPut, "/api/admin/pools/clion", string(body)), model.ErrInvalidPool)
	if got, _ := library.Pool("clion"); got.BossName != "CLion Prime" || len(got.Questions) <= 1 {
		t.Error("a refused pool replaced the library's")
	}
}
