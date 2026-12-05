package api

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"net/http"
	"sync"
	"time"

	"BoothBait/internal/model"
)

const (
	// adminSessionLife is how long an admin token works. A day of the event needs
	// one login; the panel logs in again on unauthorized.
	adminSessionLife = 12 * time.Hour
	// maxAdminSessions bounds the memory a client that logs in again and again can
	// take. The oldest session goes first.
	maxAdminSessions = 64
)

var (
	errWrongPassword = model.APIError{Code: model.ErrWrongPassword, Message: "the password is wrong"}
	errAdminDisabled = model.APIError{Code: model.ErrAdminDisabled, Message: "this server has no admin password"}
)

// adminSessions are the tokens that were issued at a login. Only their SHA-256
// is kept, as with the player and tablet tokens.
type adminSessions struct {
	now func() time.Time

	mu      sync.Mutex
	expires map[[sha256.Size]byte]time.Time
}

func newAdminSessions() *adminSessions {
	return &adminSessions{now: time.Now, expires: map[[sha256.Size]byte]time.Time{}}
}

// issue makes a token that works until the end of its life.
func (s *adminSessions) issue() (token string, expiresAt time.Time) {
	token = rand.Text()
	now := s.now()
	expiresAt = now.Add(adminSessionLife)

	s.mu.Lock()
	defer s.mu.Unlock()
	for hash, end := range s.expires {
		if !now.Before(end) {
			delete(s.expires, hash)
		}
	}
	for len(s.expires) >= maxAdminSessions {
		var oldest [sha256.Size]byte
		var oldestEnd time.Time
		for hash, end := range s.expires {
			if oldestEnd.IsZero() || end.Before(oldestEnd) {
				oldest, oldestEnd = hash, end
			}
		}
		delete(s.expires, oldest)
	}
	s.expires[sha256.Sum256([]byte(token))] = expiresAt
	return token, expiresAt
}

// authenticate accepts a token that was issued and has not expired.
func (s *adminSessions) authenticate(_ context.Context, token string) (struct{}, error) {
	hash := sha256.Sum256([]byte(token))
	s.mu.Lock()
	defer s.mu.Unlock()
	end, ok := s.expires[hash]
	if ok && !s.now().Before(end) {
		delete(s.expires, hash)
		ok = false
	}
	if !ok {
		return struct{}{}, errUnauthorized
	}
	return struct{}{}, nil
}

// passwordMatches compares in constant time, whatever the lengths: both sides
// are hashed first.
func passwordMatches(given, want string) bool {
	a, b := sha256.Sum256([]byte(given)), sha256.Sum256([]byte(want))
	return subtle.ConstantTimeCompare(a[:], b[:]) == 1
}

// handleLogin exchanges the password for a token. Neither the password nor a
// wrong guess is logged.
func (a *adminAPI) handleLogin(w http.ResponseWriter, r *http.Request) {
	var request model.LoginRequest
	if err := readJSON(w, r, &request, adminBodyBytes); err != nil {
		writeError(w, r, err)
		return
	}
	password := a.server.config.AdminPassword
	if password == "" {
		writeError(w, r, errAdminDisabled)
		return
	}
	err := a.login.attempt(r, func() error {
		if !passwordMatches(request.Password, password) {
			return errWrongPassword
		}
		return nil
	})
	if err != nil {
		writeError(w, r, err)
		return
	}
	token, expiresAt := a.sessions.issue()
	writeJSON(w, http.StatusOK, model.LoginResponse{Token: token, ExpiresAt: model.ToUnixMs(expiresAt)})
}
