// The files round*.go run the fights: who joins which round, the questions, and
// how a fight ends. docs/features/boss-fight.md gives the rules, and docs/API.md
// what the players are told.

package game

import (
	"cmp"
	"maps"
	"slices"
	"sync"
	"time"

	"BoothBait/internal/model"
	"BoothBait/internal/quiz"
)

// The errors of answering and leaving, besides those of the quiz. Each is a
// model.APIError, so the API can send it as it is.
var (
	ErrRoundNotFound error = model.APIError{Code: model.ErrRoundNotFound, Message: "there is no such round"}
	ErrNotInRound    error = model.APIError{Code: model.ErrNotInRound, Message: "you are not in this round, or already out of it"}
)

var (
	errUnknownPOI    = model.APIError{Code: model.ErrInvalidCode, Message: "this code is not of this game"}
	errNoSuchPOI     = model.APIError{Code: model.ErrNotFound, Message: "there is no such spot"}
	errUnknownPlayer = model.APIError{Code: model.ErrUnauthorized, Message: "there is no such player"}
)

// Rounds calls the parts of the game below, and its Publisher, while it holds its
// lock. None of them may call back into Rounds from those methods, and nobody may
// call Rounds while holding a lock that one of them takes.

// Codes reads the codes of scanned QR links.
type Codes interface {
	// POI returns the POI a code is of, if the code is valid at the instant at. A
	// code that is not of this game, or no longer valid, is a model.APIError. This
	// one method is called without the lock.
	POI(code string, at time.Time) (model.POIID, error)
}

// Venue knows the points of interest as the admin set them up.
type Venue interface {
	// POI returns a POI with its id, name, kind, boss, map position and whether it
	// has a flag. Rounds fills in the rest.
	POI(id model.POIID) (model.POI, bool)
}

// Names knows the registered players.
type Names interface {
	Username(id model.PlayerID) (string, bool)
}

// Gate says whether the state of the game lets anyone start or join a fight.
type Gate interface {
	// Refusal reports whether nobody may at the instant at, with which of the
	// outcomes not_started, paused, ended and closing_soon to say so. retryAt is
	// when fights reopen, if that is known.
	Refusal(at time.Time) (outcome model.ScanOutcome, retryAt *model.UnixMs, refused bool)
}

// Settings holds the settings of the admin panel.
type Settings interface {
	// Config returns the current settings, which must be valid.
	Config() model.Config
}

// Publisher sends what happens in the rounds to the clients. The WebSocket hub of
// the API is one. No method may wait for a client.
type Publisher interface {
	ToPlayer(model.PlayerID, model.Payload)
	ToDisplays(model.Payload)
	ToAll(model.Payload)
	RefreshPlayer(model.PlayerID)
	RefreshTablet(model.POIID)
	RefreshDisplays()
}

// RoundDeps are the parts of the game the rounds work with. All are required.
type RoundDeps struct {
	Codes     Codes
	Venue     Venue
	Names     Names
	Gate      Gate
	Settings  Settings
	Questions *quiz.Library
	Publisher Publisher
}

// Rounds runs the fights of the game, from the first scan to the last fighter
// out. It is safe for concurrent use.
//
// Rounds are not saved: a restart forgets those that are forming or running, so
// nobody in them gains or loses points, and no cooldown starts.
//
// A timer applies what falls due: the end of a join window and the deadline of a
// question. Every method applies what is due before it does anything else, so a
// late timer changes no result. When two fighters kill their boss at the same
// time, the answer handled first wins.
type Rounds struct {
	deps RoundDeps

	mu     sync.Mutex
	ledger *Ledger
	// open holds the rounds forming or running, which byPOI and byPlayer index.
	open     map[model.RoundID]*liveRound
	byPOI    map[model.POIID]*liveRound
	byPlayer map[model.PlayerID]*liveRound
	// over remembers the rounds that have ended.
	over    map[model.RoundID]bool
	last    map[model.PlayerID]model.FightResult
	history []model.FightRecord
	timer   *time.Timer
	closed  bool
}

// NewRounds returns the rounds of a game with none open. From now on the ledger
// belongs to Rounds: reach it through WithLedger. history is the saved record of
// finished fights, or nil.
func NewRounds(deps RoundDeps, ledger *Ledger, history []model.FightRecord) *Rounds {
	return &Rounds{
		deps:     deps,
		ledger:   ledger,
		open:     map[model.RoundID]*liveRound{},
		byPOI:    map[model.POIID]*liveRound{},
		byPlayer: map[model.PlayerID]*liveRound{},
		over:     map[model.RoundID]bool{},
		last:     map[model.PlayerID]model.FightResult{},
		history:  slices.Clone(history),
	}
}

// Close stops the timer, when the server shuts down.
func (r *Rounds) Close() {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.closed = true
	if r.timer != nil {
		r.timer.Stop()
	}
}

// WithLedger runs do with the ledger, for what is not part of a fight, such as
// passive points. No fight changes the ledger meanwhile. do must not call Rounds,
// and must not keep the ledger.
func (r *Rounds) WithLedger(do func(*Ledger)) {
	_, done := r.enter()
	defer done()
	do(r.ledger)
}

// Player returns what a player's snapshot says about fights: the round they are
// in, the question they have open, and how their latest fight ended. Each is nil
// if there is none.
func (r *Rounds) Player(id model.PlayerID) (round *model.Round, question *model.Question, last *model.FightResult) {
	_, done := r.enter()
	defer done()
	if live, ok := r.byPlayer[id]; ok {
		round = new(live.view())
		if f := live.fighter(id); f.cursor != nil {
			question = new(f.cursor.Question())
		}
	}
	if result, ok := r.last[id]; ok {
		last = &result
	}
	return round, question, last
}

// RoundAt returns the round forming or running at a POI, or nil.
func (r *Rounds) RoundAt(poi model.POIID) *model.Round {
	_, done := r.enter()
	defer done()
	if live, ok := r.byPOI[poi]; ok {
		return new(live.view())
	}
	return nil
}

// Open returns every round forming or running, oldest first, and the questions
// their fighters have open.
func (r *Rounds) Open() (rounds []model.Round, questions []model.RoundQuestion) {
	_, done := r.enter()
	defer done()
	for _, live := range r.oldestFirst() {
		rounds = append(rounds, live.view())
		for _, f := range live.fighters {
			if f.in() && f.cursor != nil {
				questions = append(questions, live.question(f))
			}
		}
	}
	return rounds, questions
}

// POI returns a POI as every client sees it, with its flag and what is happening
// there.
func (r *Rounds) POI(id model.POIID) (model.POI, bool) {
	now, done := r.enter()
	defer done()
	poi, ok := r.deps.Venue.POI(id)
	if !ok {
		return model.POI{}, false
	}
	return r.poiView(poi, now), true
}

// History returns a record of every finished fight, oldest first. A player who
// left, or whose round was cancelled, during the join window has not fought.
func (r *Rounds) History() []model.FightRecord {
	_, done := r.enter()
	defer done()
	return slices.Clone(r.history)
}

// enter takes the lock and applies everything that is due. The returned function
// sets the timer for what is due next and releases the lock.
func (r *Rounds) enter() (now time.Time, done func()) {
	r.mu.Lock()
	now = time.Now()
	r.advance(now)
	return now, func() {
		r.schedule()
		r.mu.Unlock()
	}
}

func (r *Rounds) oldestFirst() []*liveRound {
	return slices.SortedFunc(maps.Values(r.open), func(a, b *liveRound) int {
		return cmp.Or(a.createdAt.Compare(b.createdAt), cmp.Compare(a.id, b.id))
	})
}
