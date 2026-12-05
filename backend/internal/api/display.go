package api

import (
	"context"
	"net/http"
	"time"

	"BoothBait/internal/game"
	"BoothBait/internal/model"
)

// This file is task BE12, the display API: GET /api/display and the snapshot a
// display gets over the WebSocket after its hello. Both are public and build the
// same model.DisplaySnapshot, which never holds an email or a token.
//
// The live messages of a display need no code here. The game publishes them
// through the Hub (Hub.ToDisplays and Hub.RefreshDisplays): round.updated,
// question and answer.result by game.Rounds, game.updated and flag.captured to
// everyone, and feed.event by game.Feed, which wraps the Hub (see Feed.Wrap). A
// display that the hub finds behind is closed and comes back for a new snapshot.

const (
	// DisplayLeaderboardSize is how many players the display snapshot ranks. The
	// display shows ten; the rest are for ties and a taller screen.
	DisplayLeaderboardSize = 20
	// DisplayFeedLimit is how many events of the feed the display snapshot holds,
	// newest first. It is how many the display keeps.
	DisplayFeedLimit = 30
)

// The interfaces below are what the display API reads. The real type that fits is
// named for each; display_test.go checks that it does.

// DisplayGame is the state of the game. *game.Clock is one.
type DisplayGame interface {
	Game() model.Game
}

// DisplayRounds is what the fights say. *game.Rounds is one.
type DisplayRounds interface {
	// Open returns every round forming or running, oldest first, and the open
	// questions.
	Open() ([]model.Round, []model.RoundQuestion)
	// POI returns a POI with its holder and round.
	POI(id model.POIID) (model.POI, bool)
	// WithLedger runs do with the ledger of scores and flags.
	WithLedger(do func(*game.Ledger))
}

// DisplayVenue lists the POIs. *venue.Venue is one.
type DisplayVenue interface {
	POIs() []model.POI
}

// DisplayBoard ranks the players and counts what happened. *game.Leaderboard is
// one.
type DisplayBoard interface {
	Entries(scores map[model.PlayerID]int, flags []model.FlagRecord, limit int) []model.LeaderboardEntry
	Stats(pois []model.POIID) model.Stats
}

// DisplayFeed holds the latest events. *game.Feed is one.
type DisplayFeed interface {
	// Recent returns the latest n events, newest first.
	Recent(n int) []model.FeedEvent
}

// DisplayDeps are what the display API needs from the rest of the server. Game,
// Rounds, Venue and Board are required: while one is nil, the display answers
// that it is not available yet. A nil Feed shows an empty feed.
type DisplayDeps struct {
	// Game is the *game.Clock.
	Game DisplayGame
	// Rounds is the clock's rounds, clock.Rounds().
	Rounds DisplayRounds
	// Venue is the *venue.Venue that the rounds read the POIs from.
	Venue DisplayVenue
	// Board is the *game.Leaderboard.
	Board DisplayBoard
	// Feed is the *game.Feed that wraps the hub.
	Feed DisplayFeed
}

type displayAPI struct {
	server *Server
	deps   DisplayDeps
	now    func() time.Time
}

func newDisplayAPI(server *Server, deps DisplayDeps) *displayAPI {
	return &displayAPI{server: server, deps: deps, now: time.Now}
}

// register adds GET /api/display. The display is public, so it has no token.
func (d *displayAPI) register(mux *http.ServeMux) {
	mux.HandleFunc(model.RouteDisplay, d.handle)
}

func (d *displayAPI) handle(w http.ResponseWriter, r *http.Request) {
	snapshot, err := d.snapshot(r.Context())
	respond(w, r, http.StatusOK, snapshot, err)
}

// snapshot is what a display gets, over the WebSocket after its hello and from
// GET /api/display.
//
// The parts are read one after the other, so a message published in between may be
// in some and not in the others. That is harmless: the display applies the live
// messages to its snapshot, and the hub queues them from before the snapshot is
// built.
func (d *displayAPI) snapshot(context.Context) (model.DisplaySnapshot, error) {
	deps := d.deps
	if deps.Game == nil || deps.Rounds == nil || deps.Venue == nil || deps.Board == nil {
		return model.DisplaySnapshot{}, errUnavailable
	}

	snapshot := model.DisplaySnapshot{
		ServerTime: model.ToUnixMs(d.now()),
		Game:       deps.Game.Game(),
		Feed:       []model.FeedEvent{},
	}
	snapshot.Rounds, snapshot.Questions = deps.Rounds.Open()
	snapshot.FeaturedRoundID = featuredRound(snapshot.Rounds)

	venue := deps.Venue.POIs()
	ids := make([]model.POIID, len(venue))
	snapshot.POIs = make([]model.POI, len(venue))
	for i, poi := range venue {
		ids[i] = poi.ID
		snapshot.POIs[i] = poi
		if full, ok := deps.Rounds.POI(poi.ID); ok {
			snapshot.POIs[i] = full
		}
	}

	var scores map[model.PlayerID]int
	var flags []model.FlagRecord
	deps.Rounds.WithLedger(func(ledger *game.Ledger) {
		scores, flags = ledger.Scores(), ledger.Flags()
	})
	snapshot.Leaderboard = deps.Board.Entries(scores, flags, DisplayLeaderboardSize)
	snapshot.Stats = deps.Board.Stats(ids)

	if deps.Feed != nil {
		snapshot.Feed = deps.Feed.Recent(DisplayFeedLimit)
	}
	// Nothing may encode as null where the contract has an array.
	snapshot.Rounds = nonNil(snapshot.Rounds)
	snapshot.Questions = nonNil(snapshot.Questions)
	snapshot.Leaderboard = nonNil(snapshot.Leaderboard)
	snapshot.Feed = nonNil(snapshot.Feed)
	snapshot.Stats.POIs = nonNil(snapshot.Stats.POIs)
	return snapshot, nil
}

func nonNil[T any](items []T) []T {
	if items == nil {
		return []T{}
	}
	return items
}
