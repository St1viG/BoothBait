package qr

import (
	"encoding/json/v2"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"BoothBait/internal/api"
	"BoothBait/internal/game"
	"BoothBait/internal/model"
	"BoothBait/internal/player"
	"BoothBait/internal/quiz"
)

var (
	_ api.Tablets     = (*Tablets)(nil)
	_ api.TabletViews = (*Views)(nil)
	_ game.Codes      = (*Codes)(nil)
	_ player.Codes    = (*Codes)(nil)
	_ Board           = (*game.Rounds)(nil)
)

// openGate lets anyone fight.
type openGate struct{}

func (openGate) Refusal(time.Time) (model.ScanOutcome, *model.UnixMs, bool) { return "", nil, false }

// standing tells the player service nothing has happened yet.
type standing struct{}

func (standing) Standing(model.PlayerID) player.Standing { return player.Standing{} }

// A tablet is paired, and a new player registers with the printed booth code and
// scans another tablet's code, through the HTTP API with the real rounds.
func TestWiredIntoTheServer(t *testing.T) {
	pools, err := quiz.LoadPools(os.DirFS("../../data/questions"))
	if err != nil {
		t.Fatal(err)
	}
	library, err := quiz.NewLibrary(pools)
	if err != nil {
		t.Fatal(err)
	}
	config, err := api.LoadConfig(func(string) string { return "" })
	if err != nil {
		t.Fatal(err)
	}
	venue, settings := newVenue(), newSettings()
	codes := NewCodes(Key("a secret for the tests"), config.PublicURL, venue, settings)
	players := player.NewRegistry(nil)
	hub := api.NewHub()
	rounds := game.NewRounds(game.RoundDeps{
		Codes: codes, Venue: venue, Names: players, Gate: openGate{}, Settings: settings,
		Questions: library, Publisher: hub,
	}, game.NewLedger(nil, nil, nil), nil)
	t.Cleanup(rounds.Close)
	tablets := NewTablets(nil, venue, rounds)
	handler := api.New(config, api.Deps{
		Hub:         hub,
		Players:     player.NewService(players, player.Parts{Codes: codes, Venue: venue, Fights: rounds, Game: standing{}}),
		Rounds:      rounds,
		Tablets:     tablets,
		TabletViews: NewViews(codes, rounds, fakeGame{Status: model.GameRunning}),
	}).Handler()
	send := func(method, path, token, body string, status int, into any) {
		t.Helper()
		request := httptest.NewRequest(method, path, strings.NewReader(body))
		if token != "" {
			request.Header.Set("Authorization", "Bearer "+token)
		}
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, request)
		if response.Code != status {
			t.Fatalf("%s %s: status = %d, want %d; body %s", method, path, response.Code, status, response.Body)
		}
		if err := json.Unmarshal(response.Body.Bytes(), into); err != nil {
			t.Fatal(err)
		}
	}

	var paired model.PairResponse
	send(http.MethodPost, "/api/tablet/pair", "",
		`{"pairingCode":"`+pairingCode(t, tablets, "hall-a")+`"}`, http.StatusOK, &paired)
	var shown model.TabletSnapshot
	send(http.MethodGet, "/api/tablet", paired.Token, "", http.StatusOK, &shown)
	if shown.QR == nil {
		t.Fatal("the tablet shows no code")
	}

	printed, _ := codes.BoothURL("booth")
	var registered model.RegisterResponse
	send(http.MethodPost, "/api/players", "",
		`{"username":"Ana","code":"`+codeIn(t, printed)+`"}`, http.StatusCreated, &registered)
	if registered.Scan.Outcome != model.ScanJoined || registered.Scan.Round == nil {
		t.Fatalf("registering led to %+v, want a fight at the booth", registered.Scan)
	}

	var scanned model.ScanResult
	send(http.MethodPost, "/api/scan", "",
		`{"code":"`+codeIn(t, shown.QR.URL)+`"}`, http.StatusOK, &scanned)
	if scanned.Outcome != model.ScanGoToBooth || scanned.POI.ID != "hall-a" {
		t.Errorf("a stranger's scan = %+v, want go_to_booth at hall-a", scanned)
	}
	var refused model.APIError
	send(http.MethodPost, "/api/scan", "", `{"code":"made-up"}`, http.StatusBadRequest, &refused)
	if refused.Code != model.ErrInvalidCode {
		t.Errorf("a made up code = %q", refused.Code)
	}
}
