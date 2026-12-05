package game

import (
	"slices"
	"sync"
	"testing"

	"BoothBait/internal/model"
)

type fakeRoster struct{ records []model.PlayerRecord }

func (r *fakeRoster) Records() []model.PlayerRecord { return slices.Clone(r.records) }

type fakeClock struct{ running bool }

func (c *fakeClock) Game() model.Game {
	if c.running {
		return model.Game{Status: model.GameRunning}
	}
	return model.Game{Status: model.GamePaused}
}

type fakeFights struct {
	history []model.FightRecord
	rounds  []model.Round
}

func (f *fakeFights) History() []model.FightRecord { return slices.Clone(f.history) }
func (f *fakeFights) Open() ([]model.Round, []model.RoundQuestion) {
	return slices.Clone(f.rounds), nil
}

type boardFixture struct {
	roster *fakeRoster
	clock  *fakeClock
	fights *fakeFights
	board  *Leaderboard
}

func newBoard(names ...string) *boardFixture {
	f := &boardFixture{roster: &fakeRoster{}, clock: &fakeClock{running: true}, fights: &fakeFights{}}
	for _, name := range names {
		f.roster.records = append(f.roster.records, model.PlayerRecord{ID: model.PlayerID(name), Username: name})
	}
	f.board = NewLeaderboard(LeaderboardDeps{Roster: f.roster, Game: f.clock, Fights: f.fights}, nil)
	return f
}

func held(t *testing.T, list model.PrizeList, place int) map[model.PlayerID]model.Millis {
	t.Helper()
	for _, p := range list.Places {
		if p.Place == place {
			out := map[model.PlayerID]model.Millis{}
			for _, s := range p.Standings {
				out[s.PlayerID] = s.HeldMs
			}
			return out
		}
	}
	t.Fatalf("no prize place %d", place)
	return nil
}

func winners(list model.PrizeList) map[int][]model.PlayerID {
	out := map[int][]model.PlayerID{}
	for _, p := range list.Places {
		out[p.Place] = p.WinnerIDs
	}
	return out
}

var threePrizes = []model.Prize{{Place: 1, Name: "gold"}, {Place: 2, Name: "silver"}, {Place: 3, Name: "bronze"}}

func TestEntriesShareRanksAndCountFlags(t *testing.T) {
	f := newBoard("ana", "bob", "cy", "dee", "eve")
	scores := map[model.PlayerID]int{"ana": 100, "bob": 100, "cy": 50, "dee": -20}
	flags := []model.FlagRecord{{POIID: "a", HolderID: "ana"}, {POIID: "b", HolderID: "ana"}, {POIID: "c", HolderID: "cy"}}
	got := f.board.Entries(scores, flags, 0)

	want := []model.LeaderboardEntry{
		{Rank: 1, PlayerID: "ana", Username: "ana", Score: 100, FlagsHeld: 2},
		{Rank: 1, PlayerID: "bob", Username: "bob", Score: 100},
		{Rank: 3, PlayerID: "cy", Username: "cy", Score: 50, FlagsHeld: 1},
		{Rank: 4, PlayerID: "eve", Username: "eve", Score: 0},
		{Rank: 5, PlayerID: "dee", Username: "dee", Score: -20},
	}
	if !slices.Equal(got, want) {
		t.Fatalf("entries = %+v\nwant %+v", got, want)
	}
	if top := f.board.Entries(scores, flags, 3); len(top) != 3 || top[2].Rank != 3 {
		t.Fatalf("limit 3 = %+v", top)
	}
}

func TestHeldTimeAcrossPause(t *testing.T) {
	f := newBoard("ana", "bob")
	f.board.Observe(1000, map[model.PlayerID]int{"ana": 100})             // ana first, bob unranked
	f.board.Observe(4000, map[model.PlayerID]int{"ana": 100})             // +3000 for ana
	f.clock.running = false                                               // pause begins
	f.board.Observe(5000, map[model.PlayerID]int{"ana": 100})             // +1000 up to the pause
	f.board.Observe(9000, map[model.PlayerID]int{"ana": 100, "bob": 200}) // paused: nothing, bob jumps ahead
	f.clock.running = true
	f.board.Observe(10000, map[model.PlayerID]int{"ana": 100, "bob": 200}) // resume: nothing for the pause
	f.board.Observe(12000, map[model.PlayerID]int{"ana": 100, "bob": 200}) // bob first, ana second, +2000

	list := f.board.Prizes(threePrizes)
	if got := held(t, list, 1); got["ana"] != 4000 || got["bob"] != 2000 {
		t.Fatalf("place 1 = %v", got)
	}
	if got := held(t, list, 2); got["ana"] != 2000 || len(got) != 1 {
		t.Fatalf("place 2 = %v", got)
	}
}

func TestNothingCountsBeforeTheGameRuns(t *testing.T) {
	f := newBoard("ana")
	f.clock.running = false
	f.board.Observe(1000, map[model.PlayerID]int{"ana": 100})
	f.board.Observe(9000, map[model.PlayerID]int{"ana": 100})
	if got := held(t, f.board.Prizes(threePrizes), 1); len(got) != 0 {
		t.Fatalf("held time while not running: %v", got)
	}
}

func TestPlayersWithoutPointsHoldNoPlace(t *testing.T) {
	f := newBoard("ana", "bob")
	f.board.Observe(0, map[model.PlayerID]int{})
	f.board.Observe(5000, map[model.PlayerID]int{})
	if got := held(t, f.board.Prizes(threePrizes), 1); len(got) != 0 {
		t.Fatalf("players on zero hold place 1: %v", got)
	}
}

func TestSharedPlaceCreditsBoth(t *testing.T) {
	f := newBoard("ana", "bob", "cy")
	scores := map[model.PlayerID]int{"ana": 100, "bob": 100, "cy": 10}
	f.board.Observe(0, scores)
	f.board.Observe(1000, scores)
	list := f.board.Prizes(threePrizes)
	if got := held(t, list, 1); got["ana"] != 1000 || got["bob"] != 1000 {
		t.Fatalf("place 1 = %v", got)
	}
	if got := held(t, list, 3); got["cy"] != 1000 || len(held(t, list, 2)) != 0 {
		t.Fatalf("place 3 = %v, place 2 = %v", got, held(t, list, 2))
	}
	// Equal time, same observation: the lower username wins first place.
	if w := winners(list)[1]; !slices.Equal(w, []model.PlayerID{"ana"}) {
		t.Fatalf("first place winners = %v", w)
	}
	// ana won gold, so bronze is cy's and silver has nobody.
	if w := winners(list); len(w[2]) != 0 || !slices.Equal(w[3], []model.PlayerID{"cy"}) {
		t.Fatalf("winners = %v", w)
	}
}

func TestEarlierToReachWinsATie(t *testing.T) {
	f := newBoard("ana", "bob")
	f.board.Observe(0, map[model.PlayerID]int{"bob": 100})
	f.board.Observe(1000, map[model.PlayerID]int{"bob": 100, "ana": 200})
	// bob held 1 for 1000; ana is now first. Swap back for equal time.
	f.board.Observe(2000, map[model.PlayerID]int{"bob": 300, "ana": 200})
	// place 1: bob 1000 + 0 so far, ana 1000; bob reached first.
	list := f.board.Prizes(threePrizes[:1])
	if got := held(t, list, 1); got["bob"] != 1000 || got["ana"] != 1000 {
		t.Fatalf("place 1 = %v", got)
	}
	if w := winners(list)[1]; !slices.Equal(w, []model.PlayerID{"bob"}) {
		t.Fatalf("winner = %v, want bob who reached first despite the later username", w)
	}
}

func TestDoubleWinnerTakesTheHighestPlaceOnly(t *testing.T) {
	f := newBoard("ana", "bob")
	// ana is first for 3000. bob is second for 3000, and had no other time.
	scores := map[model.PlayerID]int{"ana": 100, "bob": 50}
	f.board.Observe(0, scores)
	f.board.Observe(3000, scores)
	// Then they swap for 1000: ana second +1000, bob first +1000.
	swapped := map[model.PlayerID]int{"ana": 10, "bob": 50}
	f.board.Observe(3000, swapped)
	f.board.Observe(4000, swapped)

	list := f.board.Prizes(threePrizes[:2])
	// place 1: ana 3000, bob 1000. place 2: bob 3000, ana 1000.
	if got := held(t, list, 2); got["bob"] != 3000 || got["ana"] != 1000 {
		t.Fatalf("place 2 = %v", got)
	}
	// ana is longest at 1, bob is longest at 2: no clash.
	if w := winners(list); !slices.Equal(w[1], []model.PlayerID{"ana"}) || !slices.Equal(w[2], []model.PlayerID{"bob"}) {
		t.Fatalf("winners = %v", w)
	}

	// Now ana also becomes longest at 2: 3000 more at place 2.
	f.board.Observe(4000, swapped)
	f.board.Observe(8000, swapped) // ana second +4000 -> 5000, bob first +4000 -> 5000
	list = f.board.Prizes(threePrizes[:2])
	// place 1: ana 3000, bob 5000. place 2: bob 3000, ana 5000. bob wins 1, ana 2.
	if w := winners(list); !slices.Equal(w[1], []model.PlayerID{"bob"}) || !slices.Equal(w[2], []model.PlayerID{"ana"}) {
		t.Fatalf("winners = %v", w)
	}

	// Make one player the longest in both: only gold for them, silver to the next.
	f2 := newBoard("ana", "bob", "cy")
	f2.board.Restore([]model.PlaceTime{
		{Place: 1, PlayerID: "ana", HeldMs: 9000},
		{Place: 1, PlayerID: "bob", HeldMs: 1000},
		{Place: 2, PlayerID: "ana", HeldMs: 8000},
		{Place: 2, PlayerID: "cy", HeldMs: 4000},
		{Place: 2, PlayerID: "bob", HeldMs: 2000},
	})
	list = f2.board.Prizes(threePrizes[:2])
	w := winners(list)
	if !slices.Equal(w[1], []model.PlayerID{"ana"}) || !slices.Equal(w[2], []model.PlayerID{"cy"}) {
		t.Fatalf("winners = %v", w)
	}
	// The standings still show ana as the longest at place 2.
	if first := list.Places[1].Standings[0]; first.PlayerID != "ana" || first.HeldMs != 8000 {
		t.Fatalf("silver standings = %+v", list.Places[1].Standings)
	}
}

func TestStandingsCarryEmailAndSkipRemovedPlayers(t *testing.T) {
	f := newBoard("ana", "bob")
	f.roster.records[0].Email = new("ana@example.com")
	scores := map[model.PlayerID]int{"ana": 100, "bob": 90}
	f.board.Observe(0, scores)
	f.board.Observe(1000, scores)

	list := f.board.Prizes(threePrizes[:2])
	if e := list.Places[0].Standings[0].Email; e == nil || *e != "ana@example.com" {
		t.Fatalf("email = %v", e)
	}
	if e := list.Places[1].Standings[0].Email; e != nil {
		t.Fatalf("email of a player without one = %v", *e)
	}

	f.roster.records = f.roster.records[1:] // ana is removed
	list = f.board.Prizes(threePrizes[:2])
	if len(list.Places[0].Standings) != 0 || len(list.Places[0].WinnerIDs) != 0 {
		t.Fatalf("a removed player still stands: %+v", list.Places[0])
	}
}

func TestPrizesWithoutHoldersHaveEmptyLists(t *testing.T) {
	f := newBoard("ana")
	list := f.board.Prizes([]model.Prize{{Place: 2, Name: "b"}, {Place: 1, Name: "a"}})
	if len(list.Places) != 2 || list.Places[0].Place != 1 || list.Places[1].Name != "b" {
		t.Fatalf("places = %+v", list.Places)
	}
	for _, p := range list.Places {
		if p.WinnerIDs == nil || p.Standings == nil || len(p.WinnerIDs) != 0 || len(p.Standings) != 0 {
			t.Fatalf("place %d = %+v, want empty non-nil lists", p.Place, p)
		}
	}
	if empty := f.board.Prizes(nil); empty.Places == nil {
		t.Fatal("no prizes should give an empty list, not null")
	}
}

func TestRecordsRestoreKeepTimesAndOrder(t *testing.T) {
	f := newBoard("ana", "bob")
	scores := map[model.PlayerID]int{"ana": 100, "bob": 100}
	f.board.Observe(0, scores)
	f.board.Observe(2000, scores)
	saved := f.board.Records()
	if len(saved) != 2 || saved[0].HeldMs != 2000 || saved[0].Place != 1 {
		t.Fatalf("records = %+v", saved)
	}

	g := newBoard("ana", "bob")
	g.board.Restore(saved)
	if !slices.Equal(g.board.Records(), saved) {
		t.Fatalf("restored records = %+v", g.board.Records())
	}
	// A restart is not time: the first Observe only records places.
	g.board.Observe(900000, scores)
	if got := held(t, g.board.Prizes(threePrizes), 1); got["ana"] != 2000 {
		t.Fatalf("time across the restart: %v", got)
	}
	g.board.Observe(901000, scores)
	if got := held(t, g.board.Prizes(threePrizes), 1); got["ana"] != 3000 || got["bob"] != 3000 {
		t.Fatalf("place 1 after restart = %v", got)
	}

	// Nonsense and repeated records are skipped.
	g.board.Restore([]model.PlaceTime{
		{Place: 0, PlayerID: "ana", HeldMs: 5},
		{Place: 1, PlayerID: "ana", HeldMs: -5},
		{Place: 1, PlayerID: "bob", HeldMs: 7},
		{Place: 1, PlayerID: "bob", HeldMs: 9},
	})
	if got := g.board.Records(); len(got) != 1 || got[0].HeldMs != 7 {
		t.Fatalf("records = %+v", got)
	}
}

func TestWipeForgetsEverything(t *testing.T) {
	f := newBoard("ana")
	scores := map[model.PlayerID]int{"ana": 100}
	f.board.Observe(0, scores)
	f.board.Observe(5000, scores)
	f.board.Wipe()
	if got := f.board.Records(); len(got) != 0 {
		t.Fatalf("records after wipe = %+v", got)
	}
	// The interval before the wipe is gone too: the next Observe starts afresh.
	f.board.Observe(9000, scores)
	if got := held(t, f.board.Prizes(threePrizes), 1); got["ana"] != 0 {
		t.Fatalf("held after wipe = %v", got)
	}
}

func TestStatsCountPlayersRoundsFightsAndCaptures(t *testing.T) {
	f := newBoard("ana", "bob", "cy")
	f.fights.rounds = []model.Round{
		{ID: "r1", Status: model.RoundRunning},
		{ID: "r2", Status: model.RoundForming},
		{ID: "r3", Status: model.RoundRunning},
	}
	f.fights.history = []model.FightRecord{
		{POIID: "clion", PlayerID: "ana", Captured: true},
		{POIID: "clion", PlayerID: "bob"},
		{POIID: "clion", PlayerID: "ana"},
		{POIID: "pycharm", PlayerID: "cy", Captured: true},
		{POIID: "gone", PlayerID: "cy", Captured: true},
	}
	got := f.board.Stats([]model.POIID{"clion", "pycharm", "empty"})
	want := model.Stats{Players: 3, ActiveRounds: 2, POIs: []model.POIStats{
		{POIID: "clion", Players: 2, Fights: 3, Captures: 1},
		{POIID: "pycharm", Players: 1, Fights: 1, Captures: 1},
		{POIID: "empty"},
	}}
	if got.Players != want.Players || got.ActiveRounds != want.ActiveRounds || !slices.Equal(got.POIs, want.POIs) {
		t.Fatalf("stats = %+v, want %+v", got, want)
	}
}

func TestLedgerScoresIsACopy(t *testing.T) {
	l := NewLedger([]model.PlayerRecord{{ID: "ana", Score: 40}}, nil, nil)
	scores := l.Scores()
	scores["ana"] = 0
	if l.Score("ana") != 40 {
		t.Fatal("Scores handed out the ledger's own map")
	}
}

func TestLeaderboardIsSafeForConcurrentUse(t *testing.T) {
	f := newBoard("ana", "bob")
	var wg sync.WaitGroup
	for i := range 8 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for j := range 50 {
				scores := map[model.PlayerID]int{"ana": 10 + i, "bob": j}
				f.board.Observe(model.UnixMs(i*1000+j), scores)
				f.board.Prizes(threePrizes)
				f.board.Entries(scores, nil, 0)
				f.board.Records()
				f.board.Stats(nil)
			}
		}()
	}
	wg.Wait()
}
