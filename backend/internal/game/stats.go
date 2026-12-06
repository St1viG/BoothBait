package game

import (
	"maps"
	"slices"

	"BoothBait/internal/model"
)

// The ledger keeps each player's stats beside their score, for the Camp page of
// the player app: they are saved, kept by a flag reset and wiped with the score.

// Stats returns a player's stats. The map and the slice are never nil, so they
// reach the app as {} and [].
func (l *Ledger) Stats(player model.PlayerID) model.PlayerStats {
	if stats, ok := l.stats[player]; ok {
		return cloneStats(*stats)
	}
	return cloneStats(model.PlayerStats{})
}

// AllStats returns the stats of every player who has some, to save.
func (l *Ledger) AllStats() map[model.PlayerID]model.PlayerStats {
	all := make(map[model.PlayerID]model.PlayerStats, len(l.stats))
	for player, stats := range l.stats {
		all[player] = cloneStats(*stats)
	}
	return all
}

// statsOf returns a player's stats to change.
func (l *Ledger) statsOf(player model.PlayerID) *model.PlayerStats {
	stats, ok := l.stats[player]
	if !ok {
		fresh := cloneStats(model.PlayerStats{})
		stats = &fresh
		l.stats[player] = stats
	}
	return stats
}

// countFought records that a player's round against a boss has started.
func (l *Ledger) countFought(player model.PlayerID, boss model.BossID) {
	stats := l.statsOf(player)
	if !slices.Contains(stats.BossesFought, boss) {
		stats.BossesFought = append(stats.BossesFought, boss)
	}
}

// countAnswer records one answered or missed question. streak is the number of
// right answers in a row in this fight, this one included.
func (l *Ledger) countAnswer(player model.PlayerID, right bool, streak int) {
	stats := l.statsOf(player)
	stats.AnswersTotal++
	if right {
		stats.AnswersRight++
	}
	stats.BestStreak = max(stats.BestStreak, streak)
}

// countWin records a fight a player won against a boss.
func (l *Ledger) countWin(player model.PlayerID, boss model.BossID) {
	l.statsOf(player).BossWins[boss]++
}

// countCapture records a flag a player took, and the one its holder lost.
func (l *Ledger) countCapture(player model.PlayerID, previous *model.FlagRecord) {
	l.statsOf(player).FlagsCaptured++
	if previous != nil && previous.HolderID != player {
		l.statsOf(previous.HolderID).FlagsLost++
	}
}

// cloneStats copies stats, with an empty map and slice for missing ones.
func cloneStats(stats model.PlayerStats) model.PlayerStats {
	stats.BossWins = maps.Clone(stats.BossWins)
	if stats.BossWins == nil {
		stats.BossWins = map[model.BossID]int{}
	}
	stats.BossesFought = slices.Clone(stats.BossesFought)
	if stats.BossesFought == nil {
		stats.BossesFought = []model.BossID{}
	}
	return stats
}
