package game

import (
	"slices"
	"testing"
	"testing/synctest"
	"time"

	"BoothBait/internal/model"
)

// shortCutoff leaves a cutoff shorter than a fight, so that one can still be
// running when a time of peace or the end comes.
const shortCutoff = 20 * time.Second

func shortlyCut(config *model.Config) {
	config.Rounds.FightCutoffMs = model.ToMillis(shortCutoff)
}

func TestTimeOfPeace(t *testing.T) {
	schedule := func(config *model.Config) {
		shortlyCut(config)
		peaces(config, time.Hour, 90*time.Minute)
	}
	inClock(t, schedule, func(t *testing.T, w clockWorld) {
		starts, ends := time.Now().Add(time.Hour), time.Now().Add(90*time.Minute)
		endsAt := model.ToUnixMs(ends)
		game := w.start()
		if *game.NextPeaceAt != model.ToUnixMs(starts) || *game.FightsBlockedAt != model.ToUnixMs(starts.Add(-shortCutoff)) || game.ResumesAt != nil {
			t.Errorf("game = %+v", game)
		}
		w.capture("ana", "lib")

		// One may still join just before the cutoff, which begins during the round.
		w.passUntil(starts.Add(-shortCutoff - time.Second))
		w.join("bo", "hall")
		w.wire.take()
		w.passUntil(starts.Add(-shortCutoff))
		if got := lines(w.wire.take()); !slices.Contains(got, "refresh tablets") {
			t.Errorf("the tablets were not refreshed at the cutoff: %v", got)
		}
		w.wantRefusal("cy", "lib", model.ScanClosingSoon, &endsAt)
		if w.rounds.RoundAt("hall") == nil {
			t.Fatal("the cutoff ended a round")
		}

		w.wire.take()
		w.passUntil(starts)
		published := w.wire.take()
		game = w.wantStatus(model.GamePaused)
		if *game.PauseKind != model.PauseScheduled || *game.ResumesAt != endsAt || game.NextPeaceAt != nil || game.NextFlagResetAt != nil {
			t.Errorf("game in the time of peace = %+v", game)
		}
		if updates := payloads[model.Game](published, "all"); len(updates) != 1 || updates[0].Status != model.GamePaused {
			t.Errorf("game updates = %+v", updates)
		}
		if result := w.lastResult("bo", model.OutcomeCancelled); *result.CancelReason != model.CancelPause {
			t.Errorf("fight = %+v", result)
		}
		w.wantRefusal("cy", "lib", model.ScanPaused, &endsAt)
		_, err := w.clock.Pause()
		wantCode(t, "pausing a time of peace", err, model.ErrInvalidState)
		atPause := w.score("ana")

		w.passUntil(ends)
		published = w.wire.take()
		game = w.wantStatus(model.GameRunning)
		if *game.NextFlagResetAt != model.ToUnixMs(ends.Add(resetEvery)) || game.FightsBlockedAt != nil {
			t.Errorf("game after the time of peace = %+v", game)
		}
		if got := resets(published); !slices.Equal(got, []string{"resume"}) {
			t.Errorf("resets = %v", got)
		}
		if w.score("ana") != atPause || w.holder("lib") != "" {
			t.Errorf("score = %d, want %d; holder = %q", w.score("ana"), atPause, w.holder("lib"))
		}
		w.join("ana", "lib")
	})
}

func TestCutoffBeforeATimeOfPeace(t *testing.T) {
	inClock(t, func(config *model.Config) { peaces(config, time.Hour, 2*time.Hour) }, func(t *testing.T, w clockWorld) {
		starts, endsAt := time.Now().Add(time.Hour), at(2*time.Hour)
		w.start()
		w.passUntil(starts.Add(-3*time.Minute - time.Millisecond))
		w.join("ana", "lib")
		w.pass(time.Millisecond)
		w.wantRefusal("bo", "lib", model.ScanClosingSoon, &endsAt)
		// Whoever is in already keeps their round.
		w.wantRefusal("ana", "lib", model.ScanJoined, nil)
	})
}

func TestNoCutoff(t *testing.T) {
	schedule := func(config *model.Config) {
		config.Rounds.FightCutoffMs = 0
		peaces(config, time.Hour, 2*time.Hour)
	}
	inClock(t, schedule, func(t *testing.T, w clockWorld) {
		starts := time.Now().Add(time.Hour)
		if game := w.start(); game.FightsBlockedAt != nil {
			t.Errorf("fights blocked at %s", show(game.FightsBlockedAt))
		}
		w.passUntil(starts.Add(-time.Millisecond))
		w.join("ana", "lib")
		w.pass(time.Millisecond)
		w.lastResult("ana", model.OutcomeCancelled)
	})
}

func TestStartDuringATimeOfPeace(t *testing.T) {
	inClock(t, func(config *model.Config) { peaces(config, -time.Hour, time.Hour) }, func(t *testing.T, w clockWorld) {
		endsAt := at(time.Hour)
		game := w.start()
		if game.Status != model.GamePaused || *game.PauseKind != model.PauseScheduled || *game.ResumesAt != endsAt {
			t.Errorf("game = %+v", game)
		}
		w.pass(time.Hour)
		w.wantStatus(model.GameRunning)
	})
}

func TestResumeEndsATimeOfPeaceEarly(t *testing.T) {
	// Two windows that touch are one time of peace, and another follows later.
	schedule := func(config *model.Config) {
		peaces(config, time.Hour, 2*time.Hour, 2*time.Hour, 3*time.Hour, 5*time.Hour, 6*time.Hour)
	}
	inClock(t, schedule, func(t *testing.T, w clockWorld) {
		began := time.Now()
		w.start()
		w.passUntil(began.Add(90 * time.Minute))
		game := w.wantStatus(model.GamePaused)
		if *game.ResumesAt != model.ToUnixMs(began.Add(3*time.Hour)) || *game.NextPeaceAt != model.ToUnixMs(began.Add(5*time.Hour)) {
			t.Errorf("game = %+v", game)
		}

		game = w.mustResume()
		if game.Status != model.GameRunning || *game.NextPeaceAt != model.ToUnixMs(began.Add(5*time.Hour)) || *game.NextFlagResetAt != at(resetEvery) {
			t.Errorf("resumed game = %+v", game)
		}
		w.join("ana", "lib")
		w.leave("ana")
		w.passUntil(began.Add(4 * time.Hour))
		w.wantStatus(model.GameRunning)
		w.passUntil(began.Add(5 * time.Hour))
		w.wantStatus(model.GamePaused)
	})
}

// What is scheduled beyond the end of a skipped time of peace still applies,
// whether it is added after it or the skipped one is made longer.
func TestPeaceScheduledAfterAnEarlyResume(t *testing.T) {
	tests := map[string][]time.Duration{
		"another that follows": {-time.Hour, time.Hour, time.Hour, 3 * time.Hour},
		"the same one, longer": {-time.Hour, 3 * time.Hour},
	}
	for name, changed := range tests {
		t.Run(name, func(t *testing.T) {
			inClock(t, func(config *model.Config) { peaces(config, -time.Hour, time.Hour) }, func(t *testing.T, w clockWorld) {
				skippedUntil, ends := time.Now().Add(time.Hour), at(3*time.Hour)
				w.start()
				w.mustResume()

				peaces(&w.settings.config, changed...)
				game := w.clock.SettingsChanged()
				if game.Status != model.GameRunning || *game.NextPeaceAt != model.ToUnixMs(skippedUntil) {
					t.Fatalf("game = %+v", game)
				}
				w.passUntil(skippedUntil)
				if game := w.wantStatus(model.GamePaused); *game.ResumesAt != ends {
					t.Errorf("game = %+v", game)
				}
			})
		})
	}
}

func TestPauseByHandOutlastsATimeOfPeace(t *testing.T) {
	inClock(t, func(config *model.Config) { peaces(config, time.Hour, 2*time.Hour) }, func(t *testing.T, w clockWorld) {
		began := time.Now()
		w.start()
		w.pass(30 * time.Minute)
		w.mustPause()
		w.passUntil(began.Add(90 * time.Minute))
		if game := w.wantStatus(model.GamePaused); *game.PauseKind != model.PauseManual || game.ResumesAt != nil {
			t.Errorf("game = %+v", game)
		}
		w.wantRefusal("ana", "lib", model.ScanPaused, nil)
		w.passUntil(began.Add(3 * time.Hour))
		w.wantStatus(model.GamePaused)
		w.mustResume()
		w.wantStatus(model.GameRunning)
	})
}

func TestResumeByHandDuringATimeOfPeace(t *testing.T) {
	inClock(t, func(config *model.Config) { peaces(config, time.Hour, 2*time.Hour) }, func(t *testing.T, w clockWorld) {
		w.start()
		w.mustPause()
		w.pass(90 * time.Minute)
		w.mustResume()
		w.pass(time.Minute)
		w.wantStatus(model.GameRunning)
	})
}

func TestGameEnd(t *testing.T) {
	schedule := func(config *model.Config) {
		shortlyCut(config)
		endsIn(config, time.Hour)
	}
	inClock(t, schedule, func(t *testing.T, w clockWorld) {
		ends := time.Now().Add(time.Hour)
		game := w.start()
		if *game.EndsAt != model.ToUnixMs(ends) || *game.FightsBlockedAt != model.ToUnixMs(ends.Add(-shortCutoff)) {
			t.Errorf("game = %+v", game)
		}
		w.capture("ana", "lib")
		w.passUntil(ends.Add(-shortCutoff - time.Second))
		w.join("bo", "hall")
		w.pass(time.Second)
		w.wantRefusal("cy", "lib", model.ScanClosingSoon, nil)
		w.wire.take()

		w.passUntil(ends)
		published := w.wire.take()
		game = w.wantStatus(model.GameEnded)
		if game != (model.Game{Status: model.GameEnded, EndsAt: game.EndsAt}) || *game.EndsAt != model.ToUnixMs(ends) {
			t.Errorf("ended game = %+v", game)
		}
		if result := w.lastResult("bo", model.OutcomeCancelled); *result.CancelReason != model.CancelGameEnd {
			t.Errorf("fight = %+v", result)
		}
		if got := resets(published); len(got) != 0 {
			t.Errorf("the end reset the map: %v", got)
		}
		final := w.score("ana")
		w.wantRefusal("cy", "lib", model.ScanEnded, nil)
		for what, action := range map[string]func() (model.Game, error){"starting": w.clock.Start, "pausing": w.clock.Pause, "resuming": w.clock.Resume} {
			_, err := action()
			wantCode(t, what+" an ended game", err, model.ErrInvalidState)
		}
		w.pass(24 * time.Hour)
		if w.score("ana") != final || w.holder("lib") != "ana" {
			t.Errorf("a day later: score %d, want %d; holder %q", w.score("ana"), final, w.holder("lib"))
		}
	})
}

func TestEndByHandAndReopen(t *testing.T) {
	inClock(t, nil, func(t *testing.T, w clockWorld) {
		w.start()
		w.capture("ana", "lib")
		w.pass(time.Minute)

		endsIn(&w.settings.config, 0)
		if game := w.clock.SettingsChanged(); game.Status != model.GameEnded {
			t.Fatalf("game = %+v", game)
		}
		if score := w.score("ana"); score != 110 {
			t.Errorf("score at the end = %d, want 110", score)
		}
		w.pass(time.Hour)

		w.settings.config.Schedule.GameEndAt = nil
		game := w.clock.SettingsChanged()
		if game.Status != model.GameRunning || *game.NextFlagResetAt != at(resetEvery) {
			t.Fatalf("reopened game = %+v", game)
		}
		if w.score("ana") != 110 || w.holder("lib") != "ana" {
			t.Errorf("score = %d, holder = %q", w.score("ana"), w.holder("lib"))
		}
		// The flag is 62 minutes old a minute on, so at its floor of 2 a minute.
		w.pass(time.Minute)
		w.clock.SettingsChanged()
		if score := w.score("ana"); score != 112 {
			t.Errorf("score a minute after reopening = %d, want 112", score)
		}

		endsIn(&w.settings.config, 0)
		w.clock.SettingsChanged()
		endsIn(&w.settings.config, time.Hour)
		if game := w.clock.SettingsChanged(); game.Status != model.GameRunning {
			t.Errorf("game with its end moved later = %+v", game)
		}
	})
}

func TestStartAfterTheEnd(t *testing.T) {
	inClock(t, func(config *model.Config) { endsIn(config, -time.Minute) }, func(t *testing.T, w clockWorld) {
		_, err := w.clock.Start()
		wantCode(t, "starting after the end", err, model.ErrInvalidState)
		w.wantStatus(model.GameNotStarted)
	})
}

func TestEndDuringATimeOfPeace(t *testing.T) {
	schedule := func(config *model.Config) {
		peaces(config, time.Hour, 3*time.Hour)
		endsIn(config, 2*time.Hour)
	}
	inClock(t, schedule, func(t *testing.T, w clockWorld) {
		began := time.Now()
		w.start()
		// Fights would not reopen after this time of peace.
		w.passUntil(began.Add(58 * time.Minute))
		w.wantRefusal("ana", "lib", model.ScanClosingSoon, nil)
		w.passUntil(began.Add(2 * time.Hour))
		w.wantStatus(model.GameEnded)
	})
}

func TestSettingsChanged(t *testing.T) {
	inClock(t, nil, func(t *testing.T, w clockWorld) {
		w.start()
		w.capture("ana", "lib")
		w.pass(time.Minute)

		// What was earned is paid at the old rate.
		w.settings.config.Scoring.PassivePointsPerMinute = 60
		w.wire.take()
		w.clock.SettingsChanged()
		if score := w.score("ana"); score != 110 {
			t.Errorf("score = %d, want 110", score)
		}
		if updates := payloads[model.Game](w.wire.take(), "all"); len(updates) != 1 {
			t.Errorf("game updates = %+v", updates)
		}
		w.pass(time.Minute)
		w.clock.SettingsChanged()
		if score := w.score("ana"); score != 170 {
			t.Errorf("score = %d, want 170", score)
		}

		// An unchanged interval keeps the next reset, a changed one counts from now.
		next := *w.clock.Game().NextFlagResetAt
		if game := w.clock.SettingsChanged(); *game.NextFlagResetAt != next {
			t.Errorf("next reset = %s", show(game.NextFlagResetAt))
		}
		w.settings.config.Rounds.FlagResetIntervalMs = model.ToMillis(15 * time.Minute)
		if game := w.clock.SettingsChanged(); *game.NextFlagResetAt != at(15*time.Minute) {
			t.Errorf("next reset = %s", show(game.NextFlagResetAt))
		}
		w.wire.take()
		w.pass(15 * time.Minute)
		if got := resets(w.wire.take()); !slices.Equal(got, []string{"flag_reset"}) {
			t.Errorf("resets = %v", got)
		}

		// A time of peace that is added is on at once, and one removed is over.
		w.join("bo", "hall")
		peaces(&w.settings.config, -time.Minute, 10*time.Minute)
		if game := w.clock.SettingsChanged(); game.Status != model.GamePaused || *game.ResumesAt != at(10*time.Minute) {
			t.Errorf("game = %+v", game)
		}
		w.lastResult("bo", model.OutcomeCancelled)
		peaces(&w.settings.config, -time.Minute, 20*time.Minute)
		if game := w.clock.SettingsChanged(); *game.ResumesAt != at(20*time.Minute) {
			t.Errorf("game with a longer time of peace = %+v", game)
		}
		w.wire.take()
		peaces(&w.settings.config)
		if game := w.clock.SettingsChanged(); game.Status != model.GameRunning {
			t.Errorf("game = %+v", game)
		}
		if got := resets(w.wire.take()); !slices.Equal(got, []string{"resume"}) {
			t.Errorf("resets = %v", got)
		}
	})
}

func TestRefusalDoesNotWaitForTheTimer(t *testing.T) {
	schedule := func(config *model.Config) {
		peaces(config, time.Hour, 2*time.Hour)
		endsIn(config, 3*time.Hour)
	}
	inClock(t, schedule, func(t *testing.T, w clockWorld) {
		w.start()
		now := time.Now()
		peaceEnds := at(2 * time.Hour)
		for _, test := range []struct {
			after   time.Duration
			outcome model.ScanOutcome
			retryAt *model.UnixMs
		}{
			{30 * time.Minute, "", nil},
			{58 * time.Minute, model.ScanClosingSoon, &peaceEnds},
			{time.Hour, model.ScanPaused, &peaceEnds},
			{3 * time.Hour, model.ScanEnded, nil},
		} {
			outcome, retryAt, refused := w.clock.Refusal(now.Add(test.after))
			if outcome != test.outcome || refused != (test.outcome != "") || !same(retryAt, test.retryAt) {
				t.Errorf("after %v: %s, retry %s, %v", test.after, outcome, show(retryAt), refused)
			}
		}
	})
}

func TestRestore(t *testing.T) {
	// ana took the flag of the library an hour before the game was saved, and has
	// been paid up to then.
	saved := func(record model.GameRecord) model.State {
		return model.State{
			Game:    record,
			Players: []model.PlayerRecord{{ID: "ana", Score: 500}},
			Flags: []model.FlagRecord{{
				POIID: "lib", HolderID: "ana", TimeMs: 5000,
				CapturedAt: at(-2 * time.Hour), PassivePaidUntil: at(-time.Hour),
			}},
			Cooldowns: []model.CooldownRecord{{PlayerID: "bo", POIID: "hall", EndsAt: at(time.Minute)}},
			Fights:    []model.FightRecord{{PlayerID: "ana", Outcome: model.OutcomeWon}},
		}
	}
	manual, scheduled := model.PauseManual, model.PauseScheduled

	tests := []struct {
		name   string
		record func() model.GameRecord
		config func(*model.Config)
		want   model.GameStatus
		holder model.PlayerID
		resets []string
	}{
		{
			name: "running", want: model.GameRunning, holder: "ana",
			record: func() model.GameRecord {
				return model.GameRecord{Status: model.GameRunning, NextFlagResetAt: new(at(time.Hour))}
			},
		},
		{
			name: "a flag reset that fell due meanwhile", want: model.GameRunning, resets: []string{"flag_reset"},
			record: func() model.GameRecord {
				return model.GameRecord{Status: model.GameRunning, NextFlagResetAt: new(at(-3 * time.Hour))}
			},
		},
		{
			name: "paused by hand", want: model.GamePaused, holder: "ana",
			record: func() model.GameRecord { return model.GameRecord{Status: model.GamePaused, PauseKind: &manual} },
		},
		{
			name: "in a time of peace", want: model.GamePaused, holder: "ana",
			config: func(config *model.Config) { peaces(config, -time.Hour, time.Hour) },
			record: func() model.GameRecord { return model.GameRecord{Status: model.GamePaused, PauseKind: &scheduled} },
		},
		{
			name: "a time of peace that ended meanwhile", want: model.GameRunning, resets: []string{"resume"},
			config: func(config *model.Config) { peaces(config, -2*time.Hour, -time.Hour) },
			record: func() model.GameRecord { return model.GameRecord{Status: model.GamePaused, PauseKind: &scheduled} },
		},
		{
			name: "a time of peace that began meanwhile", want: model.GamePaused, holder: "ana",
			config: func(config *model.Config) { peaces(config, -time.Minute, time.Hour) },
			record: func() model.GameRecord { return model.GameRecord{Status: model.GameRunning} },
		},
		{
			name: "a time of peace resumed early", want: model.GameRunning, holder: "ana",
			config: func(config *model.Config) { peaces(config, -time.Hour, time.Hour) },
			record: func() model.GameRecord {
				return model.GameRecord{Status: model.GameRunning, PeaceSkippedUntil: new(at(time.Hour))}
			},
		},
		{
			name: "an end that passed meanwhile", want: model.GameEnded, holder: "ana",
			config: func(config *model.Config) { endsIn(config, -time.Minute) },
			record: func() model.GameRecord { return model.GameRecord{Status: model.GameRunning} },
		},
		{
			name: "an end removed meanwhile", want: model.GameRunning, holder: "ana",
			record: func() model.GameRecord { return model.GameRecord{Status: model.GameEnded} },
		},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				// The settings come first: newWorld reads them.
				w := newWorld(t)
				if test.config != nil {
					test.config(&w.settings.config)
				}
				clock := NewClock(w.rounds.deps, w.wire, saved(test.record()))
				defer clock.Close()
				w.rounds = clock.Rounds()
				restored := clockWorld{w, clock}

				restored.wantStatus(test.want)
				if got := resets(w.wire.take()); !slices.Equal(got, test.resets) {
					t.Errorf("resets = %v, want %v", got, test.resets)
				}
				if holder := restored.holder("lib"); holder != test.holder {
					t.Errorf("holder = %q, want %q", holder, test.holder)
				}
				// The time the server was down earns nothing.
				if score := w.score("ana"); score != 500 {
					t.Errorf("score = %d, want 500", score)
				}
				if history := w.rounds.History(); len(history) != 1 {
					t.Errorf("history = %+v", history)
				}
				// A flag that is held in a running game earns again from now: it is old
				// enough for the floor of 2 a minute.
				w.pass(time.Minute)
				want := 500
				if test.want == model.GameRunning && test.holder != "" {
					want = 502
				}
				if score := w.score("ana"); score != want {
					t.Errorf("score a minute later = %d, want %d", score, want)
				}
			})
		})
	}
}

func TestRecordRestoresTheGame(t *testing.T) {
	schedule := func(config *model.Config) { peaces(config, time.Hour, 2*time.Hour) }
	inClock(t, schedule, func(t *testing.T, w clockWorld) {
		w.start()
		w.pass(90 * time.Minute)
		w.mustResume()
		game, record := w.clock.Game(), w.clock.Record()

		restored := NewClock(w.rounds.deps, w.wire, model.State{Game: record})
		defer restored.Close()
		got := restored.Game()
		if got.Status != game.Status || *got.NextFlagResetAt != *game.NextFlagResetAt {
			t.Errorf("restored %+v, want %+v", got, game)
		}
	})
}
