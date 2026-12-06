package game

import (
	"slices"
	"testing"
	"time"

	"BoothBait/internal/model"
)

func TestFirstWinTakesAFreeFlag(t *testing.T) {
	l := NewLedger(nil, nil, nil)
	got := finish(t, l, won("ana", 40*time.Second, start))

	if got.Capture == nil || *got.Capture != model.CaptureTaken || got.PreviousFlag != nil {
		t.Fatalf("Finish = %+v, want a capture of a free flag", got)
	}
	if got.PointsDelta != 100 || got.Score != 100 || l.Score("ana") != 100 {
		t.Errorf("points %d, score %d, want 100 and 100", got.PointsDelta, got.Score)
	}
	want := model.FlagRecord{POIID: "p1", HolderID: "ana", TimeMs: 40_000, CapturedAt: start, PassivePaidUntil: start}
	if flag, held := l.Holder("p1"); !held || flag != want {
		t.Errorf("Holder = %+v, %v, want %+v", flag, held, want)
	}
}

func TestOnlyAFasterWinnerTakesAHeldFlag(t *testing.T) {
	// Ana holds the flag with 30 seconds. Bo wins two minutes later, by which
	// time her flag has earned her 20 passive points.
	tests := []struct {
		name        string
		time        time.Duration
		capture     model.CaptureOutcome
		holder      model.PlayerID
		points      int
		anaGainedBy int
	}{
		{"faster", 30*time.Second - time.Millisecond, model.CaptureTaken, "bo", 100, 20},
		{"equal", 30 * time.Second, model.CaptureTooSlow, "ana", 0, 0},
		{"slower", 31 * time.Second, model.CaptureTooSlow, "ana", 0, 0},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			l := holding("ana", "p1")
			got := finish(t, l, won("bo", test.time, after(2*time.Minute)))

			if got.Capture == nil || *got.Capture != test.capture {
				t.Fatalf("capture = %v, want %s", got.Capture, test.capture)
			}
			if got.PreviousFlag == nil || *got.PreviousFlag != flagOf("ana", "p1") {
				t.Errorf("previous flag = %+v, want Ana's as it was", got.PreviousFlag)
			}
			if got.PointsDelta != test.points || l.Score("bo") != test.points {
				t.Errorf("points %d, score %d, want %d", got.PointsDelta, l.Score("bo"), test.points)
			}
			if flag, _ := l.Holder("p1"); flag.HolderID != test.holder {
				t.Errorf("holder = %s, want %s", flag.HolderID, test.holder)
			}
			if got := l.Score("ana"); got != test.anaGainedBy {
				t.Errorf("Ana's score = %d, want %d", got, test.anaGainedBy)
			}
			// A slower winner is out of the round all the same.
			if got.CooldownEndsAt == nil {
				t.Error("no cooldown started")
			}
		})
	}
}

func TestPassivePointsFollowTheFlag(t *testing.T) {
	scoring := model.DefaultConfig().Scoring
	l := holding("ana", "p1")

	// By 50 minutes Ana's flag has decayed to its floor.
	finish(t, l, won("bo", 10*time.Second, after(50*time.Minute)))
	ana := l.Score("ana")
	if ana != 280 {
		t.Errorf("Ana's score = %d, want 280", ana)
	}

	// For Bo it starts again at the full rate, and Ana earns no more.
	paid := l.PayPassive(scoring, after(51*time.Minute))
	if paid["bo"] != 10 || paid["ana"] != 0 || l.Score("ana") != ana {
		t.Errorf("PayPassive = %v, Ana %d, want 10 for Bo only", paid, l.Score("ana"))
	}
}

func TestWinWithoutFlag(t *testing.T) {
	l := NewLedger(nil, nil, nil)
	end := won("ana", time.Second, start)
	end.Capturable = false
	got := finish(t, l, end)

	if got.Capture == nil || *got.Capture != model.CaptureNoFlag || got.PointsDelta != 0 {
		t.Errorf("Finish = %+v, want no flag and no points", got)
	}
	if _, held := l.Holder("p1"); held {
		t.Error("a POI without a flag got a holder")
	}
	if got.CooldownEndsAt == nil {
		t.Error("no cooldown started")
	}
}

func TestPointsAndCooldownByOutcome(t *testing.T) {
	tests := []struct {
		name        string
		outcome     model.FightOutcome
		beforeStart bool
		points      int
		cooldown    bool
	}{
		{"died", model.OutcomeDied, false, -50, true},
		{"left", model.OutcomeLeft, false, -50, true},
		{"left during the join window", model.OutcomeLeft, true, 0, false},
		{"beaten", model.OutcomeBeaten, false, 0, true},
		{"cancelled", model.OutcomeCancelled, false, 0, false},
		{"cancelled during the join window", model.OutcomeCancelled, true, 0, false},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			l := NewLedger([]model.PlayerRecord{{ID: "bo", Score: 80}}, []model.FlagRecord{flagOf("ana", "p1")}, nil)
			got := finish(t, l, FightEnd{
				PlayerID: "bo", POIID: "p1", Capturable: true,
				Outcome: test.outcome, BeforeStart: test.beforeStart, At: start,
			})

			if got.PointsDelta != test.points || got.Score != 80+test.points || l.Score("bo") != 80+test.points {
				t.Errorf("points %d, score %d, want %d and %d", got.PointsDelta, got.Score, test.points, 80+test.points)
			}
			if got.Capture != nil || got.PreviousFlag != nil {
				t.Errorf("Finish = %+v, want nothing about the flag", got)
			}
			if flag, _ := l.Holder("p1"); flag != flagOf("ana", "p1") {
				t.Errorf("flag changed to %+v", flag)
			}
			_, running := l.CooldownEnd("bo", "p1", start)
			if running != test.cooldown || (got.CooldownEndsAt != nil) != test.cooldown {
				t.Errorf("cooldown running %v, reported %v, want %v", running, got.CooldownEndsAt, test.cooldown)
			}
		})
	}
}

func TestScoreStopsAtZero(t *testing.T) {
	l := NewLedger([]model.PlayerRecord{{ID: "ana", Score: 70}}, nil, nil)
	finish(t, l, lost("ana", "p1", start))
	if got := finish(t, l, lost("ana", "p2", start)); got.Score != 0 || got.PointsDelta != -20 {
		t.Errorf("second loss = %+v, want 0 left after losing the last 20", got)
	}
}

func TestFinishRejects(t *testing.T) {
	tests := []struct {
		name string
		end  FightEnd
	}{
		{"unknown outcome", FightEnd{Outcome: "fled"}},
		{"no outcome", FightEnd{}},
		{"win without a time", FightEnd{Outcome: model.OutcomeWon}},
		{"win with a negative time", FightEnd{Outcome: model.OutcomeWon, TimeMs: -1}},
		{"death with a time", FightEnd{Outcome: model.OutcomeDied, TimeMs: 1}},
		{"win before the start", FightEnd{Outcome: model.OutcomeWon, TimeMs: 1, BeforeStart: true}},
		{"death before the start", FightEnd{Outcome: model.OutcomeDied, BeforeStart: true}},
		{"beaten before the start", FightEnd{Outcome: model.OutcomeBeaten, BeforeStart: true}},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			l := NewLedger(nil, nil, nil)
			end := test.end
			end.PlayerID, end.POIID, end.Capturable, end.At = "ana", "p1", true, start
			config := model.DefaultConfig()
			if _, err := l.Finish(end, config, config.Scoring); err == nil {
				t.Fatal("Finish = nil error, want one")
			}
			if len(l.Flags()) != 0 || len(l.Cooldowns(start)) != 0 || l.Score("ana") != 0 {
				t.Error("a rejected fight end changed the ledger")
			}
		})
	}
}

func TestFinishUsesTheRoundsSettings(t *testing.T) {
	round := model.DefaultConfig()
	round.Scoring.CapturePoints = 7
	round.Scoring.DeathPenaltyPoints = 3
	round.Rounds.CooldownMs = 1000
	current := model.DefaultConfig().Scoring
	current.PassivePointsPerMinute, current.PassiveDecayPoints = 60, 0

	l := holding("ana", "p1")
	got, err := l.Finish(won("bo", time.Second, after(time.Minute)), round, current)
	if err != nil {
		t.Fatal(err)
	}
	if got.PointsDelta != 7 || got.CooldownEndsAt == nil || *got.CooldownEndsAt != after(61*time.Second) {
		t.Errorf("Finish = %+v, want the round's capture points and cooldown", got)
	}
	if got := l.Score("ana"); got != 60 {
		t.Errorf("Ana was paid %d, want 60 at the current rate", got)
	}
	l.scores["cy"] = 10
	lostBy, err := l.Finish(lost("cy", "p1", start), round, current)
	if err != nil {
		t.Fatal(err)
	}
	if lostBy.PointsDelta != -3 {
		t.Errorf("penalty = %d, want -3", lostBy.PointsDelta)
	}
}

func TestCooldownIsPerPlayerAndPOI(t *testing.T) {
	l := NewLedger(nil, nil, nil)
	got := finish(t, l, lost("ana", "p1", start))
	ends := after(15 * time.Minute)
	if got.CooldownEndsAt == nil || *got.CooldownEndsAt != ends {
		t.Fatalf("cooldown ends %v, want %d", got.CooldownEndsAt, ends)
	}

	tests := []struct {
		name    string
		player  model.PlayerID
		poi     model.POIID
		now     model.UnixMs
		running bool
	}{
		{"right away", "ana", "p1", start, true},
		{"just before the end", "ana", "p1", ends - 1, true},
		{"at the end", "ana", "p1", ends, false},
		{"another POI", "ana", "p2", start, false},
		{"another player", "bo", "p1", start, false},
	}
	for _, test := range tests {
		end, running := l.CooldownEnd(test.player, test.poi, test.now)
		if running != test.running || (running && end != ends) {
			t.Errorf("%s: CooldownEnd = %d, %v, want running %v", test.name, end, running, test.running)
		}
	}
	if got := l.Cooldowns(ends); len(got) != 0 {
		t.Errorf("Cooldowns at the end = %v, want none", got)
	}
}

func TestCooldownsAreOrdered(t *testing.T) {
	l := NewLedger(nil, nil, nil)
	for _, end := range []FightEnd{lost("bo", "p1", start), lost("ana", "p2", start), lost("ana", "p1", start)} {
		finish(t, l, end)
	}
	var got []string
	for _, cooldown := range l.Cooldowns(start) {
		got = append(got, string(cooldown.PlayerID)+" "+string(cooldown.POIID))
	}
	if want := []string{"ana p1", "ana p2", "bo p1"}; !slices.Equal(got, want) {
		t.Errorf("Cooldowns are ordered %v, want %v", got, want)
	}
}

func TestZeroCooldown(t *testing.T) {
	config := model.DefaultConfig()
	config.Rounds.CooldownMs = 0
	l := NewLedger(nil, nil, nil)
	got, err := l.Finish(lost("ana", "p1", start), config, config.Scoring)
	if err != nil {
		t.Fatal(err)
	}
	if got.CooldownEndsAt != nil || len(l.Cooldowns(start)) != 0 {
		t.Errorf("a cooldown started although it is off: %v", got.CooldownEndsAt)
	}
}

func TestRefusal(t *testing.T) {
	l := NewLedger(nil, nil, nil)
	// Winning leaves Ana both holding the flag and on cooldown.
	finish(t, l, won("ana", time.Second, start))
	finish(t, l, lost("bo", "p1", start))

	if outcome, retryAt, refused := l.Refusal("ana", "p1", start); !refused || outcome != model.ScanHolder || retryAt != nil {
		t.Errorf("holder: %q, %v, %v", outcome, retryAt, refused)
	}
	// The flag stays theirs after the cooldown.
	if outcome, _, _ := l.Refusal("ana", "p1", after(time.Hour)); outcome != model.ScanHolder {
		t.Errorf("holder after the cooldown: %q", outcome)
	}
	outcome, retryAt, refused := l.Refusal("bo", "p1", start)
	if !refused || outcome != model.ScanCooldown || retryAt == nil || *retryAt != after(15*time.Minute) {
		t.Errorf("on cooldown: %q, %v, %v", outcome, retryAt, refused)
	}
	for _, free := range []struct {
		player model.PlayerID
		poi    model.POIID
		now    model.UnixMs
	}{{"cy", "p1", start}, {"ana", "p2", start}, {"bo", "p1", after(15 * time.Minute)}} {
		if outcome, retryAt, refused := l.Refusal(free.player, free.poi, free.now); refused || outcome != "" || retryAt != nil {
			t.Errorf("%s at %s is refused: %q, %v", free.player, free.poi, outcome, retryAt)
		}
	}
}

// won ends a fight at p1 with a win.
func won(player model.PlayerID, fightTime time.Duration, at model.UnixMs) FightEnd {
	return FightEnd{
		PlayerID: player, POIID: "p1", Capturable: true,
		Outcome: model.OutcomeWon, TimeMs: model.ToMillis(fightTime), At: at,
	}
}

// lost ends a fight with the player's death.
func lost(player model.PlayerID, poi model.POIID, at model.UnixMs) FightEnd {
	return FightEnd{PlayerID: player, POIID: poi, Capturable: true, Outcome: model.OutcomeDied, At: at}
}

// finish applies a fight end under the default settings.
func finish(t *testing.T, l *Ledger, end FightEnd) Settlement {
	t.Helper()
	config := model.DefaultConfig()
	settled, err := l.Finish(end, config, config.Scoring)
	if err != nil {
		t.Fatal(err)
	}
	return settled
}
