package game

import (
	"encoding/json"
	"maps"
	"slices"
	"testing"

	"BoothBait/internal/model"
)

func (w *world) stats(player model.PlayerID) (stats model.PlayerStats) {
	w.rounds.WithLedger(func(l *Ledger) { stats = l.Stats(player) })
	return stats
}

func TestStatsCountAnswersAndTheBestStreak(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.fight("hall", "ana")
		w.hit("ana", 2)
		w.pass(pace)
		w.answer("ana", false)
		w.hit("ana", 3)
		// A missed question counts too, and ends the streak.
		w.pass(questionTime)
		w.hit("ana", 1)

		stats := w.stats("ana")
		if stats.AnswersTotal != 8 || stats.AnswersRight != 6 || stats.BestStreak != 3 {
			t.Errorf("stats = %+v, want 6 of 8 right and a best streak of 3", stats)
		}
		if !slices.Equal(stats.BossesFought, []model.BossID{"pycharm"}) {
			t.Errorf("bosses fought = %v", stats.BossesFought)
		}
		// A streak does not carry from one fight to the next.
		w.leave("ana")
		w.pass(cooldown)
		w.fight("hall", "ana")
		w.hit("ana", 2)
		if best := w.stats("ana").BestStreak; best != 3 {
			t.Errorf("best streak = %d, want 3", best)
		}
	})
}

func TestStatsCountBossesWinsAndFlags(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.fight("lib", "ana")
		w.kill("ana")
		w.fight("booth", "ana")
		w.kill("ana")
		w.fight("hall", "ana")
		w.die("ana")

		ana := w.stats("ana")
		if !slices.Equal(ana.BossesFought, []model.BossID{"clion", "pycharm"}) {
			t.Errorf("bosses fought = %v, want clion then pycharm, once each", ana.BossesFought)
		}
		// The booth has no flag, but the win still counts.
		if !maps.Equal(ana.BossWins, map[model.BossID]int{"clion": 2}) || ana.FlagsCaptured != 1 || ana.FlagsLost != 0 {
			t.Errorf("ana = %+v", ana)
		}

		// Bo takes Ana's flag with a faster fight.
		w.fight("lib", "bo")
		for range killingChain {
			w.pass(pace / 2)
			w.answer("bo", true)
		}
		if bo, ana := w.stats("bo"), w.stats("ana"); bo.FlagsCaptured != 1 || bo.BossWins["clion"] != 1 || ana.FlagsLost != 1 {
			t.Errorf("after the steal: bo %+v, ana %+v", bo, ana)
		}

		// A slower winner takes nothing.
		w.pass(cooldown)
		w.fight("lib", "cy")
		w.pass(pace)
		w.answer("cy", false)
		w.kill("cy")
		if cy, bo := w.stats("cy"), w.stats("bo"); cy.FlagsCaptured != 0 || cy.BossWins["clion"] != 1 || bo.FlagsLost != 0 {
			t.Errorf("after a slower win: cy %+v, bo %+v", cy, bo)
		}
	})
}

func TestStatsIgnoreAFightCancelledBeforeItStarted(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.join("ana", "lib")
		w.rounds.Cancel(model.CancelPause, nil)
		if stats := w.stats("ana"); len(stats.BossesFought) != 0 || stats.AnswersTotal != 0 {
			t.Errorf("stats = %+v", stats)
		}
		// Once the round has started, the boss counts as fought.
		w.fight("hall", "bo")
		w.rounds.Cancel(model.CancelPause, nil)
		if fought := w.stats("bo").BossesFought; !slices.Equal(fought, []model.BossID{"pycharm"}) {
			t.Errorf("bosses fought = %v", fought)
		}
	})
}

func TestStatsSurviveAFlagResetAndGoWithAWipe(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.fight("lib", "ana")
		w.kill("ana")
		w.rounds.WithLedger((*Ledger).Clear)
		if stats := w.stats("ana"); stats.FlagsCaptured != 1 || stats.FlagsLost != 0 {
			t.Errorf("after a flag reset: %+v, want the capture kept and no flag lost", stats)
		}
		w.rounds.Wipe()
		if stats := w.stats("ana"); stats.FlagsCaptured != 0 || len(stats.BossWins) != 0 || len(stats.BossesFought) != 0 {
			t.Errorf("after a wipe: %+v", stats)
		}
	})
}

func TestStatsComeBackFromTheSave(t *testing.T) {
	saved := model.PlayerStats{BossWins: map[model.BossID]int{"clion": 2}, BossesFought: []model.BossID{"clion"}, FlagsCaptured: 1, AnswersRight: 9, AnswersTotal: 10, BestStreak: 9}
	ledger := NewLedger([]model.PlayerRecord{{ID: "ana", Score: 100, Stats: saved}}, nil, nil)
	ledger.countWin("ana", "pycharm")
	if saved.BossWins["pycharm"] != 0 {
		t.Error("the ledger changed the saved stats")
	}
	all := ledger.AllStats()
	if got := all["ana"]; got.BossWins["clion"] != 2 || got.BossWins["pycharm"] != 1 || got.AnswersTotal != 10 {
		t.Errorf("stats = %+v", got)
	}
}

func TestEmptyStatsAreNeverNull(t *testing.T) {
	body, err := json.Marshal(NewLedger(nil, nil, nil).Stats("nobody"))
	if err != nil {
		t.Fatal(err)
	}
	want := `{"bossWins":{},"bossesFought":[],"flagsCaptured":0,"flagsLost":0,"answersRight":0,"answersTotal":0,"bestStreak":0}`
	if string(body) != want {
		t.Errorf("empty stats = %s, want %s", body, want)
	}
}
