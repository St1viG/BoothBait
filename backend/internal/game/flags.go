// Package game holds the rules of the game around the fights. The files
// flags*.go and scoring*.go keep the flags, scores and cooldowns.
package game

import (
	"cmp"
	"maps"
	"slices"
	"time"

	"BoothBait/internal/model"
)

// Ledger records who holds which flag, who is on cooldown where, and every
// player's score. docs/features/flags-and-scoring.md gives the rules.
//
// It reads no clock: every call that needs the time is given it. It has no lock,
// so whoever shares a ledger must not call it from two goroutines at once. The
// settings passed to it must be valid, as model.Config.Validate checks.
type Ledger struct {
	scores    map[model.PlayerID]int
	flags     map[model.POIID]model.FlagRecord
	cooldowns map[cooldownKey]model.UnixMs
	stats     map[model.PlayerID]*model.PlayerStats
}

// NewLedger returns a ledger holding the saved scores, stats, flags and
// cooldowns. For a new game, all three are nil.
func NewLedger(players []model.PlayerRecord, flags []model.FlagRecord, cooldowns []model.CooldownRecord) *Ledger {
	l := &Ledger{
		scores:    map[model.PlayerID]int{},
		flags:     map[model.POIID]model.FlagRecord{},
		cooldowns: map[cooldownKey]model.UnixMs{},
		stats:     map[model.PlayerID]*model.PlayerStats{},
	}
	for _, player := range players {
		// A game saved before scores stopped at zero may hold a negative one.
		l.scores[player.ID] = max(0, player.Score)
		stats := cloneStats(player.Stats)
		l.stats[player.ID] = &stats
	}
	for _, flag := range flags {
		l.flags[flag.POIID] = flag
	}
	for _, cooldown := range cooldowns {
		l.cooldowns[cooldownKey{cooldown.PlayerID, cooldown.POIID}] = cooldown.EndsAt
	}
	return l
}

// Holder returns the flag of a POI, if someone holds it.
func (l *Ledger) Holder(poi model.POIID) (model.FlagRecord, bool) {
	flag, held := l.flags[poi]
	return flag, held
}

// Flags returns every held flag, ordered by POI.
func (l *Ledger) Flags() []model.FlagRecord {
	return slices.SortedFunc(maps.Values(l.flags), func(a, b model.FlagRecord) int {
		return cmp.Compare(a.POIID, b.POIID)
	})
}

// RemoveFlag takes a POI's flag from its holder, as deleting the POI or removing
// its flag does. It pays no passive points; call PayPassive first.
func (l *Ledger) RemoveFlag(poi model.POIID) {
	delete(l.flags, poi)
}

// ClearCooldowns removes every cooldown and keeps the flags, scores and stats, so
// that everyone may fight everywhere again at once. It returns the players who
// had a cooldown running at now, each once and in order, whose phones show it.
func (l *Ledger) ClearCooldowns(now model.UnixMs) []model.PlayerID {
	var players []model.PlayerID
	for _, cooldown := range l.Cooldowns(now) {
		if len(players) == 0 || players[len(players)-1] != cooldown.PlayerID {
			players = append(players, cooldown.PlayerID)
		}
	}
	clear(l.cooldowns)
	return players
}

// Clear removes every flag and cooldown and keeps the scores and stats, which is what a
// flag reset, "reset map" and resuming after a pause do.
//
// It pays no passive points. Before a reset of a running game, call PayPassive.
// After a pause, do not: what was earned was paid when the pause began.
func (l *Ledger) Clear() {
	clear(l.flags)
	clear(l.cooldowns)
}

// PassiveRate returns the points per minute a flag earns once it has been held
// for this long.
func PassiveRate(scoring model.ScoringConfig, held time.Duration) int {
	steps := int64(max(0, held) / scoring.PassiveDecayEveryMs.Duration())
	rate := int64(scoring.PassivePointsPerMinute) - steps*int64(scoring.PassiveDecayPoints)
	return int(max(rate, int64(scoring.PassiveFloorPointsPerMinute)))
}

// PayPassive adds the passive points every flag has earned up to now to its
// holder's score, and returns what each of those players got. Fractions of a
// point are carried over, so how often it is called makes no difference to what
// a flag earns. After the settings change, the new ones count for the time that
// has not been paid yet.
//
// It knows nothing of pauses: call it with the instant a pause or the game end
// begins, and not again while that lasts.
func (l *Ledger) PayPassive(scoring model.ScoringConfig, now model.UnixMs) map[model.PlayerID]int {
	paid := map[model.PlayerID]int{}
	for poi, flag := range l.flags {
		if points := l.payFlag(&flag, scoring, now); points != 0 {
			paid[flag.HolderID] += points
		}
		l.flags[poi] = flag
	}
	return paid
}

// payFlag pays one flag's holder up to now and returns the points.
func (l *Ledger) payFlag(flag *model.FlagRecord, scoring model.ScoringConfig, now model.UnixMs) int {
	if now <= flag.PassivePaidUntil {
		return 0
	}
	// Taking the difference of two totals since the capture keeps the fractions.
	points := passiveTotal(scoring, model.Millis(now-flag.CapturedAt)) -
		passiveTotal(scoring, model.Millis(flag.PassivePaidUntil-flag.CapturedAt))
	flag.PassivePaidUntil = now
	l.scores[flag.HolderID] += points
	return points
}

// passiveTotal returns the whole points a flag has earned once it has been held
// for this long.
func passiveTotal(scoring model.ScoringConfig, held model.Millis) int {
	// The sum is of points per minute times milliseconds, so nothing is lost to
	// rounding before the end.
	var sum int64
	rate := scoring.PassivePointsPerMinute
	for held > 0 {
		span := held
		if rate > scoring.PassiveFloorPointsPerMinute && scoring.PassiveDecayPoints > 0 {
			span = min(held, scoring.PassiveDecayEveryMs)
		}
		sum += int64(rate) * int64(span)
		held -= span
		rate = max(rate-scoring.PassiveDecayPoints, scoring.PassiveFloorPointsPerMinute)
	}
	return int(sum / time.Minute.Milliseconds())
}
