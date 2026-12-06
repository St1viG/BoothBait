package game

import (
	"context"
	"slices"
	"sync"
	"testing"
	"time"

	"BoothBait/internal/model"
)

func TestSoloWin(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		round := w.fight("lib", "ana")
		w.hit("ana", killingChain-1)
		w.wire.take()
		w.pass(pace)
		answer := w.answer("ana", true)

		now := model.ToUnixMs(time.Now())
		fightTime := model.ToMillis(killingChain * pace)
		if answer.Outcome != model.AnswerCorrect || answer.BossDamage != 25 || !answer.Crit || answer.CorrectChoice != nil ||
			answer.Fighter.Status != model.FighterWon || *answer.Fighter.TimeMs != fightTime {
			t.Errorf("killing answer = %+v", answer)
		}
		published := w.wire.take()
		want := []string{
			"player:ana answer.result", "player:ana round.updated", "player:ana fight.result", "all flag.captured",
		}
		if got := lines(published, "player:ana", "all"); !slices.Equal(got, want) {
			t.Errorf("published = %v, want %v", got, want)
		}

		result := w.lastResult("ana", model.OutcomeWon)
		if result.RoundID != round.ID || result.POIID != "lib" || result.BossID != "clion" || *result.Capture != model.CaptureTaken ||
			*result.TimeMs != fightTime || result.HolderTimeMs != nil || result.HolderName != nil || result.WinnerName != nil ||
			result.PointsDelta != 100 || result.Score != 100 || *result.CooldownEndsAt != now+model.UnixMs(cooldown.Milliseconds()) || result.EndedAt != now {
			t.Errorf("result = %+v", result)
		}
		ended := payloads[model.Round](published, "player:ana")[0]
		if ended.Status != model.RoundEnded || *ended.EndReason != model.EndBossKilled || *ended.EndedAt != now || ended.CancelReason != nil {
			t.Errorf("ended round = %+v", ended)
		}
		flag := payloads[model.POI](published, "all")[0]
		holder := model.FlagHolder{PlayerID: "ana", Username: "Ana", TimeMs: fightTime, CapturedAt: now, PassivePointsPerMinute: 10}
		if flag.ID != "lib" || *flag.Holder != holder || flag.RoundStatus != model.POIIdle {
			t.Errorf("captured flag = %+v, holder %+v", flag, flag.Holder)
		}
		record := model.FightRecord{RoundID: round.ID, POIID: "lib", BossID: "clion", PlayerID: "ana", Outcome: model.OutcomeWon, Captured: true, TimeMs: result.TimeMs, PointsDelta: 100, EndedAt: now}
		if history := w.rounds.History(); len(history) != 1 || history[0] != record {
			t.Errorf("history = %+v", history)
		}
		if round, question, _ := w.rounds.Player("ana"); round != nil || question != nil || w.rounds.RoundAt("lib") != nil {
			t.Errorf("the round is still open: %+v, %+v", round, question)
		}
	})
}

func TestOnlyAFasterWinnerCaptures(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.fight("lib", "ana")
		held := *w.kill("ana").TimeMs

		// Slower: one wrong answer first.
		w.fight("lib", "bo")
		w.pass(pace)
		w.answer("bo", false)
		w.wire.take()
		slow := w.kill("bo")
		if *slow.Capture != model.CaptureTooSlow || *slow.HolderTimeMs != held || *slow.HolderName != "Ana" ||
			slow.PointsDelta != 0 || slow.Score != 0 || slow.CooldownEndsAt == nil {
			t.Errorf("slower winner = %+v", slow)
		}
		published := w.wire.take()
		if flags := payloads[model.POI](published, "all"); len(flags) != 0 {
			t.Errorf("flags changed: %+v", flags)
		}

		// Faster: the same chain, answered more quickly.
		w.fight("lib", "cy")
		w.wire.take()
		for range killingChain {
			w.pass(pace / 2)
			w.answer("cy", true)
		}
		fast := w.lastResult("cy", model.OutcomeWon)
		if *fast.Capture != model.CaptureTaken || *fast.HolderTimeMs != held || *fast.HolderName != "Ana" || fast.PointsDelta != 100 {
			t.Errorf("faster winner = %+v", fast)
		}
		if got := lines(w.wire.take(), "refresh player:ana"); len(got) != 1 {
			t.Errorf("the previous holder was refreshed %d times", len(got))
		}
		if poi, _ := w.rounds.POI("lib"); poi.Holder.PlayerID != "cy" {
			t.Errorf("holder = %+v", poi.Holder)
		}
		// Ana lost the flag, so may fight for it again once the cooldown is over.
		w.pass(cooldown)
		w.join("ana", "lib")
	})
}

func TestWinAtPOIWithoutFlag(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.fight("booth", "ana")
		result := w.kill("ana")
		if *result.Capture != model.CaptureNoFlag || result.PointsDelta != 0 || result.CooldownEndsAt == nil {
			t.Errorf("result = %+v", result)
		}
	})
}

func TestFirstKillEndsAGroupFight(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		round := w.fight("lib", "ana", "bo", "cy")
		w.hit("bo", 3)
		w.wire.take()
		won := w.kill("ana")

		published := w.wire.take()
		ended := payloads[model.Round](published, "displays")
		last := ended[len(ended)-1]
		statuses := []model.FighterStatus{last.Fighters[0].Status, last.Fighters[1].Status, last.Fighters[2].Status}
		if last.Status != model.RoundEnded || !slices.Equal(statuses, []model.FighterStatus{model.FighterWon, model.FighterBeaten, model.FighterBeaten}) {
			t.Errorf("ended round = %+v", last)
		}
		if *won.Capture != model.CaptureTaken || won.WinnerName != nil {
			t.Errorf("winner = %+v", won)
		}
		for _, player := range []model.PlayerID{"bo", "cy"} {
			result := w.lastResult(player, model.OutcomeBeaten)
			if *result.WinnerName != "Ana" || result.Capture != nil || result.TimeMs != nil || result.PointsDelta != 0 || result.CooldownEndsAt == nil {
				t.Errorf("result of %s = %+v", player, result)
			}
			got := lines(published, "player:"+string(player))
			end := []string{"player:" + string(player) + " round.updated", "player:" + string(player) + " fight.result"}
			if len(got) < 2 || !slices.Equal(got[len(got)-2:], end) {
				t.Errorf("published to %s = %v, want it to end with %v", player, got, end)
			}
			_, err := w.rounds.Answer(context.Background(), player, round.ID, model.AnswerRequest{Seq: 4, Choice: 0})
			wantCode(t, "answering after being beaten", err, model.ErrNotInRound)
			if outcome := w.scan(player, "lib").Outcome; outcome != model.ScanCooldown {
				t.Errorf("scan of %s = %s, want a cooldown", player, outcome)
			}
		}
		if history := w.rounds.History(); len(history) != 3 {
			t.Errorf("history = %+v", history)
		}
		w.join("dee", "lib")
	})
}

// Two kills with the same fight time: the answer handled first wins.
func TestEqualFightTimes(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		round := w.fight("lib", "ana", "bo")
		for range killingChain - 1 {
			w.pass(pace)
			w.answer("ana", true)
			w.answer("bo", true)
		}
		w.pass(pace)
		_, question := w.current("ana")
		request := model.AnswerRequest{Seq: question.Seq, Choice: w.choice(question, true)}
		w.answer("bo", true)

		_, err := w.rounds.Answer(context.Background(), "ana", round.ID, request)
		wantCode(t, "the second kill", err, model.ErrNotInRound)
		w.lastResult("bo", model.OutcomeWon)
		if result := w.lastResult("ana", model.OutcomeBeaten); *result.WinnerName != "Bo" || result.PointsDelta != 0 {
			t.Errorf("result = %+v", result)
		}
	})
}

func TestWrongAndMissedAnswers(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.fight("lib", "ana")
		w.hit("ana", 2)
		wrong := w.answer("ana", false)
		if wrong.Outcome != model.AnswerWrong || wrong.PlayerDamage != 20 || wrong.BossDamage != 0 || wrong.Fighter.Health != 80 || wrong.Fighter.Stacks != 0 {
			t.Errorf("wrong answer = %+v", wrong)
		}
		_, open := w.current("ana")
		w.wire.take()

		w.pass(questionTime - time.Millisecond)
		if published := w.wire.take(); len(published) != 0 {
			t.Errorf("published before the deadline = %v", lines(published))
		}
		w.pass(time.Millisecond)
		published := w.wire.take()
		want := []string{"player:ana answer.result", "player:ana round.updated", "player:ana question"}
		if got := lines(published, "player:ana"); !slices.Equal(got, want) {
			t.Errorf("published at the deadline = %v, want %v", got, want)
		}
		missed := payloads[model.AnswerResult](published, "player:ana")[0]
		if missed.Seq != open.Seq || missed.Outcome != model.AnswerMissed || missed.Choice != nil || missed.PlayerDamage != 10 || missed.Fighter.Health != 70 {
			t.Errorf("missed question = %+v", missed)
		}
		if _, next := w.current("ana"); next.Seq != open.Seq+1 || next.AskedAt != open.DeadlineAt {
			t.Errorf("next question = %+v, after %+v", next, open)
		}
	})
}

// Questions never pause, so a player who stops answering dies of it.
func TestSilentPlayerDies(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.rounds.WithLedger(func(l *Ledger) { l.scores["ana"] = 100 }) // a score stops at zero, so there is something to lose
		round := w.fight("lib", "ana")
		startsAt := time.Now()
		w.wire.take()
		w.pass(time.Hour)

		// Misses at every 8 seconds, 25% more for every full 20: 10, 10, 12, 12,
		// 15, 15, 15 and the last 11 of 17.
		diedAt := model.ToUnixMs(startsAt.Add(8 * questionTime))
		result := w.lastResult("ana", model.OutcomeDied)
		if result.RoundID != round.ID || result.PointsDelta != -50 || result.Score != 50 || result.EndedAt != diedAt ||
			*result.CooldownEndsAt != diedAt+model.UnixMs(cooldown.Milliseconds()) {
			t.Errorf("result = %+v", result)
		}
		published := w.wire.take()
		if answers := payloads[model.AnswerResult](published, "player:ana"); len(answers) != 8 || answers[7].PlayerDamage != 11 {
			t.Errorf("answers = %+v", answers)
		}
		rounds := payloads[model.Round](published, "displays")
		if last := rounds[len(rounds)-1]; *last.EndReason != model.EndNoSurvivors || last.Fighters[0].Status != model.FighterDied {
			t.Errorf("ended round = %+v", last)
		}
		want := []string{"player:ana answer.result", "player:ana round.updated", "player:ana fight.result"}
		if got := lines(published, "player:ana"); !slices.Equal(got[len(got)-3:], want) {
			t.Errorf("published at the death = %v", got)
		}
		w.join("bo", "lib")
	})
}

func TestDeathInAGroupLeavesTheOthers(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.rounds.WithLedger(func(l *Ledger) { l.scores["ana"] = 100 }) // a score stops at zero, so there is something to lose
		round := w.fight("lib", "ana", "bo")
		died := w.die("ana")
		if died.PointsDelta != -50 {
			t.Errorf("result = %+v", died)
		}
		running, _ := w.current("bo")
		if running.Status != model.RoundRunning || running.Fighters[0].Status != model.FighterDied || running.Fighters[1].Status != model.FighterFighting {
			t.Errorf("round = %+v", running)
		}
		if _, questions := w.rounds.Open(); len(questions) != 1 || questions[0].PlayerID != "bo" {
			t.Errorf("open questions = %+v", questions)
		}
		_, err := w.rounds.Leave(context.Background(), "ana", round.ID)
		wantCode(t, "leaving after dying", err, model.ErrNotInRound)

		// Being out, they may fight elsewhere while the round goes on.
		w.join("ana", "hall")

		w.die("bo")
		if w.rounds.RoundAt("lib") != nil {
			t.Error("the round is open without survivors")
		}
		if poi, _ := w.rounds.POI("lib"); poi.Holder != nil {
			t.Errorf("holder = %+v", poi.Holder)
		}
	})
}

// A question whose time ran out before the killing answer counts, even in the
// same call.
func TestDeadlinesComeBeforeAnswers(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.fight("lib", "ana", "bo")
		// Ana is one answer from the kill as Bo's first question runs out.
		for range killingChain - 1 {
			w.pass(pace)
			w.answer("ana", true)
		}
		w.pass(questionTime - (killingChain-1)*pace)
		w.wire.take()
		w.answer("ana", true)

		rounds := payloads[model.Round](w.wire.take(), "displays")
		if len(rounds) == 0 {
			t.Fatal("no round was published")
		}
		if bo := rounds[len(rounds)-1].Fighters[1]; bo.Status != model.FighterBeaten || bo.Health != 90 {
			t.Errorf("bo = %+v, want beaten after missing a question", bo)
		}
	})
}

func TestAnswerRefusals(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		ctx := context.Background()
		elsewhere := w.join("bo", "hall")
		round := w.join("ana", "lib")
		answer := func(id model.RoundID, seq, choice int) error {
			_, err := w.rounds.Answer(ctx, "ana", id, model.AnswerRequest{Seq: seq, Choice: choice})
			return err
		}

		wantCode(t, "no such round", answer("nothing", 1, 0), model.ErrRoundNotFound)
		wantCode(t, "someone else's round", answer(elsewhere.ID, 1, 0), model.ErrNotInRound)
		wantCode(t, "during the join window", answer(round.ID, 1, 0), model.ErrQuestionClosed)

		w.pass(joinWindow)
		wantCode(t, "a question to come", answer(round.ID, 2, 0), model.ErrQuestionClosed)
		wantCode(t, "no such choice", answer(round.ID, 1, 3), model.ErrInvalidChoice)
		wantCode(t, "no choice", answer(round.ID, 1, -1), model.ErrInvalidChoice)
		if running, question := w.current("ana"); question.Seq != 1 || running.Fighters[0].Health != 100 {
			t.Errorf("a refused answer changed the fight: %+v", running)
		}
		w.pass(questionTime)
		wantCode(t, "a question whose time is up", answer(round.ID, 1, 0), model.ErrQuestionClosed)

		w.leave("ana")
		wantCode(t, "after leaving", answer(round.ID, 2, 0), model.ErrNotInRound)
		wantCode(t, "after the round ended", answer(round.ID, 2, 0), model.ErrNotInRound)
		_, err := w.rounds.Leave(ctx, "ana", "nothing")
		wantCode(t, "leaving no round", err, model.ErrRoundNotFound)
	})
}

func TestLeaveDuringTheJoinWindow(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		for _, player := range []model.PlayerID{"ana", "bo", "cy", "dee", "eve"} {
			w.join(player, "lib")
		}
		w.wire.take()
		left := w.leave("ana")
		if left.Outcome != model.OutcomeLeft || left.PointsDelta != 0 || left.Score != 0 || left.CooldownEndsAt != nil || left.Capture != nil {
			t.Errorf("result = %+v", left)
		}
		published := w.wire.take()
		want := []string{"player:ana round.updated", "player:ana fight.result"}
		if got := lines(published, "player:ana"); !slices.Equal(got, want) {
			t.Errorf("published to the leaver = %v, want %v", got, want)
		}
		if round := payloads[model.Round](published, "player:ana")[0]; round.Status != model.RoundForming || len(round.Fighters) != 4 {
			t.Errorf("round = %+v", round)
		}

		// The place is free, and they may take it again.
		if round := w.join("ana", "lib"); len(round.Fighters) != 5 {
			t.Errorf("round = %+v", round)
		}
		for _, player := range []model.PlayerID{"ana", "bo", "cy", "dee", "eve"} {
			w.leave(player)
		}
		if w.rounds.RoundAt("lib") != nil {
			t.Error("an empty round is open")
		}
		published = w.wire.take()
		rounds := payloads[model.Round](published, "displays")
		if last := rounds[len(rounds)-1]; last.Status != model.RoundEnded || *last.EndReason != model.EndNoSurvivors || len(last.Fighters) != 0 {
			t.Errorf("last round = %+v", last)
		}
		if history := w.rounds.History(); len(history) != 0 {
			t.Errorf("history = %+v, want no fights", history)
		}
		w.pass(time.Hour)
		if published := w.wire.take(); len(published) != 0 {
			t.Errorf("published after the round was gone = %v", lines(published))
		}
	})
}

func TestLeaveARunningRound(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.rounds.WithLedger(func(l *Ledger) { l.scores["ana"] = 100 }) // a score stops at zero, so there is something to lose
		round := w.fight("lib", "ana", "bo")
		left := w.leave("ana")
		if left.RoundID != round.ID || left.Outcome != model.OutcomeLeft || left.PointsDelta != -50 || left.CooldownEndsAt == nil {
			t.Errorf("result = %+v", left)
		}
		if w.score("ana") != 50 {
			t.Errorf("score = %d", w.score("ana"))
		}
		running, _ := w.current("bo")
		if running.Fighters[0].Status != model.FighterLeft {
			t.Errorf("round = %+v", running)
		}
		w.leave("bo")
		if w.rounds.RoundAt("lib") != nil {
			t.Error("the round is open without fighters")
		}
		if history := w.rounds.History(); len(history) != 2 || history[0].Outcome != model.OutcomeLeft {
			t.Errorf("history = %+v", history)
		}
	})
}

func TestCancel(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.rounds.WithLedger(func(l *Ledger) { l.scores["bo"] = 100 }) // a score stops at zero, so there is something to lose
		running := w.fight("lib", "ana", "bo")
		w.hit("ana", 1)
		w.die("bo")
		forming := w.join("cy", "hall")
		w.wire.take()

		ran := false
		w.rounds.Cancel(model.CancelPause, func(l *Ledger) {
			ran = true
			if l.Score("bo") != 50 {
				t.Errorf("ledger score = %d", l.Score("bo"))
			}
		})
		if !ran {
			t.Error("then did not run")
		}
		published := w.wire.take()
		for player, round := range map[model.PlayerID]model.RoundID{"ana": running.ID, "cy": forming.ID} {
			result := w.lastResult(player, model.OutcomeCancelled)
			if result.RoundID != round || *result.CancelReason != model.CancelPause || result.PointsDelta != 0 || result.CooldownEndsAt != nil {
				t.Errorf("result of %s = %+v", player, result)
			}
			receiver := "player:" + string(player)
			want := []string{receiver + " round.updated", receiver + " fight.result"}
			if got := lines(published, receiver); !slices.Equal(got, want) {
				t.Errorf("published = %v, want %v", got, want)
			}
			ended := payloads[model.Round](published, receiver)[0]
			if ended.Status != model.RoundEnded || *ended.EndReason != model.EndCancelled || *ended.CancelReason != model.CancelPause {
				t.Errorf("round of %s = %+v", player, ended)
			}
		}
		// Bo was already out, and keeps that result.
		w.lastResult("bo", model.OutcomeDied)
		if rounds, _ := w.rounds.Open(); len(rounds) != 0 {
			t.Errorf("open rounds = %+v", rounds)
		}
		history := w.rounds.History()
		if len(history) != 2 || history[1].PlayerID != "ana" || history[1].Outcome != model.OutcomeCancelled {
			t.Errorf("history = %+v, want Bo's death and Ana's cancelled fight", history)
		}
		w.pass(time.Hour)
		if published := w.wire.take(); len(published) != 0 {
			t.Errorf("published after cancelling = %v", lines(published))
		}
		w.join("ana", "lib")
	})
}

func TestWipe(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.fight("lib", "ana")
		old := w.kill("ana").RoundID
		w.fight("hall", "bo")

		w.rounds.Wipe()

		if w.score("ana") != 0 || len(w.rounds.History()) != 0 {
			t.Errorf("score = %d, history = %+v", w.score("ana"), w.rounds.History())
		}
		if _, _, last := w.rounds.Player("bo"); last != nil {
			t.Errorf("latest fight = %+v", last)
		}
		if poi, _ := w.rounds.POI("lib"); poi.Holder != nil {
			t.Errorf("holder = %+v", poi.Holder)
		}
		_, err := w.rounds.Leave(context.Background(), "ana", old)
		wantCode(t, "a round of the wiped game", err, model.ErrRoundNotFound)
		w.join("ana", "lib")
	})
}

func TestPlayerAndOpenViews(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		if round, question, last := w.rounds.Player("ana"); round != nil || question != nil || last != nil {
			t.Errorf("a new player has %+v, %+v, %+v", round, question, last)
		}
		first := w.fight("lib", "ana")
		w.pass(time.Second)
		second := w.join("bo", "hall")

		rounds, questions := w.rounds.Open()
		if len(rounds) != 2 || rounds[0].ID != first.ID || rounds[1].ID != second.ID {
			t.Fatalf("open rounds = %+v", rounds)
		}
		if len(questions) != 1 || questions[0].RoundID != first.ID || questions[0].Question.Seq != 1 {
			t.Errorf("open questions = %+v", questions)
		}

		// What is handed out does not change with the fight, nor change it.
		before := rounds[0]
		rounds[0].Fighters[0].Health = -1
		w.answer("ana", false)
		if before.Fighters[0].Health != -1 {
			t.Errorf("a view handed out earlier changed: %+v", before.Fighters[0])
		}
		if now := w.rounds.RoundAt("lib"); now.Fighters[0].Health != 80 {
			t.Errorf("health = %d, want 80", now.Fighters[0].Health)
		}
		if _, ok := w.rounds.POI("attic"); ok {
			t.Error("a POI that does not exist")
		}
	})
}

func TestPassivePointsThroughTheLedger(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.fight("lib", "ana")
		w.kill("ana")
		w.pass(2 * time.Minute)
		w.rounds.WithLedger(func(l *Ledger) {
			l.PayPassive(w.settings.config.Scoring, model.ToUnixMs(time.Now()))
		})
		if got := w.score("ana"); got != 120 {
			t.Errorf("score = %d, want the capture and 2 minutes of the flag", got)
		}
		w.pass(10 * time.Minute)
		if poi, _ := w.rounds.POI("lib"); poi.Holder.PassivePointsPerMinute != 8 {
			t.Errorf("passive rate = %d, want 8", poi.Holder.PassivePointsPerMinute)
		}
	})
}

func TestCloseStopsTheTimer(t *testing.T) {
	inWorld(t, func(t *testing.T, w *world) {
		w.join("ana", "lib")
		w.rounds.Close()
		w.wire.take()
		w.pass(time.Hour)
		if published := w.wire.take(); len(published) != 0 {
			t.Errorf("published after Close = %v", lines(published))
		}
		// A call still applies what fell due, so nothing reads stale.
		if round, _, last := w.rounds.Player("ana"); round != nil || last == nil || last.Outcome != model.OutcomeDied {
			t.Errorf("after an hour: %+v, %+v", round, last)
		}
	})
}

// Run with -race: five phones answer at once, on the real clock, and exactly one
// of them wins.
func TestPlayersAnsweringAtOnce(t *testing.T) {
	w := newWorld(t)
	w.settings.config.Rounds.JoinWindowMs = 20
	players := []model.PlayerID{"ana", "bo", "cy", "dee", "eve"}
	var round model.Round
	for _, player := range players {
		round = w.join(player, "lib")
	}

	var fighting sync.WaitGroup
	for _, player := range players {
		fighting.Go(func() {
			for deadline := time.Now().Add(10 * time.Second); time.Now().Before(deadline); {
				open, question, _ := w.rounds.Player(player)
				if open == nil {
					return
				}
				if question == nil {
					time.Sleep(time.Millisecond)
					continue
				}
				request := model.AnswerRequest{Seq: question.Seq, Choice: slices.Index(question.Choices, "right "+question.Prompt)}
				// Someone else may win first.
				_, _ = w.rounds.Answer(context.Background(), player, round.ID, request)
				w.rounds.Open()
			}
			t.Errorf("%s is still fighting", player)
		})
	}
	fighting.Wait()

	outcomes := map[model.FightOutcome]int{}
	for _, record := range w.rounds.History() {
		outcomes[record.Outcome]++
	}
	if outcomes[model.OutcomeWon] != 1 || outcomes[model.OutcomeBeaten] != len(players)-1 {
		t.Errorf("outcomes = %v", outcomes)
	}
}
