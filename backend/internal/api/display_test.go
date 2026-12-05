package api

import (
	"encoding/json/jsontext"
	"encoding/json/v2"
	"fmt"
	"net/http"
	"slices"
	"strings"
	"testing"

	"github.com/coder/websocket"

	"BoothBait/internal/game"
	"BoothBait/internal/model"
	"BoothBait/internal/player"
	"BoothBait/internal/venue"
)

// The real services fit the interfaces of the display API, and the hub is the
// publisher that the feed wraps.
var (
	_ DisplayGame   = (*game.Clock)(nil)
	_ DisplayRounds = (*game.Rounds)(nil)
	_ DisplayVenue  = (*venue.Venue)(nil)
	_ DisplayBoard  = (*game.Leaderboard)(nil)
	_ DisplayFeed   = (*game.Feed)(nil)

	_ game.ClockPublisher = (*Hub)(nil)
	_ game.Names          = (*player.Registry)(nil)
	_ game.Venue          = (*venue.Venue)(nil)
	_ game.Roster         = (*player.Registry)(nil)
)

type fakeDisplayGame struct{ game model.Game }

func (f fakeDisplayGame) Game() model.Game { return f.game }

// fakeDisplayRounds shows rounds and POIs, and holds a ledger of scores and flags.
type fakeDisplayRounds struct {
	rounds    []model.Round
	questions []model.RoundQuestion
	pois      map[model.POIID]model.POI
	ledger    *game.Ledger
}

func (f *fakeDisplayRounds) Open() ([]model.Round, []model.RoundQuestion) {
	return slices.Clone(f.rounds), slices.Clone(f.questions)
}

func (f *fakeDisplayRounds) POI(id model.POIID) (model.POI, bool) {
	poi, ok := f.pois[id]
	return poi, ok
}

func (f *fakeDisplayRounds) WithLedger(do func(*game.Ledger)) { do(f.ledger) }

func (f *fakeDisplayRounds) History() []model.FightRecord { return nil }

type fakeDisplayVenue []model.POI

func (v fakeDisplayVenue) POIs() []model.POI { return slices.Clone(v) }

type fakeRoster []model.PlayerRecord

func (r fakeRoster) Records() []model.PlayerRecord { return slices.Clone(r) }

// displayFixture is a game with three players, whose emails must never leave.
type displayFixture struct {
	game   fakeDisplayGame
	rounds *fakeDisplayRounds
	venue  fakeDisplayVenue
	feed   *game.Feed
	deps   DisplayDeps
}

const secretEmail = "ana.secret@example.com"

func newDisplayFixture() *displayFixture {
	email := secretEmail
	roster := fakeRoster{
		{ID: "p1", Username: "Ana", Email: &email, TokenHash: []byte("hash-of-ana"), Score: 100},
		{ID: "p2", Username: "Bo", Score: 250},
		{ID: "p3", Username: "Cy", Score: 100},
	}
	ledger := game.NewLedger(roster, []model.FlagRecord{
		{POIID: "lib", HolderID: "p2", TimeMs: 9000, CapturedAt: 1000},
	}, nil)
	clion := &model.Boss{ID: "clion", Name: "CLion"}
	f := &displayFixture{
		game: fakeDisplayGame{model.Game{Status: model.GameRunning}},
		venue: fakeDisplayVenue{
			{ID: "booth", Name: "Our booth", Kind: model.POIBooth},
			{ID: "lib", Name: "Library", Kind: model.POISpot, Boss: clion, Capturable: true},
			{ID: "hall", Name: "Hall", Kind: model.POISpot, Boss: clion, Capturable: true},
		},
		rounds: &fakeDisplayRounds{ledger: ledger, pois: map[model.POIID]model.POI{
			"booth": {ID: "booth", Name: "Our booth", Kind: model.POIBooth, RoundStatus: model.POIIdle},
			"lib": {
				ID: "lib", Name: "Library", Kind: model.POISpot, Boss: clion, Capturable: true, CapturePoints: 100,
				RoundStatus: model.POIRunning,
				Holder:      &model.FlagHolder{PlayerID: "p2", Username: "Bo", TimeMs: 9000, CapturedAt: 1000},
			},
			"hall": {ID: "hall", Name: "Hall", Kind: model.POISpot, Boss: clion, Capturable: true, RoundStatus: model.POIIdle},
		}},
		feed: game.NewFeed(game.FeedDeps{}, nil),
	}
	board := game.NewLeaderboard(game.LeaderboardDeps{
		Roster: roster,
		Game:   f.game,
		Fights: f.rounds,
	}, nil)
	f.deps = DisplayDeps{Game: f.game, Rounds: f.rounds, Venue: f.venue, Board: board, Feed: f.feed}
	return f
}

func (f *displayFixture) server(t *testing.T) *Server {
	t.Helper()
	return New(testConfig(t), Deps{Display: f.deps})
}

func fighters(statuses ...model.FighterStatus) []model.Fighter {
	var fs []model.Fighter
	for i, status := range statuses {
		fs = append(fs, model.Fighter{PlayerID: model.PlayerID(fmt.Sprintf("f%d", i)), Username: fmt.Sprintf("F%d", i), Status: status})
	}
	return fs
}

func getDisplay(t *testing.T, server *Server, token string) model.DisplaySnapshot {
	t.Helper()
	return decode[model.DisplaySnapshot](t, send(server.Handler(), http.MethodGet, "/api/display", token, ""), http.StatusOK)
}

func TestDisplayEndpointIsPublic(t *testing.T) {
	f := newDisplayFixture()
	server := f.server(t)
	want := getDisplay(t, server, "")
	// A token is not needed, and a bad one is ignored, not refused.
	if got := getDisplay(t, server, "not-a-token"); got.Game != want.Game || len(got.POIs) != len(want.POIs) {
		t.Errorf("a request with a token got %+v, want %+v", got, want)
	}
}

func TestDisplayEndpointOnlyServesGet(t *testing.T) {
	server := newDisplayFixture().server(t)
	response := send(server.Handler(), http.MethodPost, "/api/display", "", "")
	if response.Code != http.StatusMethodNotAllowed {
		t.Errorf("POST status = %d, want 405", response.Code)
	}
}

func TestDisplaySnapshotContent(t *testing.T) {
	f := newDisplayFixture()
	f.game.game = model.Game{Status: model.GamePaused}
	f.deps.Game = f.game
	f.rounds.rounds = []model.Round{{ID: "r1", POIID: "lib", Status: model.RoundRunning, Fighters: fighters(model.FighterFighting)}}
	f.rounds.questions = []model.RoundQuestion{{RoundID: "r1", PlayerID: "f0", Question: model.Question{Seq: 3, Prompt: "Why?"}}}
	for _, text := range []string{"one", "two", "three"} {
		f.feed.Add(model.FeedEvent{Kind: model.FeedGameStarted, Message: text, At: 1})
	}
	snapshot := getDisplay(t, f.server(t), "")

	if snapshot.ServerTime == 0 {
		t.Error("serverTime is not set")
	}
	if snapshot.Game.Status != model.GamePaused {
		t.Errorf("game = %+v, want paused", snapshot.Game)
	}
	var ids []model.POIID
	for _, poi := range snapshot.POIs {
		ids = append(ids, poi.ID)
	}
	if want := []model.POIID{"booth", "lib", "hall"}; !slices.Equal(ids, want) {
		t.Errorf("POIs = %v, want %v, in the venue's order", ids, want)
	}
	if lib := snapshot.POIs[1]; lib.Holder == nil || lib.Holder.Username != "Bo" || lib.RoundStatus != model.POIRunning || lib.CapturePoints != 100 {
		t.Errorf("lib = %+v, want the rounds' view with its holder and round", lib)
	}
	if len(snapshot.Rounds) != 1 || snapshot.Rounds[0].ID != "r1" {
		t.Errorf("rounds = %+v, want r1", snapshot.Rounds)
	}
	if len(snapshot.Questions) != 1 || snapshot.Questions[0].Question.Prompt != "Why?" {
		t.Errorf("questions = %+v, want the open one", snapshot.Questions)
	}
	if snapshot.FeaturedRoundID == nil || *snapshot.FeaturedRoundID != "r1" {
		t.Errorf("featuredRoundId = %v, want r1", snapshot.FeaturedRoundID)
	}

	board := snapshot.Leaderboard
	if len(board) != 3 || board[0].Username != "Bo" || board[0].Rank != 1 || board[0].Score != 250 || board[0].FlagsHeld != 1 {
		t.Errorf("leaderboard = %+v, want Bo first with a flag", board)
	}
	if board[1].Rank != 2 || board[2].Rank != 2 {
		t.Errorf("ranks = %d, %d, want the tie at 2", board[1].Rank, board[2].Rank)
	}
	if snapshot.Stats.Players != 3 || len(snapshot.Stats.POIs) != 3 || snapshot.Stats.POIs[1].POIID != "lib" {
		t.Errorf("stats = %+v, want 3 players and a line for each POI in order", snapshot.Stats)
	}
	var texts []string
	for _, e := range snapshot.Feed {
		texts = append(texts, e.Message)
	}
	if want := []string{"three", "two", "one"}; !slices.Equal(texts, want) {
		t.Errorf("feed = %v, want %v, newest first", texts, want)
	}
}

func TestDisplaySnapshotLimits(t *testing.T) {
	f := newDisplayFixture()
	for i := range DisplayFeedLimit + 5 {
		f.feed.Add(model.FeedEvent{Kind: model.FeedGameStarted, Message: fmt.Sprint(i), At: 1})
	}
	roster := make(fakeRoster, DisplayLeaderboardSize+5)
	for i := range roster {
		roster[i] = model.PlayerRecord{ID: model.PlayerID(fmt.Sprint("p", i)), Username: fmt.Sprint("N", i), Score: 1000 - i}
	}
	f.deps.Board = game.NewLeaderboard(game.LeaderboardDeps{Roster: roster, Game: f.game, Fights: f.rounds}, nil)
	snapshot, err := newDisplayAPI(nil, f.deps).snapshot(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if len(snapshot.Feed) != DisplayFeedLimit || snapshot.Feed[0].Message != fmt.Sprint(DisplayFeedLimit+4) {
		t.Errorf("feed holds %d events, newest %q; want %d, newest last added", len(snapshot.Feed), snapshot.Feed[0].Message, DisplayFeedLimit)
	}
	if len(snapshot.Leaderboard) != DisplayLeaderboardSize {
		t.Errorf("leaderboard holds %d, want %d", len(snapshot.Leaderboard), DisplayLeaderboardSize)
	}
}

func TestDisplaySnapshotOfAnEmptyGameHasNoNulls(t *testing.T) {
	deps := DisplayDeps{
		Game:   fakeDisplayGame{},
		Rounds: &fakeDisplayRounds{ledger: game.NewLedger(nil, nil, nil)},
		Venue:  fakeDisplayVenue{},
		Board: game.NewLeaderboard(game.LeaderboardDeps{
			Roster: fakeRoster{}, Game: fakeDisplayGame{}, Fights: &fakeDisplayRounds{},
		}, nil),
	}
	snapshot, err := newDisplayAPI(nil, deps).snapshot(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	body, err := json.Marshal(snapshot)
	if err != nil {
		t.Fatal(err)
	}
	var fields map[string]jsontext.Value
	if err := json.Unmarshal(body, &fields); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"pois", "rounds", "questions", "leaderboard", "feed"} {
		if got := string(fields[name]); got != "[]" {
			t.Errorf("%s = %s, want []", name, got)
		}
	}
	if got := string(fields["featuredRoundId"]); got != "null" {
		t.Errorf("featuredRoundId = %s, want null", got)
	}
}

func TestDisplaySnapshotWithoutAPartIsNotAvailable(t *testing.T) {
	full := newDisplayFixture().deps
	tests := map[string]func(*DisplayDeps){
		"no game":   func(d *DisplayDeps) { d.Game = nil },
		"no rounds": func(d *DisplayDeps) { d.Rounds = nil },
		"no venue":  func(d *DisplayDeps) { d.Venue = nil },
		"no board":  func(d *DisplayDeps) { d.Board = nil },
	}
	for name, remove := range tests {
		t.Run(name, func(t *testing.T) {
			deps := full
			remove(&deps)
			server := New(testConfig(t), Deps{Display: deps})
			response := send(server.Handler(), http.MethodGet, "/api/display", "", "")
			wantError(t, response, model.ErrInternal)
			if _, err := newDisplayAPI(server, deps).snapshot(t.Context()); err != errUnavailable {
				t.Errorf("snapshot error = %v, want errUnavailable", err)
			}
		})
	}
	// No feed is an empty feed, not a failure.
	deps := full
	deps.Feed = nil
	if snapshot := getDisplay(t, New(testConfig(t), Deps{Display: deps}), ""); len(snapshot.Feed) != 0 {
		t.Errorf("feed = %+v, want none", snapshot.Feed)
	}
	// The default is not available, as for the other services.
	response := send(New(testConfig(t), Deps{}).Handler(), http.MethodGet, "/api/display", "", "")
	wantError(t, response, model.ErrInternal)
}

func TestDisplayFallsBackToTheVenueForAPOIWithoutAView(t *testing.T) {
	f := newDisplayFixture()
	delete(f.rounds.pois, "hall")
	snapshot := getDisplay(t, f.server(t), "")
	if len(snapshot.POIs) != 3 || snapshot.POIs[2].ID != "hall" {
		t.Errorf("POIs = %+v, want hall still listed", snapshot.POIs)
	}
}

func TestDisplayNeverShowsAnEmailOrAToken(t *testing.T) {
	f := newDisplayFixture()
	f.rounds.rounds = []model.Round{{ID: "r1", POIID: "lib", Status: model.RoundRunning, Fighters: fighters(model.FighterFighting)}}
	f.feed.Add(model.FeedEvent{Kind: model.FeedPlayerRegistered, Message: "Ana joined the game"})
	body := send(f.server(t).Handler(), http.MethodGet, "/api/display", "", "").Body.String()
	for _, secret := range []string{secretEmail, "example.com", "hash-of-ana", "tokenHash", "email", "Email"} {
		if strings.Contains(body, secret) {
			t.Errorf("the snapshot holds %q: %s", secret, body)
		}
	}
}

func TestFeaturedRound(t *testing.T) {
	round := func(id model.RoundID, status model.RoundStatus, startsAt model.UnixMs, fighterStatuses ...model.FighterStatus) model.Round {
		return model.Round{ID: id, Status: status, StartsAt: startsAt, CreatedAt: startsAt - 15000, Fighters: fighters(fighterStatuses...)}
	}
	fighting, waiting, died := model.FighterFighting, model.FighterWaiting, model.FighterDied
	tests := []struct {
		name   string
		rounds []model.Round
		want   model.RoundID // empty for none
	}{
		{"nothing running", nil, ""},
		{"an ended round is never shown", []model.Round{round("a", model.RoundEnded, 1, fighting)}, ""},
		{"one running round", []model.Round{round("a", model.RoundRunning, 1, fighting)}, "a"},
		{"the most fighters still in", []model.Round{
			round("a", model.RoundRunning, 1, fighting),
			round("b", model.RoundRunning, 2, fighting, fighting, died),
			round("c", model.RoundRunning, 3, fighting, fighting, waiting),
		}, "c"},
		{"fighters who are out do not count", []model.Round{
			round("a", model.RoundRunning, 1, fighting, fighting),
			round("b", model.RoundRunning, 2, fighting, died, died, died),
		}, "a"},
		{"a tie goes to the oldest", []model.Round{
			round("b", model.RoundRunning, 20, fighting, fighting),
			round("a", model.RoundRunning, 10, fighting, fighting),
		}, "a"},
		{"a full tie goes to the lowest id", []model.Round{
			round("b", model.RoundRunning, 10, fighting),
			round("a", model.RoundRunning, 10, fighting),
		}, "a"},
		{"running beats forming, whatever the numbers", []model.Round{
			round("forming", model.RoundForming, 1, waiting, waiting, waiting),
			round("running", model.RoundRunning, 2, fighting),
		}, "running"},
		{"forming when nothing runs, by the same rule", []model.Round{
			round("a", model.RoundForming, 1, waiting),
			round("b", model.RoundForming, 2, waiting, waiting),
		}, "b"},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			// The answer does not depend on the order the rounds come in.
			for _, rounds := range [][]model.Round{test.rounds, reversed(test.rounds)} {
				got := featuredRound(rounds)
				switch {
				case test.want == "" && got != nil:
					t.Errorf("featured = %q, want none", *got)
				case test.want != "" && (got == nil || *got != test.want):
					t.Errorf("featured = %v, want %q", got, test.want)
				}
			}
		})
	}
}

func reversed[T any](items []T) []T {
	out := slices.Clone(items)
	slices.Reverse(out)
	return out
}

// The live pushes.

func displayHello(t *testing.T, address string) *websocket.Conn {
	t.Helper()
	conn := dial(t, address)
	// The display's token is null, and is ignored if there is one.
	write(t, conn, websocket.MessageText, `{"type":"hello","role":"display","token":null}`)
	return conn
}

func TestDisplayWebSocketSnapshotIsTheSameAsTheEndpoint(t *testing.T) {
	f := newDisplayFixture()
	f.feed.Add(model.FeedEvent{Kind: model.FeedGameStarted, Message: "go", At: 1})
	deps := testDeps()
	deps.Display = f.deps
	_, address := serveWebSockets(t, deps)

	conn := displayHello(t, address)
	over := wantMessages(t, conn, model.MsgDisplaySnapshot)
	var snapshot model.DisplaySnapshot
	if err := json.Unmarshal(over.Data, &snapshot); err != nil {
		t.Fatal(err)
	}
	if len(snapshot.POIs) != 3 || len(snapshot.Leaderboard) != 3 || len(snapshot.Feed) != 1 {
		t.Errorf("snapshot = %+v, want the fixture's POIs, players and feed", snapshot)
	}
	if strings.Contains(string(over.Data), secretEmail) {
		t.Errorf("the snapshot holds an email: %s", over.Data)
	}
}

func TestDisplayWebSocketWithoutServicesCloses(t *testing.T) {
	_, address := serveWebSockets(t, Deps{})
	conn := displayHello(t, address)
	// Not unauthorized: a display has no token to drop.
	wantClose(t, conn, websocket.StatusInternalError)
}

// feedEnvironment is a server whose hub is wrapped by a feed, with a display, a
// tablet and a player connected.
type feedEnvironment struct {
	feed      *game.Feed
	publisher game.ClockPublisher
	hub       *Hub
	display   *websocket.Conn
	player    *websocket.Conn
	tablet    *websocket.Conn
}

func newFeedEnvironment(t *testing.T) feedEnvironment {
	t.Helper()
	f := newDisplayFixture()
	hub := NewHub()
	f.feed = game.NewFeed(game.FeedDeps{}, nil)
	f.deps.Feed = f.feed
	deps := testDeps()
	deps.Hub = hub
	deps.Display = f.deps
	_, address := serveWebSockets(t, deps)

	env := feedEnvironment{feed: f.feed, publisher: f.feed.Wrap(hub), hub: hub}
	env.display = displayHello(t, address)
	wantMessages(t, env.display, model.MsgDisplaySnapshot)
	env.player = subscribe(t, address, model.RolePlayer, "ana")
	env.tablet = subscribe(t, address, model.RoleTablet, "tablet")
	return env
}

func TestDisplayFeedEventsReachDisplaysOnly(t *testing.T) {
	env := newFeedEnvironment(t)
	event := env.feed.Add(model.FeedEvent{Kind: model.FeedGameStarted, Message: "hello"})
	env.hub.ToAll(model.Game{}) // an end marker for the others

	var got model.FeedEvent
	if err := json.Unmarshal(wantMessages(t, env.display, model.MsgFeedEvent).Data, &got); err != nil {
		t.Fatal(err)
	}
	if got != event {
		t.Errorf("display got %+v, want %+v", got, event)
	}
	wantMessages(t, env.player, model.MsgGameUpdated)
	wantMessages(t, env.tablet, model.MsgGameUpdated)
}

func TestDisplayGetsWhatTheGameAnnounces(t *testing.T) {
	env := newFeedEnvironment(t)
	clion := &model.Boss{ID: "clion", Name: "CLion"}
	captured := model.POI{
		ID: "lib", Name: "Library", Boss: clion,
		Holder: &model.FlagHolder{PlayerID: "p1", Username: "Ana"},
	}
	env.publisher.ToDisplays(model.Round{
		ID: "r1", POIID: "lib", Status: model.RoundRunning,
		Fighters: []model.Fighter{{PlayerID: "p1", Username: "Ana"}},
	})
	env.publisher.ToAll(captured)
	env.publisher.ToAll(model.Game{Status: model.GameRunning})
	env.publisher.Reset(model.ResetFlags)

	// The display hears the round, the capture, the feed event, the game, its
	// event, and the reset with the snapshot that follows it, in the order of the
	// game.
	wantMessages(t, env.display,
		model.MsgRoundUpdated, model.MsgFeedEvent,
		model.MsgFlagCaptured, model.MsgFeedEvent,
		model.MsgGameUpdated, model.MsgFeedEvent,
		model.MsgFeedEvent, model.MsgGameReset,
	)
	snapshot := wantMessages(t, env.display, model.MsgDisplaySnapshot)
	var shown model.DisplaySnapshot
	if err := json.Unmarshal(snapshot.Data, &shown); err != nil {
		t.Fatal(err)
	}
	var texts []string
	for _, e := range shown.Feed {
		texts = append(texts, e.Message)
	}
	want := []string{"All flags were reset", "The game has started", "Ana captured the CLion flag at Library"}
	if len(texts) != 4 || !slices.Equal(texts[:3], want) {
		t.Errorf("the snapshot after the reset has the feed %q, want it to start with %q and end with the round", texts, want)
	}

	// A player and a tablet get the capture and the game, and no feed.
	wantMessages(t, env.player, model.MsgFlagCaptured, model.MsgGameUpdated, model.MsgGameReset, model.MsgPlayerSnapshot)
	wantMessages(t, env.tablet, model.MsgFlagCaptured, model.MsgGameUpdated, model.MsgGameReset, model.MsgTabletSnapshot)
}

func TestDisplayRoundMessagesReachDisplaysOnly(t *testing.T) {
	env := newFeedEnvironment(t)
	env.hub.ToDisplays(model.Round{ID: "r1"})
	env.hub.ToDisplays(model.RoundQuestion{RoundID: "r1"})
	env.hub.ToDisplays(model.AnswerResult{RoundID: "r1"})
	env.hub.RefreshDisplays()
	env.hub.ToAll(model.Ping{})

	wantMessages(t, env.display, model.MsgRoundUpdated, model.MsgQuestion, model.MsgAnswerResult, model.MsgDisplaySnapshot, model.MsgPing)
	wantMessages(t, env.player, model.MsgPing)
	wantMessages(t, env.tablet, model.MsgPing)
}
