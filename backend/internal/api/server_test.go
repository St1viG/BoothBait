package api

import (
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"BoothBait/internal/model"
)

func TestHealth(t *testing.T) {
	response := send(New(testConfig(t), Deps{}).Handler(), http.MethodGet, "/health", "", "")

	body := decode[struct {
		Status string `json:"status"`
	}](t, response, http.StatusOK)
	if body.Status != "ok" {
		t.Errorf("status field = %q, want ok", body.Status)
	}
	if got := response.Header().Get("Cache-Control"); got != "no-store" {
		t.Errorf("Cache-Control = %q, want no-store", got)
	}
}

func TestEveryRouteIsServed(t *testing.T) {
	server := New(testConfig(t), Deps{})
	for _, route := range model.Routes {
		method, path, _ := strings.Cut(route, " ")
		path = strings.NewReplacer("{roundId}", "r1", "{poiId}", "booth", "{bossId}", "clion").Replace(path)

		if _, pattern := server.mux.Handler(httptest.NewRequest(method, path, nil)); pattern != route {
			t.Errorf("%s %s matched %q, want %q", method, path, pattern, route)
		}
	}
}

func TestUnknownRequests(t *testing.T) {
	handler := New(testConfig(t), testDeps()).Handler()
	tests := []struct {
		method, path string
		want         int
	}{
		{http.MethodPost, "/health", http.StatusMethodNotAllowed},
		{http.MethodGet, "/health/more", http.StatusNotFound},
		{http.MethodGet, "/", http.StatusNotFound},
		{http.MethodGet, "/api/nothing", http.StatusNotFound},
		{http.MethodGet, "/api/scan", http.StatusMethodNotAllowed},
		{http.MethodDelete, "/api/me", http.StatusMethodNotAllowed},
	}
	for _, test := range tests {
		if got := send(handler, test.method, test.path, "ana", "").Code; got != test.want {
			t.Errorf("%s %s: status = %d, want %d", test.method, test.path, got, test.want)
		}
	}
}

func TestUnknownAPIPathHasAnErrorBody(t *testing.T) {
	handler := New(testConfig(t), testDeps()).Handler()

	for _, path := range []string{"/api/", "/api/nothing", "/api/me/more", "/api/rounds/r1"} {
		wantError(t, send(handler, http.MethodGet, path, "", ""), model.ErrNotFound)
	}

	// Outside the API, and for a wrong method, the mux answers as usual.
	outside := send(handler, http.MethodGet, "/nothing", "", "")
	if got := outside.Header().Get("Content-Type"); !strings.HasPrefix(got, "text/plain") {
		t.Errorf("outside the API: Content-Type = %q, want plain text", got)
	}
	wrongMethod := send(handler, http.MethodDelete, "/api/me", "ana", "")
	if wrongMethod.Code != http.StatusMethodNotAllowed || !strings.Contains(wrongMethod.Header().Get("Allow"), "GET") {
		t.Errorf("wrong method: status %d, Allow %q", wrongMethod.Code, wrongMethod.Header().Get("Allow"))
	}
}

// A missing service must never answer unauthorized: the phone would drop its
// token.
func TestMissingServicesAreNotAvailable(t *testing.T) {
	handler := New(testConfig(t), Deps{}).Handler()
	tests := []struct{ method, path, token, body string }{
		{http.MethodPost, "/api/players", "", `{"username":"ana","code":"c"}`},
		{http.MethodPost, "/api/scan", "", `{"code":"c"}`},
		{http.MethodPost, "/api/scan", "ana", `{"code":"c"}`},
		{http.MethodGet, "/api/me", "ana", ""},
		{http.MethodPost, "/api/rounds/r1/leave", "ana", ""},
		{http.MethodPost, "/api/tablet/pair", "", `{"pairingCode":"c"}`},
		{http.MethodGet, "/api/tablet", "tablet", ""},
	}
	for _, test := range tests {
		t.Run(test.method+" "+test.path, func(t *testing.T) {
			wantError(t, send(handler, test.method, test.path, test.token, test.body), model.ErrInternal)
		})
	}
}

func TestServiceErrors(t *testing.T) {
	tests := []struct {
		name string
		err  error
		want model.APIError
	}{
		{
			"expected",
			model.APIError{Code: model.ErrUsernameTaken, Message: "pick another"},
			model.APIError{Code: model.ErrUsernameTaken, Message: "pick another"},
		},
		{
			"wrapped",
			fmt.Errorf("registering: %w", model.APIError{Code: model.ErrCodeExpired, Message: "scan again"}),
			model.APIError{Code: model.ErrCodeExpired, Message: "scan again"},
		},
		{"unexpected", errors.New("database password is hunter2"), errInternal},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			players := newFakePlayers()
			players.err = test.err
			handler := New(testConfig(t), Deps{Players: players}).Handler()

			response := send(handler, http.MethodPost, "/api/players", "", `{"username":"ana","code":"c"}`)

			if got := decode[model.APIError](t, response, test.want.Code.Status()); got != test.want {
				t.Errorf("body = %+v, want %+v", got, test.want)
			}
		})
	}
}

func TestPanicIsInternalError(t *testing.T) {
	views := fakeViews{before: func() { panic("boom") }}
	handler := New(testConfig(t), Deps{Players: newFakePlayers(), PlayerViews: views}).Handler()

	wantError(t, send(handler, http.MethodGet, "/api/me", "ana", ""), model.ErrInternal)
}

func TestAbortedHandlerStaysAborted(t *testing.T) {
	handler := recoverPanics(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic(http.ErrAbortHandler)
	}))
	defer func() {
		if recovered := recover(); recovered != http.ErrAbortHandler {
			t.Errorf("recovered %v, want ErrAbortHandler to pass through", recovered)
		}
	}()
	send(handler, http.MethodGet, "/", "", "")
}
