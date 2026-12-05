package qr

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"maps"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode"

	"BoothBait/internal/model"
)

var (
	errInvalidPairingCode = model.APIError{Code: model.ErrInvalidPairingCode, Message: "this pairing code is unknown, used or expired"}
	errNotPaired          = model.APIError{Code: model.ErrUnauthorized, Message: "this tablet is not paired"}
	errUnknownPOI         = model.APIError{Code: model.ErrNotFound, Message: "there is no such POI"}
)

const (
	// pairingAlphabet leaves out what looks alike: I and 1, O and 0. Its length
	// divides 256, so a random byte picks each character equally often.
	pairingAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	pairingLength   = 6
	// pairingLifetime is how long a pairing code can be used.
	pairingLifetime = 10 * time.Minute
)

// Board gives the POIs as clients see them, as game.Rounds does.
type Board interface {
	// POI returns a POI with its boss, flag holder and round status.
	POI(id model.POIID) (model.POI, bool)
	// RoundAt returns the round forming or running at a POI, or nil.
	RoundAt(poi model.POIID) *model.Round
}

type tokenHash = [sha256.Size]byte

// pairing is a pairing code that has not been used.
type pairing struct {
	poi       model.POIID
	expiresAt time.Time
}

// Tablets pairs the POI tablets and knows them by their tokens, of which it keeps
// only hashes. It is safe for concurrent use, and calls nothing else while it
// holds its lock.
type Tablets struct {
	venue Venue
	board Board
	now   func() time.Time

	mu sync.Mutex
	// pending holds the unused pairing codes, by code.
	pending map[string]pairing
	// tokens and hashes pair a POI with the hash of its tablet's token, both ways.
	tokens map[tokenHash]model.POIID
	hashes map[model.POIID]tokenHash
}

// NewTablets returns the tablets paired in the saved POIs, which may be nil.
func NewTablets(saved []model.POIRecord, venue Venue, board Board) *Tablets {
	t := &Tablets{
		venue:   venue,
		board:   board,
		now:     time.Now,
		pending: map[string]pairing{},
		tokens:  map[tokenHash]model.POIID{},
		hashes:  map[model.POIID]tokenHash{},
	}
	for _, record := range saved {
		if len(record.TabletTokenHash) == sha256.Size {
			t.bind(record.ID, tokenHash(record.TabletTokenHash))
		}
	}
	return t
}

// NewPairingCode returns a code that pairs one tablet with a POI, once. It
// replaces an unused code of the POI.
func (t *Tablets) NewPairingCode(poi model.POIID) (model.PairingCodeResponse, error) {
	if _, ok := t.venue.POI(poi); !ok {
		return model.PairingCodeResponse{}, errUnknownPOI
	}
	now := t.now()
	expiresAt := now.Add(pairingLifetime)

	t.mu.Lock()
	defer t.mu.Unlock()
	maps.DeleteFunc(t.pending, func(_ string, p pairing) bool {
		return p.poi == poi || !now.Before(p.expiresAt)
	})
	code := randomPairingCode()
	for _, taken := t.pending[code]; taken; _, taken = t.pending[code] {
		code = randomPairingCode()
	}
	t.pending[code] = pairing{poi: poi, expiresAt: expiresAt}
	return model.PairingCodeResponse{PairingCode: code, ExpiresAt: model.ToUnixMs(expiresAt)}, nil
}

// Pair redeems a pairing code. The tablet gets a token for the POI, which ends
// the token of the POI's previous tablet.
func (t *Tablets) Pair(_ context.Context, pairingCode string) (model.PairResponse, error) {
	id, ok := t.redeem(typed(pairingCode))
	if !ok {
		return model.PairResponse{}, errInvalidPairingCode
	}
	poi, ok := t.board.POI(id)
	if !ok {
		return model.PairResponse{}, errInvalidPairingCode
	}
	token := rand.Text()

	t.mu.Lock()
	defer t.mu.Unlock()
	t.bind(id, sha256.Sum256([]byte(token)))
	return model.PairResponse{Token: token, POI: poi}, nil
}

// Authenticate returns the POI a tablet token belongs to.
func (t *Tablets) Authenticate(_ context.Context, token string) (model.POIID, error) {
	t.mu.Lock()
	poi, ok := t.tokens[sha256.Sum256([]byte(token))]
	t.mu.Unlock()
	if ok {
		_, ok = t.venue.POI(poi)
	}
	if !ok {
		return "", errNotPaired
	}
	return poi, nil
}

// Paired reports whether a POI has a tablet.
func (t *Tablets) Paired(poi model.POIID) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	_, ok := t.hashes[poi]
	return ok
}

// Unpair ends the token and any pairing code of a POI, for example when the POI
// is deleted. The caller disconnects the tablet through the hub.
func (t *Tablets) Unpair(poi model.POIID) {
	t.mu.Lock()
	defer t.mu.Unlock()
	maps.DeleteFunc(t.pending, func(_ string, p pairing) bool { return p.poi == poi })
	if hash, ok := t.hashes[poi]; ok {
		delete(t.tokens, hash)
		delete(t.hashes, poi)
	}
}

// TokenHash returns what to save as the POI's TabletTokenHash, or nil.
func (t *Tablets) TokenHash(poi model.POIID) []byte {
	t.mu.Lock()
	defer t.mu.Unlock()
	hash, ok := t.hashes[poi]
	if !ok {
		return nil
	}
	return slices.Clone(hash[:])
}

// redeem uses up a pairing code and returns its POI.
func (t *Tablets) redeem(code string) (model.POIID, bool) {
	now := t.now()
	t.mu.Lock()
	defer t.mu.Unlock()
	pending, ok := t.pending[code]
	delete(t.pending, code)
	return pending.poi, ok && now.Before(pending.expiresAt)
}

// bind gives a POI the token with a hash. The caller holds the lock, or is the
// only one with t.
func (t *Tablets) bind(poi model.POIID, hash tokenHash) {
	if previous, ok := t.hashes[poi]; ok {
		delete(t.tokens, previous)
	}
	t.hashes[poi] = hash
	t.tokens[hash] = poi
}

func randomPairingCode() string {
	code := make([]byte, pairingLength)
	rand.Read(code) // never fails
	for i, b := range code {
		code[i] = pairingAlphabet[int(b)%len(pairingAlphabet)]
	}
	return string(code)
}

// typed reads a pairing code as someone types it: in either case, perhaps with
// spaces or dashes.
func typed(code string) string {
	return strings.ToUpper(strings.Map(func(r rune) rune {
		if r == '-' || unicode.IsSpace(r) {
			return -1
		}
		return r
	}, code))
}
