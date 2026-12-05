package player

import (
	"cmp"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"slices"
	"sync"
	"time"

	"BoothBait/internal/model"
)

var (
	errUsernameTaken = model.APIError{Code: model.ErrUsernameTaken, Message: "another player has that name"}
	errUnknownToken  = model.APIError{Code: model.ErrUnauthorized, Message: "the token is missing or not valid"}
	errUnknownPlayer = model.APIError{Code: model.ErrUnauthorized, Message: "there is no such player"}
)

type tokenHash [sha256.Size]byte

// Registry holds the registered players. It is safe for concurrent use, and calls
// nothing else while it holds its lock, so it may be asked under another lock.
//
// Points are not kept here but in game.Ledger, so the Score of a record is zero.
type Registry struct {
	now func() time.Time

	mu      sync.RWMutex
	players map[model.PlayerID]model.PlayerRecord
	// names indexes the players by their folded username, tokens by the hash of
	// their token.
	names  map[string]model.PlayerID
	tokens map[tokenHash]model.PlayerID
}

// NewRegistry returns a registry holding the saved players, or none for nil.
func NewRegistry(saved []model.PlayerRecord) *Registry {
	r := &Registry{now: time.Now}
	r.Wipe()
	for _, record := range saved {
		r.add(clone(record))
	}
	return r
}

// Create registers a player under a username, and returns their record and the
// token that authenticates them. Only a hash of the token is kept.
func (r *Registry) Create(username string) (model.PlayerRecord, string, error) {
	name, err := cleanUsername(username)
	if err != nil {
		return model.PlayerRecord{}, "", err
	}
	token := rand.Text()
	hash := sha256.Sum256([]byte(token))

	r.mu.Lock()
	defer r.mu.Unlock()
	if _, taken := r.names[fold(name)]; taken {
		return model.PlayerRecord{}, "", errUsernameTaken
	}
	record := model.PlayerRecord{
		ID:          model.PlayerID(rand.Text()),
		Username:    name,
		TokenHash:   hash[:],
		EmailStatus: model.EmailNone,
		CreatedAt:   model.ToUnixMs(r.now()),
	}
	r.add(record)
	return clone(record), token, nil
}

// Authenticate returns the player a token belongs to.
func (r *Registry) Authenticate(_ context.Context, token string) (model.PlayerID, error) {
	hash := tokenHash(sha256.Sum256([]byte(token)))
	r.mu.RLock()
	defer r.mu.RUnlock()
	player, ok := r.tokens[hash]
	if !ok {
		return "", errUnknownToken
	}
	return player, nil
}

// Username returns the name of a player.
func (r *Registry) Username(player model.PlayerID) (string, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	record, ok := r.players[player]
	return record.Username, ok
}

// SetEmail stores a player's email, replacing an earlier one. The player has to
// consent. The address is not verified.
func (r *Registry) SetEmail(player model.PlayerID, request model.EmailRequest) error {
	email, err := cleanEmail(request.Email)
	if err != nil {
		return err
	}
	if !request.Consent {
		return errConsentRequired
	}

	r.mu.Lock()
	defer r.mu.Unlock()
	record, ok := r.players[player]
	if !ok {
		return errUnknownPlayer
	}
	record.Email = &email
	record.EmailConsentAt = new(model.ToUnixMs(r.now()))
	record.EmailStatus = model.EmailUnverified
	r.players[player] = record
	return nil
}

// Records returns every player, the oldest first, for saving. Whoever saves them
// takes each Score from the ledger.
func (r *Registry) Records() []model.PlayerRecord {
	r.mu.RLock()
	defer r.mu.RUnlock()
	records := make([]model.PlayerRecord, 0, len(r.players))
	for _, record := range r.players {
		records = append(records, clone(record))
	}
	slices.SortFunc(records, func(a, b model.PlayerRecord) int {
		return cmp.Or(cmp.Compare(a.CreatedAt, b.CreatedAt), cmp.Compare(a.ID, b.ID))
	})
	return records
}

// Remove forgets a player, which frees their name and ends their token.
func (r *Registry) Remove(player model.PlayerID) {
	r.mu.Lock()
	defer r.mu.Unlock()
	record, ok := r.players[player]
	if !ok {
		return
	}
	delete(r.players, player)
	delete(r.names, fold(record.Username))
	delete(r.tokens, hashOf(record))
}

// Wipe forgets every player.
func (r *Registry) Wipe() {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.players = map[model.PlayerID]model.PlayerRecord{}
	r.names = map[string]model.PlayerID{}
	r.tokens = map[tokenHash]model.PlayerID{}
}

// ranked returns a player and their place among all players by the scores: one
// more than the number of players with more points, so equal scores share a place.
func (r *Registry) ranked(player model.PlayerID, scores map[model.PlayerID]int) (model.PlayerRecord, int, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	record, ok := r.players[player]
	if !ok {
		return model.PlayerRecord{}, 0, false
	}
	rank := 1
	for other := range r.players {
		if scores[other] > scores[player] {
			rank++
		}
	}
	return clone(record), rank, true
}

// add indexes a record. The caller holds the lock, or is the only one with r.
func (r *Registry) add(record model.PlayerRecord) {
	record.Score = 0
	r.players[record.ID] = record
	r.names[fold(record.Username)] = record.ID
	r.tokens[hashOf(record)] = record.ID
}

// hashOf is the key of a record's token. A record whose saved hash is missing or
// cut short gets a key that no token has, rather than a panic.
func hashOf(record model.PlayerRecord) (hash tokenHash) {
	copy(hash[:], record.TokenHash)
	return hash
}

// clone copies a record along with everything it points to.
func clone(record model.PlayerRecord) model.PlayerRecord {
	record.TokenHash = slices.Clone(record.TokenHash)
	if record.Email != nil {
		record.Email = new(*record.Email)
	}
	if record.EmailConsentAt != nil {
		record.EmailConsentAt = new(*record.EmailConsentAt)
	}
	return record
}
