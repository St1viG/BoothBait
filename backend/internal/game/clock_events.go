package game

import (
	"time"

	"BoothBait/internal/model"
)

// advance applies everything that is due by now, in the order it falls due.
func (c *Clock) advance(now time.Time) {
	for {
		at, do := c.next()
		if do == nil || at.After(now) {
			break
		}
		do(at)
	}
	state := c.state
	state.seen = now
	c.set(state)
}

// next returns what falls due first, and when: never before what has already been
// applied. Of things due at the same instant, the one considered first wins.
func (c *Clock) next() (at time.Time, do func(time.Time)) {
	state := c.state
	consider := func(when time.Time, then func(time.Time)) {
		if when.Before(state.seen) {
			when = state.seen
		}
		if do == nil || when.Before(at) {
			at, do = when, then
		}
	}
	live := state.status == model.GameRunning || state.status == model.GamePaused
	if live && !state.settings.end.IsZero() {
		consider(state.settings.end, c.endGame)
	}
	peace, found := state.peace()
	switch state.status {
	case model.GameRunning:
		if found {
			consider(peace.start, c.beginPeace)
		}
		// The cutoff comes before what could fall on the same instant, because it is
		// due only while that instant is still ahead.
		if blocked, _, ok := state.cutoff(); ok && blocked.After(state.seen) {
			consider(blocked, c.closeFights)
		}
		consider(state.nextReset, c.resetFlags)
		consider(state.nextPay, c.payPassive)
	case model.GamePaused:
		if state.pauseKind != model.PauseScheduled {
			break
		}
		if found && !peace.start.After(state.seen) {
			consider(peace.end, c.resume)
		} else { // the schedule no longer has the time of peace
			consider(state.seen, c.resume)
		}
	case model.GameEnded:
		if !state.settings.over(state.seen) {
			consider(state.seen, c.reopen)
		}
	}
	return at, do
}

// schedule sets the timer for what falls due next.
func (c *Clock) schedule() {
	if c.closed {
		return
	}
	at, do := c.next()
	switch {
	case do == nil:
		if c.timer != nil {
			c.timer.Stop()
		}
	case c.timer == nil:
		c.timer = time.AfterFunc(time.Until(at), c.tick)
	default:
		c.timer.Reset(time.Until(at))
	}
}

// tick is what the timer runs.
func (c *Clock) tick() { c.act(nil) }

// set replaces the state.
func (c *Clock) set(state clockState) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.state = state
}

// pause stops a running game at the instant at. Fights are cancelled, and flags
// earn nothing from then on.
func (c *Clock) pause(kind model.PauseKind, at time.Time) {
	state := c.state
	state.status, state.pauseKind, state.seen = model.GamePaused, kind, at
	c.set(state) // first, so that no fight starts after those cancelled here
	var paid map[model.PlayerID]int
	c.rounds.Cancel(model.CancelPause, func(ledger *Ledger) { paid = c.pay(ledger, at) })
	c.announce()
	c.refreshPaid(paid)
}

func (c *Clock) beginPeace(at time.Time) {
	c.pause(model.PauseScheduled, at)
}

// resume runs a paused game again on a fresh map: no flags and no cooldowns, with
// the points kept.
func (c *Clock) resume(at time.Time) {
	c.rounds.WithLedger((*Ledger).Clear)
	state := c.state
	state.run(at)
	c.set(state)
	c.announce()
	c.publisher.Reset(model.ResetResume)
}

func (c *Clock) endGame(at time.Time) {
	state := c.state
	running := state.status == model.GameRunning
	state.status, state.pauseKind, state.seen = model.GameEnded, "", at
	c.set(state)
	var paid map[model.PlayerID]int
	c.rounds.Cancel(model.CancelGameEnd, func(ledger *Ledger) {
		// A paused game was paid when the pause began.
		if running {
			paid = c.pay(ledger, at)
		}
	})
	c.announce()
	c.refreshPaid(paid)
}

// reopen runs an ended game again, once its end has been moved or removed.
func (c *Clock) reopen(at time.Time) {
	c.rounds.WithLedger(func(ledger *Ledger) { ledger.skipPassive(model.ToUnixMs(at)) })
	state := c.state
	state.run(at)
	c.set(state)
	c.announce()
}

func (c *Clock) resetFlags(at time.Time) {
	state := c.state
	state.seen, state.nextReset = at, at.Add(state.settings.resetEvery)
	c.set(state)
	c.clearMap(model.CancelFlagReset, model.ResetFlags, at, true)
}

// clearMap cancels all fights and removes all flags and cooldowns, after paying
// what the flags have earned, if pay says that they were earning.
func (c *Clock) clearMap(cancel model.CancelReason, reset model.ResetKind, at time.Time, pay bool) {
	c.rounds.Cancel(cancel, func(ledger *Ledger) {
		if pay {
			c.pay(ledger, at)
		}
		ledger.Clear()
	})
	c.announce()
	c.publisher.Reset(reset) // which also brings everyone their new score
}

func (c *Clock) payPassive(at time.Time) {
	state := c.state
	state.seen, state.nextPay = at, at.Add(payEvery)
	c.set(state)
	c.payNow(at)
}

// closeFights is the start of the cutoff before a time of peace or the game end,
// from which on there is no code to scan.
func (c *Clock) closeFights(at time.Time) {
	state := c.state
	state.seen = at
	c.set(state)
	c.publisher.RefreshTablets()
	c.publisher.RefreshDisplays()
}

// payNow pays the passive points of every flag up to at.
func (c *Clock) payNow(at time.Time) {
	var paid map[model.PlayerID]int
	c.rounds.WithLedger(func(ledger *Ledger) { paid = c.pay(ledger, at) })
	c.refreshPaid(paid)
}

func (c *Clock) pay(ledger *Ledger, at time.Time) map[model.PlayerID]int {
	return ledger.PayPassive(c.state.settings.scoring, model.ToUnixMs(at))
}

// refreshPaid has what shows the scores redrawn, after flags paid points.
func (c *Clock) refreshPaid(paid map[model.PlayerID]int) {
	if len(paid) == 0 {
		return
	}
	for player := range paid {
		c.publisher.RefreshPlayer(player)
	}
	c.publisher.RefreshDisplays()
}

// announce tells everyone the state of the game, after it or its schedule changed.
func (c *Clock) announce() {
	c.publisher.ToAll(c.state.view())
	c.publisher.RefreshTablets()
	c.publisher.RefreshDisplays()
}

// skipPassive lets the time up to now earn the flags nothing.
func (l *Ledger) skipPassive(now model.UnixMs) {
	for poi, flag := range l.flags {
		flag.PassivePaidUntil = max(flag.PassivePaidUntil, now)
		l.flags[poi] = flag
	}
}
