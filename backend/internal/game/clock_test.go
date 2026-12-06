package game

import (
	"context"
	"slices"
	"sync"
	"testing"
	"time"

	"BoothBait/internal/model"
)

// The games of these tests have the default settings: a flag reset every 2 hours,
// no fights in the last 3 minutes before a time of peace or the end, and flags
// that earn 10 points a minute, 1 less every 5 minutes, and at least 2.
const resetEvery = 2 * time.Hour

func TestNewGameHasNotStarted(t *testing.T) {
	inClock(t, nil, func(t *testing.T, w clockWorld) {
		if game := w.clock.Game(); game != (model.Game{Status: model.GameNotStarted}) {
			t.Errorf("game = %+v", game)
		}
		w.wantRefusal("ana", "lib", model.ScanNotStarted, nil)
		for what, action := range map[string]func() (model.Game, error){"pausing": w.clock.Pause, "resuming": w.clock.Resume} {
			_, err := action()
			wantCode(t, what, err, model.ErrInvalidState)
		}
		w.wire.take()
		w.pass(24 * time.Hour)
		if published := w.wire.take(); len(published) != 0 {
			t.Errorf("published = %v", lines(published))
		}
	})
}

func TestStart(t *testing.T) {
	inClock(t, nil, func(t *testing.T, w clockWorld) {
		w.wire.take()
		game := w.start()
		if game.Status != model.GameRunning || game.PauseKind != nil || *game.NextFlagResetAt != at(resetEvery) ||
			game.EndsAt != nil || game.NextPeaceAt != nil || game.FightsBlockedAt != nil || game.ResumesAt != nil {
			t.Errorf("game = %+v", game)
		}
		published := w.wire.take()
		if got := lines(published); !slices.Equal(got, []string{"all game.updated", "refresh tablets", "refresh displays"}) {
			t.Errorf("published = %v", got)
		}
		w.join("ana", "lib")
		_, err := w.clock.Start()
		wantCode(t, "starting twice", err, model.ErrInvalidState)
	})
}

func TestPauseAndResume(t *testing.T) {
	inClock(t, nil, func(t *testing.T, w clockWorld) {
		w.start()
		w.capture("ana", "lib")
		w.pass(3*time.Minute - joinWindow)
		w.fight("hall", "bo")
		w.wire.take()

		game := w.mustPause()
		if game.Status != model.GamePaused || *game.PauseKind != model.PauseManual || game.ResumesAt != nil ||
			game.NextFlagResetAt != nil || game.FightsBlockedAt != nil {
			t.Errorf("paused game = %+v", game)
		}
		if result := w.lastResult("bo", model.OutcomeCancelled); *result.CancelReason != model.CancelPause {
			t.Errorf("fight = %+v", result)
		}
		// 100 for the capture and 10 a minute for 3 minutes.
		if score := w.score("ana"); score != 130 {
			t.Errorf("score = %d, want 130", score)
		}
		published := w.wire.take()
		if updates := payloads[model.Game](published, "all"); len(updates) != 1 || updates[0].Status != model.GamePaused {
			t.Errorf("game updates = %+v", updates)
		}
		if !slices.Contains(lines(published), "refresh player:ana") {
			t.Errorf("the paid player was not refreshed: %v", lines(published))
		}
		w.wantRefusal("cy", "lib", model.ScanPaused, nil)
		_, err := w.clock.Pause()
		wantCode(t, "pausing twice", err, model.ErrInvalidState)

		// A pause earns nothing, and the map stays until it is over.
		w.pass(5 * time.Hour)
		if score := w.score("ana"); score != 130 || w.holder("lib") != "ana" {
			t.Errorf("after the pause: score %d, holder %q", score, w.holder("lib"))
		}
		w.wire.take()
		game = w.mustResume()
		if game.Status != model.GameRunning || *game.NextFlagResetAt != at(resetEvery) {
			t.Errorf("resumed game = %+v", game)
		}
		published = w.wire.take()
		if got := resets(published); !slices.Equal(got, []string{"resume"}) {
			t.Errorf("resets = %v", got)
		}
		if w.holder("lib") != "" || w.score("ana") != 130 {
			t.Errorf("after resuming: holder %q, score %d", w.holder("lib"), w.score("ana"))
		}
		w.join("ana", "lib") // no cooldown is left
		_, err = w.clock.Resume()
		wantCode(t, "resuming twice", err, model.ErrInvalidState)
	})
}

func TestPassivePointsWhileRunning(t *testing.T) {
	inClock(t, nil, func(t *testing.T, w clockWorld) {
		w.start()
		w.capture("ana", "lib")
		w.wire.take()
		w.pass(time.Minute)
		// Paid every 10 seconds, so all but the last few have been.
		if score := w.score("ana"); score < 108 || score > 110 {
			t.Errorf("score after a minute = %d, want 100 and up to 10 passive", score)
		}
		if got := lines(w.wire.take()); !slices.Contains(got, "refresh player:ana") || !slices.Contains(got, "refresh displays") {
			t.Errorf("published = %v", got)
		}
		w.pass(9 * time.Minute)
		if score := w.score("ana"); score < 193 || score > 195 {
			t.Errorf("score after 10 minutes = %d, want 100, 5 minutes of 10 and 5 of 9", score)
		}
	})
}

func TestFlagReset(t *testing.T) {
	inClock(t, nil, func(t *testing.T, w clockWorld) {
		w.start()
		first := time.Now().Add(resetEvery)
		w.capture("ana", "lib")
		w.passUntil(first.Add(-joinWindow - time.Second))
		w.fight("hall", "bo")
		w.wire.take()

		w.passUntil(first)
		published := w.wire.take()
		if result := w.lastResult("bo", model.OutcomeCancelled); *result.CancelReason != model.CancelFlagReset || result.CooldownEndsAt != nil {
			t.Errorf("fight = %+v", result)
		}
		if got := resets(published); !slices.Equal(got, []string{"flag_reset"}) {
			t.Errorf("resets = %v", got)
		}
		game := w.wantStatus(model.GameRunning)
		if *game.NextFlagResetAt != model.ToUnixMs(first.Add(resetEvery)) {
			t.Errorf("next reset = %s", show(game.NextFlagResetAt))
		}
		// 40 minutes bring the rate to its floor of 2: 10+9+...+3 times 5 minutes is
		// 260, and then 2 a minute for just under 80 minutes.
		score := w.score("ana")
		if score < 100+260+158 || score > 100+260+160 || w.holder("lib") != "" {
			t.Errorf("score = %d, holder = %q", score, w.holder("lib"))
		}
		w.join("ana", "lib")

		w.pass(time.Hour)
		if w.score("ana") > score+1 {
			t.Errorf("a removed flag still earns: %d", w.score("ana"))
		}
		w.wire.take()
		w.passUntil(first.Add(resetEvery))
		if got := resets(w.wire.take()); !slices.Equal(got, []string{"flag_reset"}) {
			t.Errorf("resets after another interval = %v", got)
		}
	})
}

func TestResetMap(t *testing.T) {
	inClock(t, nil, func(t *testing.T, w clockWorld) {
		w.start()
		w.capture("ana", "lib")
		w.pass(time.Minute - joinWindow)
		w.fight("hall", "bo")
		w.wire.take()

		game := w.clock.ResetMap()
		if game.Status != model.GameRunning || *game.NextFlagResetAt != at(resetEvery) {
			t.Errorf("game = %+v", game)
		}
		if result := w.lastResult("bo", model.OutcomeCancelled); *result.CancelReason != model.CancelMapReset {
			t.Errorf("fight = %+v", result)
		}
		if got := resets(w.wire.take()); !slices.Equal(got, []string{"reset_map"}) {
			t.Errorf("resets = %v", got)
		}
		if w.score("ana") != 110 || w.holder("lib") != "" {
			t.Errorf("score = %d, holder = %q", w.score("ana"), w.holder("lib"))
		}

		// While paused, the flags were paid when the pause began.
		w.capture("ana", "lib")
		w.mustPause()
		paused := w.score("ana")
		w.pass(time.Hour)
		if game := w.clock.ResetMap(); game.Status != model.GamePaused || game.NextFlagResetAt != nil {
			t.Errorf("game = %+v", game)
		}
		if w.score("ana") != paused || w.holder("lib") != "" {
			t.Errorf("score = %d, want %d; holder = %q", w.score("ana"), paused, w.holder("lib"))
		}
	})
}

func TestResetCooldowns(t *testing.T) {
	inClock(t, nil, func(t *testing.T, w clockWorld) {
		w.start()
		w.capture("ana", "lib")
		w.fight("hall", "bo")
		w.die("bo")
		w.fight("lib", "cy")
		w.wire.take()
		if got := w.scan("bo", "hall"); got.Outcome != model.ScanCooldown {
			t.Fatalf("before: scan = %s, want a cooldown", got.Outcome)
		}

		if game := w.clock.ResetCooldowns(); game.Status != model.GameRunning {
			t.Errorf("game = %+v", game)
		}
		// The players with a cooldown get a new snapshot, and nothing is announced.
		if got := lines(w.wire.take()); !slices.Equal(got, []string{"refresh player:ana", "refresh player:bo"}) {
			t.Errorf("published = %v", got)
		}
		// The flag, the points and the fight that is on stay.
		if w.holder("lib") != "ana" || w.score("ana") == 0 {
			t.Errorf("holder = %q, score = %d", w.holder("lib"), w.score("ana"))
		}
		if round, _ := w.current("cy"); round.Status != model.RoundRunning {
			t.Errorf("cy's round = %+v", round)
		}
		w.join("bo", "hall")
	})
}

func TestWipeStartsOver(t *testing.T) {
	inClock(t, nil, func(t *testing.T, w clockWorld) {
		w.start()
		w.capture("ana", "lib")
		w.fight("hall", "bo")
		w.mustPause()
		w.mustResume()
		w.fight("hall", "bo")
		w.wire.take()

		if game := w.clock.Wipe(); game != (model.Game{Status: model.GameNotStarted}) {
			t.Errorf("game = %+v", game)
		}
		if got := resets(w.wire.take()); !slices.Equal(got, []string{"wipe"}) {
			t.Errorf("resets = %v", got)
		}
		if record := w.clock.Record(); record != (model.GameRecord{Status: model.GameNotStarted}) {
			t.Errorf("record = %+v", record)
		}
		if w.score("ana") != 0 || len(w.rounds.History()) != 0 {
			t.Errorf("score = %d, history = %v", w.score("ana"), w.rounds.History())
		}
		w.start()
		w.join("ana", "lib")
	})
}

func TestCloseStopsTheClock(t *testing.T) {
	inClock(t, nil, func(t *testing.T, w clockWorld) {
		w.start()
		w.clock.Close()
		w.wire.take()
		w.pass(5 * time.Hour)
		if published := w.wire.take(); len(published) != 0 {
			t.Errorf("published after Close = %v", lines(published))
		}
	})
}

// Run with -race: players scan and answer while an admin pauses, resumes and
// resets, on the real clock. Nothing may deadlock.
func TestAdminAndPlayersAtOnce(t *testing.T) {
	w := newClockWorld(t, model.State{}, func(config *model.Config) {
		config.Rounds.JoinWindowMs = 1
		config.Rounds.QuestionTimeMs = 5
		config.Rounds.FlagResetIntervalMs = 7
		config.Rounds.CooldownMs = 0
	})
	w.start()

	done := make(chan struct{})
	var players sync.WaitGroup
	for _, player := range []model.PlayerID{"ana", "bo", "cy"} {
		players.Go(func() {
			for {
				select {
				case <-done:
					return
				default:
				}
				_, _ = w.rounds.Scan(context.Background(), &player, "code:lib")
				w.answerQuietly(player)
				w.clock.Game()
				time.Sleep(100 * time.Microsecond)
			}
		})
	}
	for range 50 {
		_, _ = w.clock.Pause()
		_, _ = w.clock.Resume()
		w.clock.ResetMap()
		w.clock.SettingsChanged()
		time.Sleep(time.Millisecond)
	}
	w.mustPause()
	if rounds, _ := w.rounds.Open(); len(rounds) != 0 {
		t.Errorf("rounds open during a pause: %+v", rounds)
	}
	close(done)
	players.Wait()
}
