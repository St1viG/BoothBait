package game

import (
	"maps"
	"slices"
	"time"

	"BoothBait/internal/model"
	"BoothBait/internal/quiz"
)

// liveRound is a round that is forming or running.
type liveRound struct {
	id     model.RoundID
	poi    model.POIID
	bossID model.BossID
	// capturable is whether the POI had a flag when the round formed.
	capturable bool
	// config holds the settings the round started with, which later changes do not
	// reach.
	config    model.Config
	sequence  *quiz.Sequence
	status    model.RoundStatus
	createdAt time.Time
	// startsAt is the end of the join window, and what fight times count from.
	startsAt     time.Time
	endedAt      *model.UnixMs
	endReason    *model.RoundEndReason
	cancelReason *model.CancelReason
	// fighters are in the order they joined.
	fighters []*liveFighter
}

// liveFighter is one player of a round.
type liveFighter struct {
	state model.Fighter
	// cursor is the fighter's place in the questions, once the round has started and
	// while they are in it.
	cursor *quiz.Cursor
	// streak counts the right answers in a row of this fight.
	streak int
}

// in reports whether the fighter is still in the round.
func (f *liveFighter) in() bool {
	return f.state.Status == model.FighterWaiting || f.state.Status == model.FighterFighting
}

// out takes the fighter out of the round, which closes their question.
func (f *liveFighter) out(status model.FighterStatus) {
	f.state.Status = status
	f.cursor = nil
}

func (l *liveRound) fighter(id model.PlayerID) *liveFighter {
	for _, f := range l.fighters {
		if f.state.PlayerID == id {
			return f
		}
	}
	return nil
}

// remaining returns the fighters who are still in the round.
func (l *liveRound) remaining() []*liveFighter {
	var remaining []*liveFighter
	for _, f := range l.fighters {
		if f.in() {
			remaining = append(remaining, f)
		}
	}
	return remaining
}

// view is the round as clients see it. It shares nothing that changes later.
func (l *liveRound) view() model.Round {
	view := model.Round{
		ID:           l.id,
		POIID:        l.poi,
		BossID:       l.bossID,
		Status:       l.status,
		CreatedAt:    model.ToUnixMs(l.createdAt),
		StartsAt:     model.ToUnixMs(l.startsAt),
		EndedAt:      l.endedAt,
		EndReason:    l.endReason,
		CancelReason: l.cancelReason,
		MaxFighters:  model.MaxFighters,
		Fighters:     make([]model.Fighter, len(l.fighters)),
	}
	for i, f := range l.fighters {
		view.Fighters[i] = f.state
	}
	return view
}

// question is the open question of a fighter of a running round.
func (l *liveRound) question(f *liveFighter) model.RoundQuestion {
	return model.RoundQuestion{RoundID: l.id, PlayerID: f.state.PlayerID, Question: f.cursor.Question()}
}

// cloneConfig copies the settings a round uses, so that it shares no memory with
// whoever holds them.
func cloneConfig(config model.Config) model.Config {
	config.Combat.BossHealthByBoss = maps.Clone(config.Combat.BossHealthByBoss)
	config.Combat.CritTiers = slices.Clone(config.Combat.CritTiers)
	return config
}

// advance applies everything that is due by now, in the order it falls due.
func (r *Rounds) advance(now time.Time) {
	for {
		live, f, due, found := r.nextDue()
		if !found || due.After(now) {
			return
		}
		if f == nil {
			r.begin(live)
		} else if result, missed := f.cursor.Expire(due); missed {
			r.apply(live, f, result)
		}
	}
}

// nextDue returns what falls due first: the start of a forming round, for which f
// is nil, or the deadline of a fighter's open question. Of two fighters of a round
// with the same deadline, the one who joined first comes first.
func (r *Rounds) nextDue() (live *liveRound, f *liveFighter, due time.Time, found bool) {
	earlier := func(candidate *liveRound, fighter *liveFighter, at time.Time) {
		if !found || at.Before(due) {
			live, f, due, found = candidate, fighter, at, true
		}
	}
	for _, candidate := range r.open {
		if candidate.status == model.RoundForming {
			earlier(candidate, nil, candidate.startsAt)
			continue
		}
		for _, fighter := range candidate.fighters {
			if fighter.in() {
				earlier(candidate, fighter, fighter.cursor.Deadline())
			}
		}
	}
	return live, f, due, found
}

// schedule sets the timer for what falls due next.
func (r *Rounds) schedule() {
	if r.closed {
		return
	}
	_, _, due, found := r.nextDue()
	switch {
	case !found:
		if r.timer != nil {
			r.timer.Stop()
		}
	case r.timer == nil:
		r.timer = time.AfterFunc(time.Until(due), r.tick)
	default:
		r.timer.Reset(time.Until(due))
	}
}

// tick is what the timer runs.
func (r *Rounds) tick() {
	_, done := r.enter()
	done()
}

// begin ends the join window of a round: everyone in it starts fighting, and gets
// the first question.
func (r *Rounds) begin(live *liveRound) {
	live.status = model.RoundRunning
	for _, f := range live.fighters {
		f.state.Status = model.FighterFighting
		f.cursor = live.sequence.Start(live.startsAt)
		r.ledger.countFought(f.state.PlayerID, live.bossID)
	}
	r.publishRound(live)
	for _, f := range live.fighters {
		r.publishQuestion(live, f)
	}
	r.refreshPOI(live.poi)
}
