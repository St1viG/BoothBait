package api

import (
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"BoothBait/internal/model"
)

// fromOrigin makes one request as a page of the origin would.
func fromOrigin(handler http.Handler, method, path, origin string, headers map[string]string) *httptest.ResponseRecorder {
	request := httptest.NewRequest(method, path, strings.NewReader(""))
	if origin != "" {
		request.Header.Set("Origin", origin)
	}
	for name, value := range headers {
		request.Header.Set(name, value)
	}
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	return response
}

func TestThePublicOriginMayCallTheAPI(t *testing.T) {
	handler := New(testConfig(t), testDeps()).Handler()

	response := fromOrigin(handler, http.MethodGet, "/api/me", "https://game.example",
		map[string]string{"Authorization": "Bearer ana"})

	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200; body %s", response.Code, response.Body)
	}
	if got := response.Header().Get("Access-Control-Allow-Origin"); got != "https://game.example" {
		t.Errorf("Access-Control-Allow-Origin = %q, want the public origin", got)
	}
	if !slices.Contains(response.Header().Values("Vary"), "Origin") {
		t.Errorf("Vary = %q, want Origin: a cache must not give one origin's answer to another", response.Header().Values("Vary"))
	}
	if got := response.Header().Get("Access-Control-Allow-Credentials"); got != "" {
		t.Errorf("Access-Control-Allow-Credentials = %q, want none: auth is a bearer token", got)
	}
}

func TestAPreflightFromThePublicOriginIsAnswered(t *testing.T) {
	handler := New(testConfig(t), testDeps()).Handler()

	response := fromOrigin(handler, http.MethodOptions, "/api/scan", "https://game.example", map[string]string{
		"Access-Control-Request-Method":  "POST",
		"Access-Control-Request-Headers": "authorization,content-type",
	})

	if response.Code != http.StatusNoContent {
		t.Fatalf("status = %d, want 204; body %s", response.Code, response.Body)
	}
	header := response.Header()
	if got := header.Get("Access-Control-Allow-Origin"); got != "https://game.example" {
		t.Errorf("Access-Control-Allow-Origin = %q, want the public origin", got)
	}
	for _, method := range []string{"GET", "POST", "PUT", "DELETE"} {
		if !strings.Contains(header.Get("Access-Control-Allow-Methods"), method) {
			t.Errorf("Access-Control-Allow-Methods = %q, want %s in it", header.Get("Access-Control-Allow-Methods"), method)
		}
	}
	for _, name := range []string{"Authorization", "Content-Type"} {
		if !strings.Contains(header.Get("Access-Control-Allow-Headers"), name) {
			t.Errorf("Access-Control-Allow-Headers = %q, want %s in it", header.Get("Access-Control-Allow-Headers"), name)
		}
	}
	if header.Get("Access-Control-Max-Age") == "" {
		t.Error("no Access-Control-Max-Age: every request would be preceded by a preflight")
	}
}

func TestOtherOriginsGetNoCORSHeaders(t *testing.T) {
	handler := New(testConfig(t), testDeps()).Handler()

	for _, origin := range []string{
		"https://evil.example",
		"http://game.example",               // another scheme is another origin
		"https://game.example.evil.example", // a lookalike host
		"https://game.example:8443",         // another port
	} {
		response := fromOrigin(handler, http.MethodGet, "/api/display", origin, nil)
		if got := response.Header().Get("Access-Control-Allow-Origin"); got != "" {
			t.Errorf("origin %s: Access-Control-Allow-Origin = %q, want none", origin, got)
		}

		preflight := fromOrigin(handler, http.MethodOptions, "/api/scan", origin,
			map[string]string{"Access-Control-Request-Method": "POST"})
		if preflight.Code == http.StatusNoContent || preflight.Header().Get("Access-Control-Allow-Origin") != "" {
			t.Errorf("origin %s: preflight answered %d with Access-Control-Allow-Origin %q, want it refused",
				origin, preflight.Code, preflight.Header().Get("Access-Control-Allow-Origin"))
		}
	}
}

func TestARequestWithoutOriginIsServedAsBefore(t *testing.T) {
	handler := New(testConfig(t), testDeps()).Handler()

	response := send(handler, http.MethodGet, "/api/me", "ana", "")

	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200; body %s", response.Code, response.Body)
	}
	if got := response.Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Errorf("Access-Control-Allow-Origin = %q, want none", got)
	}
}

func TestErrorsReachThePublicOrigin(t *testing.T) {
	// Without the header on errors, the page would see a network failure instead
	// of the error code it can explain.
	handler := New(testConfig(t), testDeps()).Handler()

	response := fromOrigin(handler, http.MethodGet, "/api/me", "https://game.example", nil)

	wantError(t, response, model.ErrUnauthorized)
	if got := response.Header().Get("Access-Control-Allow-Origin"); got != "https://game.example" {
		t.Errorf("Access-Control-Allow-Origin = %q, want the public origin on an error too", got)
	}
}
