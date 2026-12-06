package game

import (
	"cmp"
	"errors"
	"fmt"
	"slices"

	"BoothBait/internal/model"
)

type cooldownKey struct {
	player model.PlayerID
	poi    model.POIID
}

// Score returns a player's points, which never go below zero. Passive points
// count up to the latest PayPassive.
func (l *Ledger) Score(player model.PlayerID) int {
	return l.scores[player]
}

// FightEnd is one player getting out of a round.
type FightEnd struct {
	PlayerID model.PlayerID
	POIID    model.POIID
	BossID   model.BossID
	// Capturable is whether the POI has a flag.
	Capturable bool
	Outcome    model.FightOutcome
	// TimeMs is the winner's fight time. It is zero for every other outcome.
	TimeMs model.Millis
	// BeforeStart marks a player who left, or whose round was cancelled, during
	// the join window.
	BeforeStart bool
	At          model.UnixMs
}

func (e FightEnd) check() error {
	switch e.Outcome {
	case model.OutcomeWon, model.OutcomeDied, model.OutcomeLeft, model.OutcomeBeaten, model.OutcomeCancelled:
	default:
		return fmt.Errorf("game: unknown fight outcome %q", e.Outcome)
	}
	if won := e.Outcome == model.OutcomeWon; won && e.TimeMs <= 0 {
		return errors.New("game: a winner needs a fight time")
	} else if !won && e.TimeMs != 0 {
		return fmt.Errorf("game: a fight time with outcome %q", e.Outcome)
	}
	if e.BeforeStart && e.Outcome != model.OutcomeLeft && e.Outcome != model.OutcomeCancelled {
		return fmt.Errorf("game: outcome %q before the round started", e.Outcome)
	}
	return nil
}

// Settlement is what the end of a fight did for the player.
type Settlement struct {
	// Capture says what a win did with the flag. It is nil unless the player won.
	Capture *model.CaptureOutcome
	// PreviousFlag is the flag as someone held it when the player won, which is the
	// time they had to beat. If the player captured it, that holder has lost it,
	// and their score has gained the passive points it still owed them.
	PreviousFlag *model.FlagRecord
	// PointsDelta is what the fight itself won or cost the player. A penalty is
	// cut off at zero, so it can be smaller than the death penalty.
	PointsDelta int
	Score       int
	// CooldownEndsAt is nil if no cooldown started.
	CooldownEndsAt *model.UnixMs
}

// Finish applies the end of one player's fight: the flag, the points and the
// cooldown. Call it once for every player, the moment they are out of the round.
//
//   - A winner takes a free flag, or a held one if their time is shorter than the
//     holder's, and gets the capture points. Otherwise they get nothing.
//   - A player who died or left loses the death penalty.
//   - A beaten player gets nothing and loses nothing.
//   - All of these start a cooldown at the POI.
//   - Leaving during the join window, and a cancelled round, change nothing.
//
// round holds the settings the round started with, and passive the current ones,
// which count for the passive points a previous holder is still owed.
//
// On an error the ledger is unchanged.
func (l *Ledger) Finish(end FightEnd, round model.Config, passive model.ScoringConfig) (Settlement, error) {
	if err := end.check(); err != nil {
		return Settlement{}, err
	}
	if end.Outcome == model.OutcomeCancelled || end.BeforeStart {
		return Settlement{Score: l.scores[end.PlayerID]}, nil
	}

	var settled Settlement
	switch end.Outcome {
	case model.OutcomeWon:
		capture, previous := l.capture(end, passive)
		settled.Capture, settled.PreviousFlag = &capture, previous
		l.countWin(end.PlayerID, end.BossID)
		if capture == model.CaptureTaken {
			settled.PointsDelta = round.Scoring.CapturePoints
			l.countCapture(end.PlayerID, previous)
		}
	case model.OutcomeDied, model.OutcomeLeft:
		settled.PointsDelta = -round.Scoring.DeathPenaltyPoints
	}
	// A penalty stops at zero: PointsDelta is what the player really lost, so a
	// player with fewer points than the penalty is not shown a loss they did not
	// have.
	before := l.scores[end.PlayerID]
	settled.Score = max(0, before+settled.PointsDelta)
	settled.PointsDelta = settled.Score - before
	l.scores[end.PlayerID] = settled.Score

	if cooldown := round.Rounds.CooldownMs; cooldown > 0 {
		endsAt := end.At + model.UnixMs(cooldown)
		l.cooldowns[cooldownKey{end.PlayerID, end.POIID}] = endsAt
		settled.CooldownEndsAt = &endsAt
	}
	return settled, nil
}

// capture gives a winner the flag if they may have it. It also returns the flag
// as it was, if someone held it.
func (l *Ledger) capture(end FightEnd, passive model.ScoringConfig) (model.CaptureOutcome, *model.FlagRecord) {
	if !end.Capturable {
		return model.CaptureNoFlag, nil
	}
	var previous *model.FlagRecord
	if flag, held := l.flags[end.POIID]; held {
		before := flag
		previous = &before
		if end.TimeMs >= flag.TimeMs {
			return model.CaptureTooSlow, previous
		}
		l.payFlag(&flag, passive, end.At)
	}
	l.flags[end.POIID] = model.FlagRecord{
		POIID:            end.POIID,
		HolderID:         end.PlayerID,
		TimeMs:           end.TimeMs,
		CapturedAt:       end.At,
		PassivePaidUntil: end.At,
	}
	return model.CaptureTaken, previous
}

// CooldownEnd returns when a player's cooldown at a POI ends, if one is running
// at now.
func (l *Ledger) CooldownEnd(player model.PlayerID, poi model.POIID, now model.UnixMs) (model.UnixMs, bool) {
	endsAt := l.cooldowns[cooldownKey{player, poi}]
	if now >= endsAt {
		return 0, false
	}
	return endsAt, true
}

// Cooldowns returns the cooldowns running at now, ordered by player and POI.
func (l *Ledger) Cooldowns(now model.UnixMs) []model.CooldownRecord {
	var running []model.CooldownRecord
	for key, endsAt := range l.cooldowns {
		if now < endsAt {
			running = append(running, model.CooldownRecord{PlayerID: key.player, POIID: key.poi, EndsAt: endsAt})
		}
	}
	slices.SortFunc(running, func(a, b model.CooldownRecord) int {
		return cmp.Or(cmp.Compare(a.PlayerID, b.PlayerID), cmp.Compare(a.POIID, b.POIID))
	})
	return running
}

// Refusal reports whether a player may not fight at a POI because they hold its
// flag or are on cooldown there, and with which scan outcome to say so. retryAt
// is the end of the cooldown. The other reasons to refuse a scan are not the
// ledger's.
func (l *Ledger) Refusal(player model.PlayerID, poi model.POIID, now model.UnixMs) (outcome model.ScanOutcome, retryAt *model.UnixMs, refused bool) {
	// docs/API.md puts the holder before the cooldown, which a new holder also has.
	if flag, held := l.flags[poi]; held && flag.HolderID == player {
		return model.ScanHolder, nil, true
	}
	if endsAt, running := l.CooldownEnd(player, poi, now); running {
		return model.ScanCooldown, &endsAt, true
	}
	return "", nil, false
}
