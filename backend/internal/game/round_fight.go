package game

import (
	"context"
	"log"
	"slices"
	"time"

	"BoothBait/internal/boss"
	"BoothBait/internal/model"
	"BoothBait/internal/quiz"
)

// Answer answers a player's open question.
func (r *Rounds) Answer(_ context.Context, player model.PlayerID, round model.RoundID, request model.AnswerRequest) (model.AnswerResult, error) {
	now, done := r.enter()
	defer done()

	live, f, err := r.participant(player, round)
	if err != nil {
		return model.AnswerResult{}, err
	}
	if f.cursor == nil { // the join window: no question is open yet
		return model.AnswerResult{}, quiz.ErrQuestionClosed
	}
	result, err := f.cursor.Answer(request.Seq, request.Choice, now)
	if err != nil {
		return model.AnswerResult{}, err
	}
	return r.apply(live, f, result), nil
}

// Leave takes a player out of a forming or running round. Leaving a running round
// costs the same as dying; during the join window it costs nothing.
func (r *Rounds) Leave(_ context.Context, player model.PlayerID, round model.RoundID) (model.FightResult, error) {
	now, done := r.enter()
	defer done()

	live, f, err := r.participant(player, round)
	if err != nil {
		return model.FightResult{}, err
	}
	f.out(model.FighterLeft)
	return r.drop(live, f, model.OutcomeLeft, now), nil
}

// Cancel cancels every round that is forming or running: nobody in them gains or
// loses points, and no cooldown starts. A pause, a flag reset, "reset map" and
// the end of the game do this.
//
// then, if it is not nil, runs next, before anyone can start another fight. It
// gets the ledger, for what the same event does to points and flags, and must not
// call Rounds.
func (r *Rounds) Cancel(reason model.CancelReason, then func(*Ledger)) {
	now, done := r.enter()
	defer done()
	r.cancelAll(reason, now)
	if then != nil {
		then(r.ledger)
	}
}

// Wipe cancels every round and forgets all scores, flags, cooldowns and fights.
func (r *Rounds) Wipe() {
	now, done := r.enter()
	defer done()
	r.cancelAll(model.CancelWipe, now)
	r.ledger = NewLedger(nil, nil, nil)
	clear(r.over)
	clear(r.last)
	r.history = nil
}

// participant finds a player who is in a round.
func (r *Rounds) participant(player model.PlayerID, round model.RoundID) (*liveRound, *liveFighter, error) {
	live, ok := r.open[round]
	if !ok {
		if r.over[round] {
			return nil, nil, ErrNotInRound
		}
		return nil, nil, ErrRoundNotFound
	}
	f := live.fighter(player)
	if f == nil || !f.in() {
		return nil, nil, ErrNotInRound
	}
	return live, f, nil
}

// apply carries out one answered or missed question of a fighter who is in a
// running round.
func (r *Rounds) apply(live *liveRound, f *liveFighter, question quiz.Result) model.AnswerResult {
	since := question.At.Sub(live.startsAt)
	if question.Outcome == model.AnswerCorrect {
		f.streak++
	} else {
		f.streak = 0
	}
	r.ledger.countAnswer(f.state.PlayerID, question.Outcome == model.AnswerCorrect, f.streak)
	hit, err := boss.Resolve(&f.state, live.config.Combat, question.Outcome, since)
	if err != nil {
		// A fighter who is in a round has health left, and so has their boss.
		log.Printf("round %s: resolving question %d of %s: %v", live.id, question.Seq, f.state.PlayerID, err)
	}
	switch {
	case hit.BossKilled:
		f.out(model.FighterWon)
		// An answer in the first millisecond still took some time.
		f.state.TimeMs = new(max(1, model.ToMillis(since)))
	case hit.PlayerKilled:
		f.out(model.FighterDied)
	}

	result := model.AnswerResult{
		RoundID:      live.id,
		PlayerID:     f.state.PlayerID,
		Seq:          question.Seq,
		Outcome:      question.Outcome,
		Choice:       question.Choice,
		BossDamage:   hit.BossDamage,
		PlayerDamage: hit.PlayerDamage,
		Crit:         hit.Crit,
		Fighter:      f.state,
	}
	r.publishAnswer(result)
	switch {
	case hit.BossKilled:
		r.win(live, f, question.At)
	case hit.PlayerKilled:
		r.drop(live, f, model.OutcomeDied, question.At)
	default:
		r.publishRound(live)
		r.publishQuestion(live, f)
	}
	return result
}

// drop settles a fighter who has just died or left. If nobody is left, the round
// ends.
func (r *Rounds) drop(live *liveRound, f *liveFighter, outcome model.FightOutcome, at time.Time) model.FightResult {
	player := f.state.PlayerID
	forming := live.status == model.RoundForming
	delete(r.byPlayer, player)
	if forming {
		// They never fought, so their place is free again.
		live.fighters = slices.DeleteFunc(live.fighters, func(other *liveFighter) bool { return other == f })
	}
	result, _ := r.settle(live, f, outcome, at, forming)
	if len(live.remaining()) == 0 {
		r.end(live, model.EndNoSurvivors, nil, at)
	}
	if forming {
		r.publishRound(live, player)
	} else {
		r.publishRound(live)
	}
	r.deliver(player, result)
	r.refreshPOI(live.poi)
	return result
}

// win ends a round with the fighter who has just killed their boss. Everyone else
// who is still in it is beaten.
func (r *Rounds) win(live *liveRound, winner *liveFighter, at time.Time) {
	beaten := live.remaining()
	for _, f := range beaten {
		f.out(model.FighterBeaten)
	}
	r.end(live, model.EndBossKilled, nil, at)

	// The winner is settled first, as the one who changes the flag.
	delete(r.byPlayer, winner.state.PlayerID)
	won, settled := r.settle(live, winner, model.OutcomeWon, at, false)
	results := []model.FightResult{won}
	for _, f := range beaten {
		delete(r.byPlayer, f.state.PlayerID)
		lost, _ := r.settle(live, f, model.OutcomeBeaten, at, false)
		lost.WinnerName = new(winner.state.Username)
		results = append(results, lost)
	}

	r.publishRound(live)
	r.deliver(winner.state.PlayerID, results[0])
	for i, f := range beaten {
		r.deliver(f.state.PlayerID, results[i+1])
	}
	if settled.Capture != nil && *settled.Capture == model.CaptureTaken {
		r.publishCapture(live.poi, at)
		if previous := settled.PreviousFlag; previous != nil {
			// Their flags and score changed outside a fight of theirs.
			r.deps.Publisher.RefreshPlayer(previous.HolderID)
		}
	}
	r.refreshPOI(live.poi)
}

func (r *Rounds) cancelAll(reason model.CancelReason, at time.Time) {
	for _, live := range r.oldestFirst() {
		forming := live.status == model.RoundForming
		cancelled := live.remaining()
		for _, f := range cancelled {
			f.out(model.FighterCancelled)
			delete(r.byPlayer, f.state.PlayerID)
		}
		r.end(live, model.EndCancelled, &reason, at)
		var results []model.FightResult
		for _, f := range cancelled {
			result, _ := r.settle(live, f, model.OutcomeCancelled, at, forming)
			result.CancelReason = new(reason)
			results = append(results, result)
		}
		r.publishRound(live)
		for i, f := range cancelled {
			r.deliver(f.state.PlayerID, results[i])
		}
		r.refreshPOI(live.poi)
	}
}

// end closes a round. Its POI is free again.
func (r *Rounds) end(live *liveRound, reason model.RoundEndReason, cancel *model.CancelReason, at time.Time) {
	live.status = model.RoundEnded
	live.endedAt = new(model.ToUnixMs(at))
	live.endReason = &reason
	live.cancelReason = cancel
	delete(r.open, live.id)
	delete(r.byPOI, live.poi)
	r.over[live.id] = true
}

// settle gives a fighter who is out of a round their points, flag and cooldown,
// and records the fight. forming says that it ended during the join window.
func (r *Rounds) settle(live *liveRound, f *liveFighter, outcome model.FightOutcome, at time.Time, forming bool) (model.FightResult, Settlement) {
	end := FightEnd{
		PlayerID:    f.state.PlayerID,
		POIID:       live.poi,
		BossID:      live.bossID,
		Capturable:  live.capturable,
		Outcome:     outcome,
		BeforeStart: forming,
		At:          model.ToUnixMs(at),
	}
	if outcome == model.OutcomeWon {
		end.TimeMs = *f.state.TimeMs
	}
	settled, err := r.ledger.Finish(end, live.config, r.deps.Settings.Config().Scoring)
	if err != nil {
		// Rounds never ends a fight in a way the ledger refuses.
		log.Printf("round %s: settling %s: %v", live.id, f.state.PlayerID, err)
	}

	result := model.FightResult{
		RoundID:        live.id,
		POIID:          live.poi,
		BossID:         live.bossID,
		Outcome:        outcome,
		Capture:        settled.Capture,
		PointsDelta:    settled.PointsDelta,
		Score:          settled.Score,
		CooldownEndsAt: settled.CooldownEndsAt,
		EndedAt:        end.At,
	}
	if outcome == model.OutcomeWon {
		result.TimeMs = f.state.TimeMs
		if previous := settled.PreviousFlag; previous != nil {
			result.HolderTimeMs = new(previous.TimeMs)
			if name, ok := r.deps.Names.Username(previous.HolderID); ok {
				result.HolderName = &name
			}
		}
	}
	if !forming {
		r.history = append(r.history, model.FightRecord{
			RoundID:     live.id,
			POIID:       live.poi,
			BossID:      live.bossID,
			PlayerID:    f.state.PlayerID,
			Outcome:     outcome,
			Captured:    settled.Capture != nil && *settled.Capture == model.CaptureTaken,
			TimeMs:      result.TimeMs,
			PointsDelta: settled.PointsDelta,
			EndedAt:     end.At,
		})
	}
	return result, settled
}
