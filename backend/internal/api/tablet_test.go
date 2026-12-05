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

// Behind Caddy every request comes from the proxy's address.
func TestPairingLimitsClientsBehindAProxySeparately(t *testing.T) {
	handler := New(testConfig(t), testDeps()).Handler()
	pair := func(client, code string) *httptest.ResponseRecorder {
		request := httptest.NewRequest(http.MethodPost, "/api/tablet/pair",
			strings.NewReader(`{"pairingCode":"`+code+`"}`))
		request.RemoteAddr = "172.18.0.2:40000"
		request.Header.Set("X-Forwarded-For", client)
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, request)
		return response
	}

	for range pairingAttempts {
		wantError(t, pair("198.51.100.4", "bad"), model.ErrInvalidPairingCode)
	}
	wantError(t, pair("198.51.100.4", "good"), model.ErrTooManyRequests)

	decode[model.PairResponse](t, pair("198.51.100.5", "good"), http.StatusOK)
}

func TestClientAddress(t *testing.T) {
	tests := []struct {
		name      string
		peer      string
		forwarded []string
		want      string
	}{
		{"direct", "203.0.113.7:5000", nil, "203.0.113.7"},
		{"public peer cannot claim an address", "203.0.113.7:5000", []string{"198.51.100.4"}, "203.0.113.7"},
		{"proxy on a private network", "172.18.0.2:5000", []string{"198.51.100.4"}, "198.51.100.4"},
		{"proxy on this machine", "[::1]:5000", []string{"2001:db8::1"}, "2001:db8::1"},
		{"proxy on a mapped address", "[::ffff:10.0.0.2]:5000", []string{"198.51.100.4"}, "198.51.100.4"},
		{"client sent its own entry", "172.18.0.2:5000", []string{"1.2.3.4, 198.51.100.4"}, "198.51.100.4"},
		{"client sent its own header", "172.18.0.2:5000", []string{"1.2.3.4", "198.51.100.4"}, "198.51.100.4"},
		{"not an address", "172.18.0.2:5000", []string{"unknown"}, "172.18.0.2"},
		{"no header", "172.18.0.2:5000", nil, "172.18.0.2"},
		{"peer without a port", "203.0.113.7", nil, "203.0.113.7"},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodPost, "/api/tablet/pair", nil)
			request.RemoteAddr = test.peer
			request.Header["X-Forwarded-For"] = test.forwarded

			if got := clientAddress(request); got != test.want {
				t.Errorf("clientAddress = %q, want %q", got, test.want)
			}
		})
	}
}
