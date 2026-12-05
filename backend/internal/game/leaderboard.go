// The files leaderboard*.go rank the players, track how long each held each place
// and pick the prize winners. docs/features/flags-and-scoring.md ("End of the game
// and prizes") gives the rules.

package game

import (
	"cmp"
	"maps"
	"slices"
	"strings"
	"sync"

	"BoothBait/internal/model"
)

// Roster lists the registered players. *player.Registry is one.
type Roster interface {
	Records() []model.PlayerRecord
}

// GameState tells the state of the game. *Clock is one. The game counts as running
// while its status is model.GameRunning: not before the start, not paused (a time
// of peace is a pause) and not after the end.
type GameState interface {
	Game() model.Game
}

// Fights tells what the fights have been. *Rounds is one.
type Fights interface {
	History() []model.FightRecord
	Open() ([]model.Round, []model.RoundQuestion)
}

// LeaderboardDeps are the parts a Leaderboard reads. All are required.
type LeaderboardDeps struct {
	Roster Roster
	Game   GameState
	Fights Fights
}

// Leaderboard ranks the players and keeps how long each held each place. It is
// safe for concurrent use. It calls its Roster, Game and Fights without holding
// its own lock, so they may call back into it. Do not call it from a Clock
// publisher, which the Clock forbids to call back into it.
//
// Time is counted by Observe alone. Call it with the current scores each time
// they change, on a timer (a few seconds), and each time the game starts, pauses,
// resumes or ends, with the clock already in its new state. The time between two
// calls goes to the places the first call saw, and counts only if the game was
// running at that first call. So the time up to the start of a pause counts in
// full only if Observe is called when the pause starts; with a timer alone, the
// error is at most the timer's period at each end of a pause.
type Leaderboard struct {
	deps LeaderboardDeps

	mu sync.Mutex
	// held is the time spent at each place, by place and player.
	held map[int]map[model.PlayerID]*placeHeld
	// epoch counts the observations, and orders who reached a place first.
	epoch int
	// places is the place of each player who holds one, at the last observation.
	places  map[model.PlayerID]int
	at      model.UnixMs
	running bool
	seen    bool
}

type placeHeld struct {
	ms model.Millis
	// reached orders who got to the place first: a lower value is earlier.
	reached int
}

// NewLeaderboard returns a leaderboard holding the saved place times, or none for
// a new game. A restart does not count as time spent at a place.
func NewLeaderboard(deps LeaderboardDeps, saved []model.PlaceTime) *Leaderboard {
	b := &Leaderboard{deps: deps}
	b.reset()
	b.restore(saved)
	return b
}

func (b *Leaderboard) reset() {
	b.held = map[int]map[model.PlayerID]*placeHeld{}
	b.places = map[model.PlayerID]int{}
	b.epoch, b.at, b.running, b.seen = 0, 0, false, false
}

// Scores returns every player's score, as of the latest PayPassive. A player
// without an entry has no points.
func (l *Ledger) Scores() map[model.PlayerID]int {
	return maps.Clone(l.scores)
}

// ranked is a registered player with a score and a place.
type ranked struct {
	record model.PlayerRecord
	score  int
	rank   int
}

// rankAll orders the registered players by score, highest first, then by name. A
// player the scores do not mention has no points. Equal scores share a rank, which
// is one more than the number of players with more points, as in a profile.
func rankAll(roster []model.PlayerRecord, scores map[model.PlayerID]int) []ranked {
	all := make([]ranked, len(roster))
	for i, record := range roster {
		all[i] = ranked{record: record, score: scores[record.ID]}
	}
	slices.SortFunc(all, func(a, b ranked) int {
		return cmp.Or(
			cmp.Compare(b.score, a.score),
			strings.Compare(strings.ToLower(a.record.Username), strings.ToLower(b.record.Username)),
			strings.Compare(a.record.Username, b.record.Username),
			cmp.Compare(a.record.ID, b.record.ID),
		)
	})
	for i := range all {
		if i > 0 && all[i].score == all[i-1].score {
			all[i].rank = all[i-1].rank
		} else {
			all[i].rank = i + 1
		}
	}
	return all
}

// Entries returns the leaderboard: every registered player, best first, with the
// flags they hold in flags. A limit above zero keeps only that many players; ranks
// do not change by it.
func (b *Leaderboard) Entries(scores map[model.PlayerID]int, flags []model.FlagRecord, limit int) []model.LeaderboardEntry {
	all := rankAll(b.deps.Roster.Records(), scores)
	if limit > 0 && len(all) > limit {
		all = all[:limit]
	}
	held := map[model.PlayerID]int{}
	for _, flag := range flags {
		held[flag.HolderID]++
	}
	entries := make([]model.LeaderboardEntry, len(all))
	for i, p := range all {
		entries[i] = model.LeaderboardEntry{
			Rank:      p.rank,
			PlayerID:  p.record.ID,
			Username:  p.record.Username,
			Score:     p.score,
			FlagsHeld: held[p.record.ID],
		}
	}
	return entries
}

// Observe tells the leaderboard what the scores are at now. See Leaderboard for
// when to call it.
//
// Only a player whose score is not zero holds a place: one who has not won or lost
// a point has not entered the race, or everybody would share first place until the
// first capture.
func (b *Leaderboard) Observe(now model.UnixMs, scores map[model.PlayerID]int) {
	roster := b.deps.Roster.Records()
	running := b.deps.Game.Game().Status == model.GameRunning

	b.mu.Lock()
	defer b.mu.Unlock()

	if b.seen && b.running && now > b.at {
		for id, place := range b.places {
			b.entry(place, id).ms += model.Millis(now - b.at)
		}
	}
	b.epoch++
	b.places = map[model.PlayerID]int{}
	for _, p := range rankAll(roster, scores) {
		if p.score == 0 {
			continue
		}
		b.places[p.record.ID] = p.rank
		if running {
			b.entry(p.rank, p.record.ID)
		}
	}
	b.at, b.running, b.seen = now, running, true
}

// entry returns the time of a player at a place, which it starts at zero if the
// player has not held the place before. The caller holds the lock.
func (b *Leaderboard) entry(place int, id model.PlayerID) *placeHeld {
	players := b.held[place]
	if players == nil {
		players = map[model.PlayerID]*placeHeld{}
		b.held[place] = players
	}
	e := players[id]
	if e == nil {
		e = &placeHeld{reached: b.epoch}
		players[id] = e
	}
	return e
}

// Wipe forgets every place time, as wiping the game does.
func (b *Leaderboard) Wipe() {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.reset()
}

// Records returns the place times to save, ordered by place, then by who reached
// it first, so that Restore keeps that order.
func (b *Leaderboard) Records() []model.PlaceTime {
	b.mu.Lock()
	defer b.mu.Unlock()
	var records []model.PlaceTime
	for _, place := range slices.Sorted(maps.Keys(b.held)) {
		players := b.held[place]
		ids := slices.SortedFunc(maps.Keys(players), func(a, c model.PlayerID) int {
			return cmp.Or(cmp.Compare(players[a].reached, players[c].reached), cmp.Compare(a, c))
		})
		for _, id := range ids {
			records = append(records, model.PlaceTime{Place: place, PlayerID: id, HeldMs: players[id].ms})
		}
	}
	return records
}

// Restore replaces the place times with saved ones, in the order Records gave
// them. Records that make no sense, or repeat a player at a place, are skipped.
// Time does not run across the gap: the next Observe only records the places.
func (b *Leaderboard) Restore(saved []model.PlaceTime) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.reset()
	b.restore(saved)
}

func (b *Leaderboard) restore(saved []model.PlaceTime) {
	for _, record := range saved {
		if record.Place < 1 || record.HeldMs < 0 {
			continue
		}
		players := b.held[record.Place]
		if players == nil {
			players = map[model.PlayerID]*placeHeld{}
			b.held[record.Place] = players
		}
		if _, repeated := players[record.PlayerID]; repeated {
			continue
		}
		b.epoch++
		players[record.PlayerID] = &placeHeld{ms: record.HeldMs, reached: b.epoch}
	}
}

// Prizes returns the race for each prize, by place, best first.
//
// The standings of a place are the players who held it, the longest first. On
// equal time the player who reached the place first comes first, then the lower
// username. The winner is the first of the standings, except that a player wins
// one prize only: the one of the highest place they are the longest in, and the
// next in the standings of the other places gets those. A place nobody held, or
// whose holders all won something higher, has no winner. Time counts as of the
// last Observe.
func (b *Leaderboard) Prizes(prizes []model.Prize) model.PrizeList {
	people := map[model.PlayerID]model.PlayerRecord{}
	for _, record := range b.deps.Roster.Records() {
		people[record.ID] = record
	}
	b.mu.Lock()
	defer b.mu.Unlock()

	ordered := slices.SortedFunc(slices.Values(prizes), func(a, c model.Prize) int {
		return cmp.Compare(a.Place, c.Place)
	})
	won := map[model.PlayerID]bool{}
	list := model.PrizeList{Places: make([]model.PrizePlace, 0, len(ordered))}
	for _, prize := range ordered {
		standings := b.standings(prize.Place, people)
		place := model.PrizePlace{Place: prize.Place, Name: prize.Name, WinnerIDs: []model.PlayerID{}, Standings: standings}
		for _, s := range standings {
			if !won[s.PlayerID] {
				won[s.PlayerID] = true
				place.WinnerIDs = append(place.WinnerIDs, s.PlayerID)
				break
			}
		}
		list.Places = append(list.Places, place)
	}
	return list
}

// standings lists who held a place, among the players still registered. The
// caller holds the lock.
func (b *Leaderboard) standings(place int, people map[model.PlayerID]model.PlayerRecord) []model.Standing {
	players := b.held[place]
	ids := make([]model.PlayerID, 0, len(players))
	for id := range players {
		if _, registered := people[id]; registered {
			ids = append(ids, id)
		}
	}
	slices.SortFunc(ids, func(a, c model.PlayerID) int {
		return cmp.Or(
			cmp.Compare(players[c].ms, players[a].ms),
			cmp.Compare(players[a].reached, players[c].reached),
			strings.Compare(people[a].Username, people[c].Username),
			cmp.Compare(a, c),
		)
	})
	standings := make([]model.Standing, len(ids))
	for i, id := range ids {
		record := people[id]
		standings[i] = model.Standing{PlayerID: id, Username: record.Username, HeldMs: players[id].ms}
		if record.Email != nil {
			standings[i].Email = new(*record.Email)
		}
	}
	return standings
}

// Stats counts the players, the rounds fighting and, for each of pois, the
// fights, the captures and the players who have fought there. A POI is listed
// even if nothing happened there. The fights are those of the history, so one
// that is still running does not count yet.
func (b *Leaderboard) Stats(pois []model.POIID) model.Stats {
	stats := model.Stats{
		Players: len(b.deps.Roster.Records()),
		POIs:    make([]model.POIStats, len(pois)),
	}
	rounds, _ := b.deps.Fights.Open()
	for _, round := range rounds {
		if round.Status == model.RoundRunning {
			stats.ActiveRounds++
		}
	}
	index := map[model.POIID]int{}
	fighters := make([]map[model.PlayerID]bool, len(pois))
	for i, id := range pois {
		stats.POIs[i].POIID = id
		index[id] = i
		fighters[i] = map[model.PlayerID]bool{}
	}
	for _, fight := range b.deps.Fights.History() {
		i, listed := index[fight.POIID]
		if !listed {
			continue
		}
		stats.POIs[i].Fights++
		if fight.Captured {
			stats.POIs[i].Captures++
		}
		fighters[i][fight.PlayerID] = true
	}
	for i := range stats.POIs {
		stats.POIs[i].Players = len(fighters[i])
	}
	return stats
}
