package game

import (
	"cmp"
	"slices"
	"time"

	"BoothBait/internal/model"
)

// clockState is the game as of one instant. It holds no memory that is changed
// in place, so a copy of it stands on its own.
type clockState struct {
	status model.GameStatus
	// pauseKind is set while the game is paused.
	pauseKind model.PauseKind
	// seen is the instant up to which what falls due has been applied.
	seen time.Time
	// skippedUntil is set by resuming during a time of peace, to when that one was
	// to end. No time of peace applies before it.
	skippedUntil time.Time
	// nextReset and nextPay are when the flags next reset and next pay passive
	// points, while the game runs.
	nextReset, nextPay time.Time
	settings           clockSettings
}

// clockSettings is what the clock takes from the settings.
type clockSettings struct {
	// end is the scheduled end of the game, or zero without one.
	end time.Time
	// peaces are the scheduled times of peace, in order. Windows that touch are one.
	peaces     []timeSpan
	cutoffFor  time.Duration
	resetEvery time.Duration
	scoring    model.ScoringConfig
}

type timeSpan struct{ start, end time.Time }

// readClockSettings copies what the clock needs from valid settings.
func readClockSettings(config model.Config) clockSettings {
	settings := clockSettings{
		cutoffFor:  config.Rounds.FightCutoffMs.Duration(),
		resetEvery: config.Rounds.FlagResetIntervalMs.Duration(),
		scoring:    config.Scoring,
	}
	if end := config.Schedule.GameEndAt; end != nil {
		settings.end = end.Time()
	}
	windows := slices.SortedFunc(slices.Values(config.Schedule.PeaceWindows), func(a, b model.PeaceWindow) int {
		return cmp.Compare(a.StartAt, b.StartAt)
	})
	for _, window := range windows {
		start, end := window.StartAt.Time(), window.EndAt.Time()
		if last := len(settings.peaces) - 1; last >= 0 && !start.After(settings.peaces[last].end) {
			settings.peaces[last].end = end
		} else {
			settings.peaces = append(settings.peaces, timeSpan{start, end})
		}
	}
	return settings
}

// over reports whether the scheduled end has been reached at the instant at.
func (s clockSettings) over(at time.Time) bool {
	return !s.end.IsZero() && !s.end.After(at)
}

// restoreClock returns the state of a saved clock at the instant now. The zero
// record is a game that has not started.
func restoreClock(saved model.GameRecord, settings clockSettings, now time.Time) clockState {
	state := clockState{status: cmp.Or(saved.Status, model.GameNotStarted), seen: now, settings: settings}
	if saved.PeaceSkippedUntil != nil {
		state.skippedUntil = saved.PeaceSkippedUntil.Time()
	}
	switch state.status {
	case model.GamePaused:
		state.pauseKind = model.PauseManual
		if saved.PauseKind != nil {
			state.pauseKind = *saved.PauseKind
		}
	case model.GameRunning:
		state.run(now)
		if saved.NextFlagResetAt != nil {
			state.nextReset = saved.NextFlagResetAt.Time()
		}
	}
	return state
}

// run makes the game running from the instant at, with a full interval to the
// next flag reset.
func (s *clockState) run(at time.Time) {
	s.status, s.pauseKind, s.seen = model.GameRunning, "", at
	s.nextReset = at.Add(s.settings.resetEvery)
	s.nextPay = at.Add(payEvery)
}

// peace returns the time of peace that is on, or else the next one.
func (s clockState) peace() (timeSpan, bool) {
	return s.peaceEndingAfter(s.seen)
}

// peaceEndingAfter returns the first time of peace that ends after the instant
// at, leaving out what was skipped by resuming.
func (s clockState) peaceEndingAfter(at time.Time) (timeSpan, bool) {
	for _, peace := range s.settings.peaces {
		if peace.start.Before(s.skippedUntil) {
			peace.start = s.skippedUntil
		}
		if peace.start.Before(peace.end) && peace.end.After(at) {
			return peace, true
		}
	}
	return timeSpan{}, false
}

// cutoff returns when nobody may start or join a fight any more before the next
// time of peace or the game end, if there is a cutoff, and when fights reopen
// after it, if they do.
func (s clockState) cutoff() (from time.Time, reopens *time.Time, found bool) {
	if s.settings.cutoffFor <= 0 {
		return time.Time{}, nil, false
	}
	var closes time.Time
	if peace, ok := s.peace(); ok && peace.start.After(s.seen) {
		closes, reopens = peace.start, &peace.end
	}
	if end := s.settings.end; !end.IsZero() {
		if closes.IsZero() || !end.After(closes) {
			closes, reopens = end, nil
		} else if reopens != nil && !reopens.Before(end) {
			reopens = nil
		}
	}
	if closes.IsZero() {
		return time.Time{}, nil, false
	}
	return closes.Add(-s.settings.cutoffFor), reopens, true
}

// refusal says whether nobody may start or join a fight at the instant at, which
// is not before the state's.
func (s clockState) refusal(at time.Time) (model.ScanOutcome, *model.UnixMs, bool) {
	switch {
	case s.status == model.GameNotStarted:
		return model.ScanNotStarted, nil, true
	case s.status == model.GameEnded || s.settings.over(at):
		return model.ScanEnded, nil, true
	case s.status == model.GamePaused && s.pauseKind == model.PauseManual:
		return model.ScanPaused, nil, true
	}
	paused := s.status == model.GamePaused
	if peace, found := s.peace(); found && (paused || !peace.start.After(at)) {
		return model.ScanPaused, unixMs(&peace.end), true
	}
	if paused {
		return model.ScanPaused, nil, true
	}
	if from, reopens, found := s.cutoff(); found && !from.After(at) {
		return model.ScanClosingSoon, unixMs(reopens), true
	}
	return "", nil, false
}

// view is the state of the game as every client sees it.
func (s clockState) view() model.Game {
	game := model.Game{Status: s.status}
	if !s.settings.end.IsZero() {
		game.EndsAt = unixMs(&s.settings.end)
	}
	if s.status == model.GameEnded {
		return game
	}
	peace, found := s.peace()
	if found && !peace.start.After(s.seen) { // one is on, so the next comes after it
		if s.status == model.GamePaused && s.pauseKind == model.PauseScheduled {
			game.ResumesAt = unixMs(&peace.end)
		}
		peace, found = s.peaceEndingAfter(peace.end)
	}
	if found {
		game.NextPeaceAt = unixMs(&peace.start)
	}
	switch s.status {
	case model.GamePaused:
		game.PauseKind = new(s.pauseKind)
	case model.GameRunning:
		game.NextFlagResetAt = unixMs(&s.nextReset)
		if from, _, ok := s.cutoff(); ok {
			game.FightsBlockedAt = unixMs(&from)
		}
	}
	return game
}

// record is the state of the clock as saved.
func (s clockState) record() model.GameRecord {
	record := model.GameRecord{Status: s.status}
	switch s.status {
	case model.GamePaused:
		record.PauseKind = new(s.pauseKind)
	case model.GameRunning:
		record.NextFlagResetAt = unixMs(&s.nextReset)
	}
	if !s.skippedUntil.IsZero() {
		record.PeaceSkippedUntil = unixMs(&s.skippedUntil)
	}
	return record
}

// unixMs converts an optional instant.
func unixMs(at *time.Time) *model.UnixMs {
	if at == nil {
		return nil
	}
	return new(model.ToUnixMs(*at))
}
