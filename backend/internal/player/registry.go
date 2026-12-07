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
	errUsernameTaken  = model.APIError{Code: model.ErrUsernameTaken, Message: "another player has that name"}
	errUnknownToken   = model.APIError{Code: model.ErrUnauthorized, Message: "the token is missing or not valid"}
	errUnknownPlayer  = model.APIError{Code: model.ErrUnauthorized, Message: "there is no such player"}
	errGoogleTaken    = model.APIError{Code: model.ErrGoogleTaken, Message: "this Google account already saves another player: sign in with it instead"}
	errAlreadySaved   = model.APIError{Code: model.ErrAlreadySaved, Message: "this player is already saved with another Google account"}
	errAccountMissing = model.APIError{Code: model.ErrAccountNotFound, Message: "no player is saved with this Google account"}
)

// maxExtraTokens is how many devices a saved player can sign in on besides the
// first. The oldest sign-in ends when another one would pass it.
const maxExtraTokens = 10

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
	// each of their tokens, and google by the Google account they saved with.
	names  map[string]model.PlayerID
	tokens map[tokenHash]model.PlayerID
	google map[string]model.PlayerID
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

// LinkGoogle saves a player's account with a Google account, so that they can sign
// in with it on another device. Linking the same account again changes nothing.
func (r *Registry) LinkGoogle(player model.PlayerID, sub string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	record, ok := r.players[player]
	if !ok {
		return errUnknownPlayer
	}
	if owner, taken := r.google[sub]; taken {
		if owner == player {
			return nil
		}
		return errGoogleTaken
	}
	if record.GoogleSub != "" {
		return errAlreadySaved
	}
	record.GoogleSub = sub
	r.players[player] = record
	r.google[sub] = player
	return nil
}

// SignInGoogle signs in the player saved with a Google account, on a new device:
// it returns them with a new token, and the tokens of their other devices go on
// working.
func (r *Registry) SignInGoogle(sub string) (model.PlayerRecord, string, error) {
	token := rand.Text()
	hash := sha256.Sum256([]byte(token))

	r.mu.Lock()
	defer r.mu.Unlock()
	player, ok := r.google[sub]
	if !ok {
		return model.PlayerRecord{}, "", errAccountMissing
	}
	record := r.players[player]
	record.ExtraTokenHashes = append(record.ExtraTokenHashes, hash[:])
	if over := len(record.ExtraTokenHashes) - maxExtraTokens; over > 0 {
		for _, old := range record.ExtraTokenHashes[:over] {
			delete(r.tokens, keyOf(old))
		}
		record.ExtraTokenHashes = slices.Clone(record.ExtraTokenHashes[over:])
	}
	r.players[player] = record
	r.tokens[tokenHash(hash)] = player
	return clone(record), token, nil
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
	for _, extra := range record.ExtraTokenHashes {
		delete(r.tokens, keyOf(extra))
	}
	if record.GoogleSub != "" {
		delete(r.google, record.GoogleSub)
	}
}

// Wipe forgets every player.
func (r *Registry) Wipe() {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.players = map[model.PlayerID]model.PlayerRecord{}
	r.names = map[string]model.PlayerID{}
	r.tokens = map[tokenHash]model.PlayerID{}
	r.google = map[string]model.PlayerID{}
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
	for _, extra := range record.ExtraTokenHashes {
		r.tokens[keyOf(extra)] = record.ID
	}
	if record.GoogleSub != "" {
		r.google[record.GoogleSub] = record.ID
	}
}

// hashOf is the key of a record's first token.
func hashOf(record model.PlayerRecord) tokenHash {
	return keyOf(record.TokenHash)
}

// keyOf is the key of a saved token hash. One that is missing or cut short gets a
// key that no token has, rather than a panic.
func keyOf(saved []byte) (hash tokenHash) {
	copy(hash[:], saved)
	return hash
}

// clone copies a record along with everything it points to.
func clone(record model.PlayerRecord) model.PlayerRecord {
	record.TokenHash = slices.Clone(record.TokenHash)
	if record.ExtraTokenHashes != nil {
		extra := make([][]byte, len(record.ExtraTokenHashes))
		for i, hash := range record.ExtraTokenHashes {
			extra[i] = slices.Clone(hash)
		}
		record.ExtraTokenHashes = extra
	}
	if record.Email != nil {
		record.Email = new(*record.Email)
	}
	if record.EmailConsentAt != nil {
		record.EmailConsentAt = new(*record.EmailConsentAt)
	}
	return record
}
