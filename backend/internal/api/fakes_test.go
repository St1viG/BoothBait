package api

import (
	"context"
	"encoding/json/v2"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"testing"

	"BoothBait/internal/model"
)

// tokens knows who holds which token, like the services' Authenticate.
type tokens[ID ~string] struct {
	mu     sync.Mutex
	owners map[string]ID
	// failure, if set, is what every lookup returns.
	failure error
}

func newTokens[ID ~string](token string, owner ID) *tokens[ID] {
	return &tokens[ID]{owners: map[string]ID{token: owner}}
}

func (t *tokens[ID]) Authenticate(_ context.Context, token string) (ID, error) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.failure != nil {
		return "", t.failure
	}
	owner, ok := t.owners[token]
	if !ok {
		return "", errUnauthorized
	}
	return owner, nil
}

func (t *tokens[ID]) set(token string, owner ID) {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.owners[token] = owner
}

func (t *tokens[ID]) drop(token string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	delete(t.owners, token)
}

// fakePlayers holds the token "ana" for player p1 and "bo" for player p2.
type fakePlayers struct {
	*tokens[model.PlayerID]
	registered []model.RegisterRequest
	emails     []model.EmailRequest
	saved      []model.GoogleRequest
	signedIn   []model.GoogleRequest
	err        error
}

func newFakePlayers() *fakePlayers {
	players := &fakePlayers{tokens: newTokens[model.PlayerID]("ana", "p1")}
	players.set("bo", "p2")
	return players
}

func (f *fakePlayers) Register(_ context.Context, request model.RegisterRequest) (model.RegisterResponse, error) {
	f.registered = append(f.registered, request)
	return model.RegisterResponse{Token: "new-token"}, f.err
}

func (f *fakePlayers) SetEmail(_ context.Context, player model.PlayerID, request model.EmailRequest) (model.Profile, error) {
	f.emails = append(f.emails, request)
	return model.Profile{ID: player}, f.err
}

func (f *fakePlayers) SaveWithGoogle(_ context.Context, player model.PlayerID, request model.GoogleRequest) (model.Profile, error) {
	f.saved = append(f.saved, request)
	return model.Profile{ID: player, Saved: true}, f.err
}

func (f *fakePlayers) SignInWithGoogle(_ context.Context, request model.GoogleRequest) (model.RegisterResponse, error) {
	f.signedIn = append(f.signedIn, request)
	return model.RegisterResponse{Token: "signed-in-token"}, f.err
}

// fakeRounds records the calls it gets.
type fakeRounds struct {
	scanned  []*model.PlayerID
	codes    []string
	answered []model.AnswerRequest
	left     []model.RoundID
	fought   []model.POIID
	players  []model.PlayerID
	err      error
}

func (f *fakeRounds) Scan(_ context.Context, player *model.PlayerID, code string) (model.ScanResult, error) {
	f.scanned = append(f.scanned, player)
	f.codes = append(f.codes, code)
	return model.ScanResult{Outcome: model.ScanJoined}, f.err
}

func (f *fakeRounds) Answer(_ context.Context, player model.PlayerID, round model.RoundID, request model.AnswerRequest) (model.AnswerResult, error) {
	f.players = append(f.players, player)
	f.answered = append(f.answered, request)
	return model.AnswerResult{RoundID: round, PlayerID: player}, f.err
}

func (f *fakeRounds) Leave(_ context.Context, player model.PlayerID, round model.RoundID) (model.FightResult, error) {
	f.players = append(f.players, player)
	f.left = append(f.left, round)
	return model.FightResult{RoundID: round, Outcome: model.OutcomeLeft}, f.err
}

func (f *fakeRounds) Fight(_ context.Context, player model.PlayerID, poi model.POIID) (model.ScanResult, error) {
	f.players = append(f.players, player)
	f.fought = append(f.fought, poi)
	return model.ScanResult{Outcome: model.ScanJoined}, f.err
}

// fakeTablets holds the token "tablet" for the POI "booth", and pairs the code
// "good" with that POI.
type fakeTablets struct {
	*tokens[model.POIID]
}

func newFakeTablets() fakeTablets {
	return fakeTablets{newTokens[model.POIID]("tablet", "booth")}
}

func (f fakeTablets) Pair(_ context.Context, code string) (model.PairResponse, error) {
	if code != "good" {
		return model.PairResponse{}, model.APIError{Code: model.ErrInvalidPairingCode, Message: "unknown code"}
	}
	return model.PairResponse{Token: "new-tablet", POI: model.POI{ID: "booth"}}, nil
}

// fakeViews builds snapshots that name their owner.
type fakeViews struct {
	// before, if set, runs before a snapshot is built.
	before func()
}

func (f fakeViews) PlayerSnapshot(_ context.Context, player model.PlayerID) (model.PlayerSnapshot, error) {
	if f.before != nil {
		f.before()
	}
	return model.PlayerSnapshot{Profile: model.Profile{ID: player}}, nil
}

func (f fakeViews) TabletSnapshot(_ context.Context, poi model.POIID) (model.TabletSnapshot, error) {
	if f.before != nil {
		f.before()
	}
	return model.TabletSnapshot{POI: model.POI{ID: poi}}, nil
}

func testConfig(t *testing.T) Config {
	t.Helper()
	publicURL, err := url.Parse("https://game.example")
	if err != nil {
		t.Fatal(err)
	}
	return Config{PublicURL: publicURL}
}

func testDeps() Deps {
	views := fakeViews{}
	return Deps{
		Players:     newFakePlayers(),
		Rounds:      &fakeRounds{},
		Tablets:     newFakeTablets(),
		PlayerViews: views,
		TabletViews: views,
	}
}

// send makes one request. An empty token sends no Authorization header.
func send(handler http.Handler, method, path, token, body string) *httptest.ResponseRecorder {
	request := httptest.NewRequest(method, path, strings.NewReader(body))
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	return response
}

// decode reads the body of a response with the wanted status.
func decode[T any](t *testing.T, response *httptest.ResponseRecorder, status int) T {
	t.Helper()
	if response.Code != status {
		t.Fatalf("status = %d, want %d; body %s", response.Code, status, response.Body)
	}
	if got := response.Header().Get("Content-Type"); got != "application/json" {
		t.Errorf("Content-Type = %q, want application/json", got)
	}
	var value T
	if err := json.Unmarshal(response.Body.Bytes(), &value); err != nil {
		t.Fatalf("decoding %s: %v", response.Body, err)
	}
	return value
}

// wantError checks that a request failed with the code and its status.
func wantError(t *testing.T, response *httptest.ResponseRecorder, code model.ErrorCode) {
	t.Helper()
	if got := decode[model.APIError](t, response, code.Status()); got.Code != code {
		t.Errorf("error code = %q, want %q", got.Code, code)
	}
}
