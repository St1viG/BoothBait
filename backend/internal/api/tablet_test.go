package api

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"BoothBait/internal/model"
)

func TestPair(t *testing.T) {
	handler := New(testConfig(t), testDeps()).Handler()

	response := send(handler, http.MethodPost, "/api/tablet/pair", "", `{"pairingCode":"good"}`)

	got := decode[model.PairResponse](t, response, http.StatusOK)
	if got.Token != "new-tablet" || got.POI.ID != "booth" {
		t.Errorf("paired %+v, want new-tablet at booth", got)
	}
}

func TestTablet(t *testing.T) {
	handler := New(testConfig(t), testDeps()).Handler()

	response := send(handler, http.MethodGet, "/api/tablet", "tablet", "")

	if got := decode[model.TabletSnapshot](t, response, http.StatusOK); got.POI.ID != "booth" {
		t.Errorf("snapshot of %q, want booth", got.POI.ID)
	}
	// Neither no token nor a player's token opens it.
	wantError(t, send(handler, http.MethodGet, "/api/tablet", "", ""), model.ErrUnauthorized)
	wantError(t, send(handler, http.MethodGet, "/api/tablet", "ana", ""), model.ErrUnauthorized)
}

func TestPairingIsRateLimited(t *testing.T) {
	server := New(testConfig(t), testDeps())
	now := time.Date(2026, 12, 5, 12, 0, 0, 0, time.UTC)
	server.pairingLimit.now = func() time.Time { return now }
	pair := func(address, code string) *httptest.ResponseRecorder {
		request := httptest.NewRequest(http.MethodPost, "/api/tablet/pair",
			strings.NewReader(`{"pairingCode":"`+code+`"}`))
		request.RemoteAddr = address
		response := httptest.NewRecorder()
		server.Handler().ServeHTTP(response, request)
		return response
	}

	// Successful pairings do not use up attempts.
	for range pairingAttempts * 2 {
		decode[model.PairResponse](t, pair("10.0.0.1:1000", "good"), http.StatusOK)
	}
	// The port differs from request to request; the address counts.
	for i := range pairingAttempts {
		wantError(t, pair("10.0.0.1:"+strings.Repeat("1", i%4+1), "bad"), model.ErrInvalidPairingCode)
	}
	wantError(t, pair("10.0.0.1:2000", "bad"), model.ErrTooManyRequests)
	wantError(t, pair("10.0.0.1:2000", "good"), model.ErrTooManyRequests)

	decode[model.PairResponse](t, pair("10.0.0.2:1000", "good"), http.StatusOK)

	now = now.Add(pairingWindow)
	decode[model.PairResponse](t, pair("10.0.0.1:2000", "good"), http.StatusOK)
}
