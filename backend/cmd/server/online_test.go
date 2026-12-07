package main

import (
	"path/filepath"
	"slices"
	"testing"
	"time"

	"BoothBait/internal/model"
)

// The online demo through the real server: the game is on from the start, a
// visitor registers with a name alone, taps a spot, wins and holds its flag, and
// is never asked for an email.
func TestOnlineGameThroughTheServer(t *testing.T) {
	in := openInstanceWith(t, filepath.Join(t.TempDir(), "boothbait.db"), map[string]string{"GAME_MODE": "online"})

	if status := in.display().Game.Status; status != model.GameRunning {
		t.Fatalf("a new online game is %q, want running without an admin", status)
	}

	// A new online game starts from the online settings.
	in.login()
	var settings model.Config
	in.call("GET", "/api/admin/config", in.admin, nil, 200, &settings)
	online := model.OnlineConfig()
	if settings.Rounds.JoinWindowMs != online.Rounds.JoinWindowMs || settings.Rounds.CooldownMs != online.Rounds.CooldownMs ||
		settings.Rounds.FlagResetIntervalMs != online.Rounds.FlagResetIntervalMs {
		t.Fatalf("a new online game has the rounds %+v, want those of OnlineConfig %+v", settings.Rounds, online.Rounds)
	}
	// Short fights for the test: one correct answer kills the boss.
	settings.Rounds.JoinWindowMs = 1000
	settings.Combat.BossHealth = 10
	in.call("PUT", "/api/admin/config", in.admin, settings, 200, nil)

	var registered model.RegisterResponse
	in.call("POST", "/api/players", "", model.RegisterRequest{Username: "Visitor"}, 201, &registered)
	if registered.Token == "" || registered.Scan != nil {
		t.Fatalf("registering with a name alone led to %+v", registered)
	}
	token := registered.Token

	// Tapping a spot without a token, and an unknown spot.
	in.call("POST", "/api/pois/spot-3/fight", "", nil, 401, nil)
	in.call("POST", "/api/pois/nowhere/fight", token, nil, 404, nil)

	var tapped model.ScanResult
	in.call("POST", "/api/pois/spot-3/fight", token, nil, 200, &tapped)
	if tapped.Outcome != model.ScanJoined || tapped.Round == nil || tapped.POI.ID != "spot-3" || tapped.POI.Boss == nil {
		t.Fatalf("tapping spot-3 led to %+v", tapped)
	}

	var pool model.QuestionPool
	in.call("GET", "/api/admin/pools/"+string(tapped.POI.Boss.ID), in.admin, nil, 200, &pool)
	eventually(t, "the first question", func() bool { return in.me(token).Question != nil })
	for in.me(token).LastResult == nil {
		snapshot := in.me(token)
		if snapshot.Question == nil {
			time.Sleep(10 * time.Millisecond)
			continue
		}
		index := -1
		for _, candidate := range pool.Questions {
			if candidate.Prompt == snapshot.Question.Prompt {
				index = slices.Index(snapshot.Question.Choices, candidate.Answer)
			}
		}
		if index < 0 {
			t.Fatalf("question %q is not in the pool", snapshot.Question.Prompt)
		}
		in.call("POST", "/api/rounds/"+string(snapshot.Round.ID)+"/answer", token,
			model.AnswerRequest{Seq: snapshot.Question.Seq, Choice: index}, 200, nil)
	}

	last := in.me(token)
	if last.LastResult.Outcome != model.OutcomeWon || len(last.Profile.Flags) != 1 || last.Profile.Flags[0].ID != "spot-3" {
		t.Fatalf("the fight ended as %+v with the flags %+v", last.LastResult, last.Profile.Flags)
	}
	if last.Profile.NeedsEmail {
		t.Error("an online player is asked for an email")
	}

	// The holder cannot fight for their own flag, by tap as by scan.
	var again model.ScanResult
	in.call("POST", "/api/pois/spot-3/fight", token, nil, 200, &again)
	if again.Outcome != model.ScanHolder {
		t.Errorf("tapping their own flag: %s, want holder", again.Outcome)
	}
}

// At the venue a tap starts nothing: only a scan does.
func TestVenueGameRefusesATap(t *testing.T) {
	in := openInstance(t, filepath.Join(t.TempDir(), "boothbait.db"))

	if status := in.display().Game.Status; status != model.GameNotStarted {
		t.Fatalf("a new venue game is %q, want not started until the admin starts it", status)
	}
	in.call("POST", "/api/players", "", model.RegisterRequest{Username: "Visitor"}, 400, nil) // no email
	var registered model.RegisterResponse
	in.call("POST", "/api/players", "", model.RegisterRequest{Username: "Visitor", Email: "v@example.com", Consent: true}, 201, &registered)
	in.call("POST", "/api/pois/spot-3/fight", registered.Token, nil, 403, nil)
}
