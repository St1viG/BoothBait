package api

import (
	"cmp"
	"slices"

	"BoothBait/internal/model"
)

// featuredRound picks the fight the display streams, or nil if there is none. The
// rule is the same as the one the display falls back on, and is deterministic:
//
//  1. Of the running rounds, the one with the most fighters still in it
//     (fighting or waiting), because a full fight is the most fun to watch.
//  2. Of those, the oldest by its start, then by its creation, then by its id.
//  3. If no round is running, the forming round chosen by the same ordering.
//
// A round that has ended is never featured. The choice is made again for each
// snapshot, so it can change as fighters die; messages in between do not change
// it, and the display keeps what it was told until the next snapshot.
func featuredRound(rounds []model.Round) *model.RoundID {
	for _, status := range []model.RoundStatus{model.RoundRunning, model.RoundForming} {
		var candidates []model.Round
		for _, round := range rounds {
			if round.Status == status {
				candidates = append(candidates, round)
			}
		}
		if len(candidates) == 0 {
			continue
		}
		best := slices.MinFunc(candidates, func(a, b model.Round) int {
			return cmp.Or(
				cmp.Compare(fightersIn(b), fightersIn(a)),
				cmp.Compare(a.StartsAt, b.StartsAt),
				cmp.Compare(a.CreatedAt, b.CreatedAt),
				cmp.Compare(a.ID, b.ID),
			)
		})
		return &best.ID
	}
	return nil
}

// fightersIn counts the fighters who are still in a round.
func fightersIn(round model.Round) int {
	count := 0
	for _, f := range round.Fighters {
		if f.Status == model.FighterFighting || f.Status == model.FighterWaiting {
			count++
		}
	}
	return count
}
