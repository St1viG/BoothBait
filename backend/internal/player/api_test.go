package player

import (
	"encoding/json/v2"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"BoothBait/internal/api"
	"BoothBait/internal/model"
)

var _ api.Players = (*Service)(nil)

// Registers and sends an email over the HTTP API of BE1.
func TestThroughTheAPI(t *testing.T) {
	config, err := api.LoadConfig(func(string) string { return "" })
	if err != nil {
		t.Fatal(err)
	}
	service, _ := newService(&fakeGame{})
	handler := api.New(config, api.Deps{Players: service}).Handler()
	send := func(method, path, token, body string, status int) []byte {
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
		return response.Body.Bytes()
	}

	var registered model.RegisterResponse
	body := send(http.MethodPost, "/api/players", "", `{"username":"Ana","code":"booth"}`, http.StatusCreated)
	if err := json.Unmarshal(body, &registered); err != nil {
		t.Fatal(err)
	}
	// The contract never leaves a list out.
	if !strings.Contains(string(body), `"flags":[]`) {
		t.Errorf("body %s has no empty list of flags", body)
	}

	send(http.MethodPost, "/api/players", "", `{"username":"ana","code":"booth"}`, http.StatusConflict)
	send(http.MethodPost, "/api/players", "", `{"username":"Bo","code":"spot"}`, http.StatusForbidden)
	send(http.MethodPost, "/api/players", "", `{"username":"Bo","code":"old"}`, http.StatusGone)

	var profile model.Profile
	body = send(http.MethodPut, "/api/me/email", registered.Token, `{"email":"ana@example.com","consent":true}`, http.StatusOK)
	if err := json.Unmarshal(body, &profile); err != nil {
		t.Fatal(err)
	}
	if profile.ID != registered.Profile.ID || profile.EmailStatus != model.EmailUnverified {
		t.Errorf("profile = %+v", profile)
	}
	send(http.MethodPut, "/api/me/email", registered.Token, `{"email":"ana@example.com","consent":false}`, http.StatusBadRequest)
	send(http.MethodPut, "/api/me/email", "wrong", `{"email":"ana@example.com","consent":true}`, http.StatusUnauthorized)
}
