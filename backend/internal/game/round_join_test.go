package game

import (
	"context"
	"slices"
	"testing"
	"time"

	"BoothBait/internal/model"
)

func TestScanAnswers(t *testing.T) {
	retryAt := model.UnixMs(1_900_000_000_000)
	refusedByGame := func(outcome model.ScanOutcome, retryAt *model.UnixMs) func(*world) {
		return func(w *world) { w.gate.outcome, w.gate.retryAt = outcome, retryAt }
	}
	tests := []struct {
		name  string
		setup func(w *world)
		poi   model.POIID
		want  model.ScanOutcome
		// inRound is the POI of the round the answer names.
		inRound model.POIID
		retryAt *model.UnixMs
	}{
		{name: "a free POI", poi: "lib", want: model.ScanJoined, inRound: "lib"},
		{
			name: "a forming round", poi: "lib", want: model.ScanJoined, inRound: "lib",
			setup: func(w *world) { w.join("bo", "lib") },
		},
		{
			name: "the round they are in", poi: "lib", want: model.ScanJoined, inRound: "lib",
			setup: func(w *world) { w.fight("lib", "ana") },
		},
		{
			name: "a fight elsewhere", poi: "lib", want: model.ScanAlreadyFighting, inRound: "hall",
			setup: func(w *world) { w.join("ana", "hall") },
		},
		{name: "not started", setup: refusedByGame(model.ScanNotStarted, nil), poi: "lib", want: model.ScanNotStarted},
		{name: "paused", setup: refusedByGame(model.ScanPaused, &retryAt), poi: "lib", want: model.ScanPaused, retryAt: &retryAt},
		{name: "ended", setup: refusedByGame(model.ScanEnded, nil), poi: "lib", want: model.ScanEnded},
		{name: "closing soon", setup: refusedByGame(model.ScanClosingSoon, &retryAt), poi: "lib", want: model.ScanClosingSoon, retryAt: &retryAt},
		{name: "no boss", poi: "bare", want: model.ScanUnavailable},
		{name: "a boss without questions", poi: "mute", want: model.ScanUnavailable},
		{
			name: "their own flag", poi: "lib", want: model.ScanHolder,
			setup: func(w *world) { w.fight("lib", "ana"); w.kill("ana") },
		},
		{
			name: "a round running", poi: "lib", want: model.ScanRoundRunning,
			setup: func(w *world) { w.fight("lib", "bo") },
		},
		{
			name: "a full round", poi: "lib", want: model.ScanRoundFull,
			setup: func(w *world) {
				for _, player := range []model.PlayerID{"bo", "cy", "dee", "eve", "fay"} {
					w.join(player, "lib")
				}
			},
		},
		// The first answer of the table in docs/API.md that applies is given.
		{
			name: "the game before the POI", poi: "bare", want: model.ScanPaused,
			setup: refusedByGame(model.ScanPaused, nil),
		},
		{
			name: "their fight before the game", poi: "lib", want: model.ScanJoined, inRound: "lib",
			setup: func(w *world) { w.join("ana", "lib"); w.gate.outcome = model.ScanPaused },
		},
		{
			name: "their flag before a running round", poi: "lib", want: model.ScanHolder,
			setup: func(w *world) { w.fight("lib", "ana"); w.kill("ana"); w.fight("lib", "bo") },
		},
		{
			name: "their cooldown before a running round", poi: "lib", want: model.ScanCooldown,
			setup: func(w *world) { w.fight("lib", "ana"); w.die("ana"); w.fight("lib", "bo") },
		},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			inWorld(t, func(t *testing.T, w *world) {
				if test.setup != nil {
					test.setup(w)
				}
				result := w.scan("ana", test.poi)
				if result.Outcome != test.want {
					t.Fatalf("outcome = %s, want %s", result.Outcome, test.want)
				}
				if result.POI.ID != test.poi || result.ServerTime != model.ToUnixMs(time.Now()) {
					t.Errorf("result = %+v", result)
				}
				switch {
				case test.inRound == "" && result.Round != nil:
					t.Errorf("round = %+v, want none", result.Round)
				case test.inRound != "" && (result.Round == nil || result.Round.POIID != test.inRound):
					t.Errorf("round = %+v, want one at %s", result.Round, test.inRound)
				}
				// TestCooldownAnswer checks when a cooldown ends.
				if got, want := result.RetryAt, test.retryAt; test.want != model.ScanCooldown && ((got == nil) != (want == nil) || got != nil && *got != *want) {
					t.Errorf("retryAt = %v, want %v", got, want)
				}
			})
		})
	}
}

func TestCooldownAnswer(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.fight("lib", "ana")
		died := w.die("ana")

		result := w.scan("ana", "lib")
		if result.Outcome != model.ScanCooldown || result.RetryAt == nil || *result.RetryAt != *died.CooldownEndsAt {
			t.Fatalf("result = %+v, want a cooldown until %v", result, *died.CooldownEndsAt)
		}
		if w.scan("ana", "hall").Outcome != model.ScanJoined {
			t.Error("the cooldown closes other POIs")
		}
		w.leave("ana")

		w.pass(cooldown)
		w.join("ana", "lib")
	})
}

func TestScanWithoutAccount(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		for poi, want := range map[model.POIID]model.ScanOutcome{"booth": model.ScanRegister, "lib": model.ScanGoToBooth} {
			result, err := w.rounds.Scan(context.Background(), nil, "code:"+string(poi))
			if err != nil || result.Outcome != want || result.Round != nil {
				t.Errorf("Scan(%s) = %+v, %v, want %s", poi, result, err, want)
			}
		}
		if rounds, _ := w.rounds.Open(); len(rounds) != 0 {
			t.Errorf("open rounds = %v", rounds)
		}
	})
}

func TestScanFails(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		ana, nobody := model.PlayerID("ana"), model.PlayerID("nobody")
		for _, test := range []struct {
			name   string
			player *model.PlayerID
			code   string
			want   model.ErrorCode
		}{
			{"not a code", &ana, "junk", model.ErrInvalidCode},
			{"an old code", &ana, "old:lib", model.ErrCodeExpired},
			{"an old code without a token", nil, "old:lib", model.ErrCodeExpired},
			{"a code of a POI that is gone", &ana, "code:attic", model.ErrInvalidCode},
			{"a player who is gone", &nobody, "code:lib", model.ErrUnauthorized},
		} {
			_, err := w.rounds.Scan(context.Background(), test.player, test.code)
			wantCode(t, test.name, err, test.want)
		}
		if rounds, _ := w.rounds.Open(); len(rounds) != 0 {
			t.Errorf("open rounds = %v", rounds)
		}
	})
}

func TestRefusedScanOpensNoRound(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.fight("lib", "ana")
		w.die("ana")
		w.wire.take()

		w.scan("ana", "lib")
		if round := w.rounds.RoundAt("lib"); round != nil {
			t.Errorf("round = %+v", round)
		}
		if published := w.wire.take(); len(published) != 0 {
			t.Errorf("published = %v", lines(published))
		}
	})
}

func TestJoinWindow(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		created := time.Now()
		first := w.scan("ana", "lib")

		round := first.Round
		if round.Status != model.RoundForming || round.CreatedAt != model.ToUnixMs(created) ||
			round.StartsAt != model.ToUnixMs(created.Add(joinWindow)) || round.MaxFighters != 5 || round.BossID != "clion" {
			t.Errorf("round = %+v", round)
		}
		want := model.Fighter{PlayerID: "ana", Username: "Ana", Status: model.FighterWaiting, Health: 100, MaxHealth: 100, BossHealth: 130, BossMaxHealth: 130}
		if len(round.Fighters) != 1 || round.Fighters[0] != want {
			t.Errorf("fighters = %+v", round.Fighters)
		}
		if first.POI.RoundStatus != model.POIForming || first.POI.CapturePoints != 100 || first.POI.MapY != 0.75 {
			t.Errorf("poi = %+v", first.POI)
		}
		published := w.wire.take()
		if got := lines(published); !slices.Equal(got, []string{"player:ana round.updated", "displays round.updated", "refresh tablet:lib", "refresh displays"}) {
			t.Errorf("published on the first scan = %v", got)
		}

		w.pass(joinWindow - time.Millisecond)
		joined := w.join("bo", "lib")
		if joined.ID != round.ID || len(joined.Fighters) != 2 || joined.StartsAt != round.StartsAt {
			t.Errorf("round after the second scan = %+v", joined)
		}
		if _, question, _ := w.rounds.Player("ana"); question != nil {
			t.Errorf("a question during the join window: %+v", question)
		}
		w.wire.take()

		w.pass(time.Millisecond)
		published = w.wire.take()
		for _, receiver := range []string{"player:ana", "player:bo"} {
			want := []string{receiver + " round.updated", receiver + " question"}
			if got := lines(published, receiver); !slices.Equal(got, want) {
				t.Errorf("published at the start = %v, want %v", got, want)
			}
		}
		if questions := payloads[model.RoundQuestion](published, "displays"); len(questions) != 2 {
			t.Errorf("questions for the displays = %+v", questions)
		}
		running, first1 := w.current("ana")
		_, first2 := w.current("bo")
		if running.Status != model.RoundRunning || running.Fighters[0].Status != model.FighterFighting || running.Fighters[1].Status != model.FighterFighting {
			t.Errorf("running round = %+v", running)
		}
		if first1.Seq != 1 || first1.Difficulty != 1 || first1.AskedAt != running.StartsAt ||
			first1.DeadlineAt != model.ToUnixMs(created.Add(joinWindow+questionTime)) {
			t.Errorf("first question = %+v", first1)
		}
		if first1.Prompt != first2.Prompt || !slices.Equal(first1.Choices, first2.Choices) {
			t.Errorf("fighters got different questions: %+v and %+v", first1, first2)
		}
		if poi, _ := w.rounds.POI("lib"); poi.RoundStatus != model.POIRunning {
			t.Errorf("poi = %+v", poi)
		}
	})
}

// A player alone when the join window ends fights solo, and their time counts from
// its end rather than from their scan.
func TestSoloStart(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.fight("lib", "ana")
		round, _ := w.current("ana")
		if round.Status != model.RoundRunning || len(round.Fighters) != 1 {
			t.Fatalf("round = %+v", round)
		}
		if won := w.kill("ana"); *won.TimeMs != model.ToMillis(killingChain*pace) {
			t.Errorf("fight time = %d ms, want %v", *won.TimeMs, killingChain*pace)
		}
	})
}

func TestJoinWithoutCode(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		result, err := w.rounds.Join("ana", "booth")
		if err != nil || result.Outcome != model.ScanJoined || result.Round.POIID != "booth" {
			t.Fatalf("Join() = %+v, %v", result, err)
		}
		_, err = w.rounds.Join("ana", "attic")
		wantCode(t, "joining a POI that is gone", err, model.ErrInvalidCode)
	})
}

// A round keeps the settings it started with.
func TestRoundKeepsItsSettings(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.settings.config.Combat.BossHealthByBoss = map[model.BossID]int{"clion": 70}
		w.join("ana", "lib")

		changed := &w.settings.config
		changed.Combat.BossHealthByBoss["clion"] = 500
		changed.Combat.CritTiers[0].Damage = 1000
		changed.Combat.CorrectDamage = 1
		changed.Rounds.JoinWindowMs = model.ToMillis(time.Hour)
		changed.Rounds.QuestionTimeMs = model.ToMillis(time.Hour)
		changed.Scoring.CapturePoints = 7

		if round := w.join("bo", "lib"); round.Fighters[1].BossHealth != 70 {
			t.Errorf("boss health of a late joiner = %d, want 70", round.Fighters[1].BossHealth)
		}
		w.pass(joinWindow)
		_, question := w.current("ana")
		if got := question.DeadlineAt - question.AskedAt; got != model.UnixMs(questionTime.Milliseconds()) {
			t.Errorf("question time = %d ms", got)
		}
		w.hit("ana", 3) // 15, 15 and the first crit of 25
		if round, _ := w.current("ana"); round.Fighters[0].BossHealth != 15 {
			t.Errorf("boss health = %d, want 15", round.Fighters[0].BossHealth)
		}
		w.hit("ana", 1)
		if won := w.lastResult("ana", model.OutcomeWon); won.PointsDelta != 100 {
			t.Errorf("points = %d, want those of the round's settings", won.PointsDelta)
		}
		// The next round has the new ones.
		if round := w.join("cy", "lib"); round.Fighters[0].BossHealth != 500 {
			t.Errorf("boss health of the next round = %d, want 500", round.Fighters[0].BossHealth)
		}
	})
}

// A tap on a spot in the online game follows the rules of a scan of its code.
func TestFightByTappingASpot(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		result, err := w.rounds.Fight(context.Background(), "ana", "lib")
		if err != nil {
			t.Fatalf("Fight: %v", err)
		}
		if result.Outcome != model.ScanJoined || result.Round == nil || result.Round.POIID != "lib" {
			t.Fatalf("Fight = %s in %+v, want joined at lib", result.Outcome, result.Round)
		}
		if result.POI.ID != "lib" {
			t.Errorf("POI = %q, want lib", result.POI.ID)
		}

		// The same refusals as a scan: a fight elsewhere, a paused game.
		if result, _ := w.rounds.Fight(context.Background(), "ana", "hall"); result.Outcome != model.ScanAlreadyFighting {
			t.Errorf("tapping another spot during a fight: %s, want already_fighting", result.Outcome)
		}
		w.gate.outcome = model.ScanPaused
		if result, _ := w.rounds.Fight(context.Background(), "bo", "hall"); result.Outcome != model.ScanPaused {
			t.Errorf("tapping while paused: %s, want paused", result.Outcome)
		}
	})
}

func TestFightAtAnUnknownSpotIsNotFound(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		_, err := w.rounds.Fight(context.Background(), "ana", "nowhere")
		wantCode(t, "tapping an unknown spot", err, model.ErrNotFound)
	})
}
