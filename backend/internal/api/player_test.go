package api

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"slices"
	"strings"
	"testing"

	"BoothBait/internal/model"
)

func TestRegister(t *testing.T) {
	players := newFakePlayers()
	handler := New(testConfig(t), Deps{Players: players}).Handler()

	response := send(handler, http.MethodPost, "/api/players", "", `{"username":"Ana","code":"booth-code"}`)

	if got := decode[model.RegisterResponse](t, response, http.StatusCreated); got.Token != "new-token" {
		t.Errorf("token = %q, want new-token", got.Token)
	}
	want := []model.RegisterRequest{{Username: "Ana", Code: "booth-code"}}
	if !slices.Equal(players.registered, want) {
		t.Errorf("registered %+v, want %+v", players.registered, want)
	}
}

func TestScan(t *testing.T) {
	t.Run("without a token", func(t *testing.T) {
		rounds := &fakeRounds{}
		handler := New(testConfig(t), Deps{Players: newFakePlayers(), Rounds: rounds}).Handler()

		response := send(handler, http.MethodPost, "/api/scan", "", `{"code":"c1"}`)

		decode[model.ScanResult](t, response, http.StatusOK)
		if len(rounds.scanned) != 1 || rounds.scanned[0] != nil || rounds.codes[0] != "c1" {
			t.Errorf("scanned %v with %v, want no player and c1", rounds.scanned, rounds.codes)
		}
	})

	t.Run("with a token", func(t *testing.T) {
		rounds := &fakeRounds{}
		handler := New(testConfig(t), Deps{Players: newFakePlayers(), Rounds: rounds}).Handler()

		response := send(handler, http.MethodPost, "/api/scan", "ana", `{"code":"c1"}`)

		decode[model.ScanResult](t, response, http.StatusOK)
		if len(rounds.scanned) != 1 || rounds.scanned[0] == nil || *rounds.scanned[0] != "p1" {
			t.Errorf("scanned %v, want player p1", rounds.scanned)
		}
	})

	t.Run("with a token that is not valid", func(t *testing.T) {
		rounds := &fakeRounds{}
		handler := New(testConfig(t), Deps{Players: newFakePlayers(), Rounds: rounds}).Handler()

		wantError(t, send(handler, http.MethodPost, "/api/scan", "stale", `{"code":"c1"}`), model.ErrUnauthorized)
		if len(rounds.scanned) != 0 {
			t.Error("the scan went ahead")
		}
	})
}

func TestPlayerEndpointsNeedAToken(t *testing.T) {
	handler := New(testConfig(t), testDeps()).Handler()
	routes := []struct{ method, path string }{
		{http.MethodGet, "/api/me"},
		{http.MethodPut, "/api/me/email"},
		{http.MethodPost, "/api/rounds/r1/answer"},
		{http.MethodPost, "/api/rounds/r1/leave"},
	}
	headers := []string{"", "ana", "Bearer", "Bearer ", "Basic ana", "Bearer stale", "Bearer tablet"}

	for _, route := range routes {
		for _, header := range headers {
			request := httptest.NewRequest(route.method, route.path, strings.NewReader("{}"))
			if header != "" {
				request.Header.Set("Authorization", header)
			}
			response := httptest.NewRecorder()
			handler.ServeHTTP(response, request)

			if response.Code != http.StatusUnauthorized {
				t.Errorf("%s %s with %q: status = %d, want 401", route.method, route.path, header, response.Code)
			}
		}
	}
}

func TestBearerSchemeIgnoresCase(t *testing.T) {
	request := httptest.NewRequest(http.MethodGet, "/api/me", nil)
	request.Header.Set("Authorization", "bearer ana")

	if token, ok := bearerToken(request); !ok || token != "ana" {
		t.Errorf("bearerToken = %q, %v, want ana", token, ok)
	}
}

func TestFailedLookupIsNotUnauthorized(t *testing.T) {
	players := newFakePlayers()
	players.failure = errors.New("database is closed")
	deps := testDeps()
	deps.Players = players
	handler := New(testConfig(t), deps).Handler()

	wantError(t, send(handler, http.MethodGet, "/api/me", "ana", ""), model.ErrInternal)
	wantError(t, send(handler, http.MethodPost, "/api/scan", "ana", `{"code":"c"}`), model.ErrInternal)
}

func TestMe(t *testing.T) {
	handler := New(testConfig(t), testDeps()).Handler()

	response := send(handler, http.MethodGet, "/api/me", "bo", "")

	if got := decode[model.PlayerSnapshot](t, response, http.StatusOK); got.Profile.ID != "p2" {
		t.Errorf("snapshot of %q, want p2", got.Profile.ID)
	}
}

func TestSetEmail(t *testing.T) {
	players := newFakePlayers()
	handler := New(testConfig(t), Deps{Players: players}).Handler()

	response := send(handler, http.MethodPut, "/api/me/email", "ana", `{"email":"ana@example.com","consent":true}`)

	if got := decode[model.Profile](t, response, http.StatusOK); got.ID != "p1" {
		t.Errorf("profile of %q, want p1", got.ID)
	}
	want := []model.EmailRequest{{Email: "ana@example.com", Consent: true}}
	if !slices.Equal(players.emails, want) {
		t.Errorf("stored %+v, want %+v", players.emails, want)
	}
}

func TestAnswer(t *testing.T) {
	tests := []struct {
		name, body string
		want       model.AnswerRequest
	}{
		{"first choice", `{"seq":3,"choice":0}`, model.AnswerRequest{Seq: 3, Choice: 0}},
		{"other choice", `{"seq":3,"choice":2}`, model.AnswerRequest{Seq: 3, Choice: 2}},
		{"missing choice", `{"seq":3}`, model.AnswerRequest{Seq: 3, Choice: -1}},
		{"null choice", `{"seq":3,"choice":null}`, model.AnswerRequest{Seq: 3, Choice: -1}},
		{"null body", `null`, model.AnswerRequest{Seq: 0, Choice: -1}},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			rounds := &fakeRounds{}
			handler := New(testConfig(t), Deps{Players: newFakePlayers(), Rounds: rounds}).Handler()

			response := send(handler, http.MethodPost, "/api/rounds/r7/answer", "ana", test.body)

			result := decode[model.AnswerResult](t, response, http.StatusOK)
			if result.RoundID != "r7" || result.PlayerID != "p1" {
				t.Errorf("answered round %q as %q, want r7 and p1", result.RoundID, result.PlayerID)
			}
			if !slices.Equal(rounds.answered, []model.AnswerRequest{test.want}) {
				t.Errorf("answered %+v, want %+v", rounds.answered, test.want)
			}
		})
	}
}

// answerBody stands in for model.AnswerRequest, so it has to keep up with it.
func TestAnswerBodyMatchesModel(t *testing.T) {
	fields := func(value any) (names []string) {
		for field := range reflect.TypeOf(value).Fields() {
			names = append(names, field.Name+" "+field.Tag.Get("json"))
		}
		return names
	}
	if got, want := fields(answerBody{}), fields(model.AnswerRequest{}); !slices.Equal(got, want) {
		t.Errorf("answerBody has %q, model.AnswerRequest has %q", got, want)
	}
}

func TestLeave(t *testing.T) {
	rounds := &fakeRounds{}
	handler := New(testConfig(t), Deps{Players: newFakePlayers(), Rounds: rounds}).Handler()

	response := send(handler, http.MethodPost, "/api/rounds/r7/leave", "bo", "")

	decode[model.FightResult](t, response, http.StatusOK)
	if !slices.Equal(rounds.left, []model.RoundID{"r7"}) || !slices.Equal(rounds.players, []model.PlayerID{"p2"}) {
		t.Errorf("left %v as %v, want r7 as p2", rounds.left, rounds.players)
	}
}

func TestBadBodies(t *testing.T) {
	tests := map[string]string{
		"empty":           ``,
		"not JSON":        `code`,
		"wrong type":      `{"code":5}`,
		"not an object":   `["c"]`,
		"unknown field":   `{"code":"c","admin":true}`,
		"wrong case":      `{"Code":"c"}`,
		"duplicate field": `{"code":"a","code":"b"}`,
		"trailing data":   `{"code":"c"}{}`,
		"cut off":         `{"code":"c"`,
		"too large":       `{"code":"` + strings.Repeat("x", maxBodyBytes) + `"}`,
	}
	for name, body := range tests {
		t.Run(name, func(t *testing.T) {
			rounds := &fakeRounds{}
			handler := New(testConfig(t), Deps{Rounds: rounds}).Handler()

			wantError(t, send(handler, http.MethodPost, "/api/scan", "", body), model.ErrBadRequest)
			if len(rounds.scanned) != 0 {
				t.Error("the scan went ahead")
			}
		})
	}
}

func TestFightByTappingASpot(t *testing.T) {
	online := func(t *testing.T) Config {
		config := testConfig(t)
		config.Mode = ModeOnline
		return config
	}

	t.Run("online, with a token", func(t *testing.T) {
		rounds := &fakeRounds{}
		handler := New(online(t), Deps{Players: newFakePlayers(), Rounds: rounds}).Handler()

		response := send(handler, http.MethodPost, "/api/pois/spot-3/fight", "ana", "")

		if got := decode[model.ScanResult](t, response, http.StatusOK); got.Outcome != model.ScanJoined {
			t.Errorf("outcome = %s, want joined", got.Outcome)
		}
		if !slices.Equal(rounds.fought, []model.POIID{"spot-3"}) || !slices.Equal(rounds.players, []model.PlayerID{"p1"}) {
			t.Errorf("fought %v as %v, want spot-3 as p1", rounds.fought, rounds.players)
		}
	})

	t.Run("online, without a token", func(t *testing.T) {
		rounds := &fakeRounds{}
		handler := New(online(t), Deps{Players: newFakePlayers(), Rounds: rounds}).Handler()

		wantError(t, send(handler, http.MethodPost, "/api/pois/spot-3/fight", "", ""), model.ErrUnauthorized)
		if len(rounds.fought) != 0 {
			t.Errorf("fought %v, want nothing", rounds.fought)
		}
	})

	t.Run("online, a refusal of the game", func(t *testing.T) {
		rounds := &fakeRounds{err: model.APIError{Code: model.ErrNotFound, Message: "no such spot"}}
		handler := New(online(t), Deps{Players: newFakePlayers(), Rounds: rounds}).Handler()

		wantError(t, send(handler, http.MethodPost, "/api/pois/nowhere/fight", "ana", ""), model.ErrNotFound)
	})

	t.Run("at the venue", func(t *testing.T) {
		rounds := &fakeRounds{}
		handler := New(testConfig(t), Deps{Players: newFakePlayers(), Rounds: rounds}).Handler()

		wantError(t, send(handler, http.MethodPost, "/api/pois/spot-3/fight", "ana", ""), model.ErrOnlineOnly)
		if len(rounds.fought) != 0 {
			t.Errorf("fought %v, want nothing: at the venue only a scan starts a fight", rounds.fought)
		}
	})
}

func TestGoogleRoutes(t *testing.T) {
	online := testConfig(t)
	online.Mode = ModeOnline

	t.Run("saving, with a token", func(t *testing.T) {
		players := newFakePlayers()
		handler := New(online, Deps{Players: players}).Handler()

		response := send(handler, http.MethodPost, "/api/me/google", "ana", `{"credential":"id-token"}`)

		if got := decode[model.Profile](t, response, http.StatusOK); !got.Saved || got.ID != "p1" {
			t.Errorf("profile = %+v, want p1 saved", got)
		}
		if len(players.saved) != 1 || players.saved[0].Credential != "id-token" {
			t.Errorf("saved %+v, want the credential passed on", players.saved)
		}
		wantError(t, send(handler, http.MethodPost, "/api/me/google", "", `{"credential":"id-token"}`), model.ErrUnauthorized)
	})

	t.Run("signing in, without a token", func(t *testing.T) {
		players := newFakePlayers()
		handler := New(online, Deps{Players: players}).Handler()

		response := send(handler, http.MethodPost, "/api/login/google", "", `{"credential":"id-token"}`)

		if got := decode[model.RegisterResponse](t, response, http.StatusOK); got.Token != "signed-in-token" {
			t.Errorf("token = %q, want the new one", got.Token)
		}
	})

	t.Run("failed sign-ins are limited", func(t *testing.T) {
		players := newFakePlayers()
		players.err = model.APIError{Code: model.ErrAccountNotFound, Message: "no player"}
		handler := New(online, Deps{Players: players}).Handler()

		for range googleAttempts {
			wantError(t, send(handler, http.MethodPost, "/api/login/google", "", `{"credential":"x"}`), model.ErrAccountNotFound)
		}
		wantError(t, send(handler, http.MethodPost, "/api/login/google", "", `{"credential":"x"}`), model.ErrTooManyRequests)
	})

	t.Run("at the venue", func(t *testing.T) {
		players := newFakePlayers()
		handler := New(testConfig(t), Deps{Players: players}).Handler()

		wantError(t, send(handler, http.MethodPost, "/api/me/google", "ana", `{"credential":"x"}`), model.ErrOnlineOnly)
		wantError(t, send(handler, http.MethodPost, "/api/login/google", "", `{"credential":"x"}`), model.ErrOnlineOnly)
		if len(players.saved)+len(players.signedIn) != 0 {
			t.Error("the venue server passed a Google request on")
		}
	})
}
