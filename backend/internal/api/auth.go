package api

import (
	"context"
	"net/http"
	"strings"

	"BoothBait/internal/model"
)

var errUnauthorized = model.APIError{Code: model.ErrUnauthorized, Message: "the token is missing or not valid"}

// lookup finds the owner of a token, as Players.Authenticate does.
type lookup[ID any] func(ctx context.Context, token string) (ID, error)

// bearerToken is the token in the Authorization header.
func bearerToken(r *http.Request) (string, bool) {
	scheme, token, found := strings.Cut(r.Header.Get("Authorization"), " ")
	token = strings.TrimSpace(token)
	if !found || !strings.EqualFold(scheme, "Bearer") || token == "" {
		return "", false
	}
	return token, true
}

// authenticate returns the owner of the request's token.
func authenticate[ID any](r *http.Request, find lookup[ID]) (ID, error) {
	token, ok := bearerToken(r)
	if !ok {
		var none ID
		return none, errUnauthorized
	}
	return find(r.Context(), token)
}

// withToken runs handle for the owner of the request's token, and answers a
// request without a valid one itself.
func withToken[ID any](find lookup[ID], handle func(http.ResponseWriter, *http.Request, ID)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, err := authenticate(r, find)
		if err != nil {
			writeError(w, r, err)
			return
		}
		handle(w, r, id)
	}
}

// optionalPlayer is the player of the request, or nil without a token. A token
// that is not valid is an error, so that the phone learns to drop it.
func (s *Server) optionalPlayer(r *http.Request) (*model.PlayerID, error) {
	if r.Header.Get("Authorization") == "" {
		return nil, nil
	}
	player, err := authenticate(r, s.players.Authenticate)
	if err != nil {
		return nil, err
	}
	return &player, nil
}
