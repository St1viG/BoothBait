package game

import (
	"maps"
	"slices"
	"testing"
	"time"

	"BoothBait/internal/model"
)

func TestPassiveRate(t *testing.T) {
	scoring := model.DefaultConfig().Scoring // 10 a minute, 1 less every 5 minutes, at least 2
	tests := []struct {
		held time.Duration
		want int
	}{
		{-time.Minute, 10},
		{0, 10},
		{5*time.Minute - time.Millisecond, 10},
		{5 * time.Minute, 9},
		{12 * time.Minute, 8},
		{40 * time.Minute, 2},
		{100 * time.Hour, 2},
	}
	for _, test := range tests {
		if got := PassiveRate(scoring, test.held); got != test.want {
			t.Errorf("PassiveRate(%v) = %d, want %d", test.held, got, test.want)
		}
	}

	scoring.PassiveDecayPoints = 0
	if got := PassiveRate(scoring, time.Hour); got != 10 {
		t.Errorf("PassiveRate without decay = %d, want 10", got)
	}
}

// The points paid over time have to agree with the rate shown to players.
func TestPassiveTotalMatchesRate(t *testing.T) {
	configs := map[string]model.ScoringConfig{
		"defaults": model.DefaultConfig().Scoring,
		"uneven steps": {
			PassivePointsPerMinute: 17, PassiveFloorPointsPerMinute: 3,
			PassiveDecayPoints: 5, PassiveDecayEveryMs: 7_001,
		},
		"no decay": {PassivePointsPerMinute: 7, PassiveDecayEveryMs: 1_000},
		"to zero":  {PassivePointsPerMinute: 600, PassiveDecayPoints: 250, PassiveDecayEveryMs: 90_000},
	}
	for name, scoring := range configs {
		var sum int64
		for held := model.Millis(0); held <= 400_000; held++ {
			if held%997 == 0 {
				if got, want := passiveTotal(scoring, held), int(sum/60_000); got != want {
					t.Fatalf("%s: passiveTotal(%d ms) = %d, want %d", name, held, got, want)
				}
			}
			sum += int64(PassiveRate(scoring, held.Duration()))
		}
	}
}

func TestPayPassive(t *testing.T) {
	scoring := model.DefaultConfig().Scoring
	tests := []struct {
		after time.Duration
		want  int
	}{
		{0, 0},
		{5999 * time.Millisecond, 0},
		{6 * time.Second, 1},
		{time.Minute, 10},
		{6 * time.Minute, 59},
		// 5 minutes each at 10 down to 3 a minute, then 20 minutes at the floor of 2.
		{time.Hour, 300},
	}
	for _, test := range tests {
		l := holding("ana", "p1")
		paid := l.PayPassive(scoring, after(test.after))
		if got := paid["ana"]; got != test.want {
			t.Errorf("after %v PayPassive paid %d, want %d", test.after, got, test.want)
		}
		if got := l.Score("ana"); got != test.want {
			t.Errorf("after %v the score is %d, want %d", test.after, got, test.want)
		}
		if test.want == 0 && len(paid) != 0 {
			t.Errorf("after %v PayPassive returned %v, want nobody", test.after, paid)
		}
	}
}

func TestPayPassiveHowOftenMakesNoDifference(t *testing.T) {
	scoring := model.DefaultConfig().Scoring
	l := holding("ana", "p1")
	total := 0
	for elapsed := time.Duration(0); elapsed < time.Hour; elapsed += 700 * time.Millisecond {
		total += l.PayPassive(scoring, after(elapsed))["ana"]
	}
	total += l.PayPassive(scoring, after(time.Hour))["ana"]
	if total != 300 || l.Score("ana") != 300 {
		t.Errorf("paying every 700 ms gave %d (score %d), want 300", total, l.Score("ana"))
	}
}

func TestPayPassiveNeverPaysTwice(t *testing.T) {
	scoring := model.DefaultConfig().Scoring
	l := holding("ana", "p1")
	l.PayPassive(scoring, after(2*time.Minute))
	for _, again := range []time.Duration{2 * time.Minute, time.Minute, -time.Minute} {
		if paid := l.PayPassive(scoring, after(again)); len(paid) != 0 {
			t.Errorf("PayPassive at %v paid %v again", again, paid)
		}
	}
	if got := l.PayPassive(scoring, after(3*time.Minute))["ana"]; got != 10 {
		t.Errorf("the next minute paid %d, want 10", got)
	}
}

func TestPayPassiveAddsUpFlags(t *testing.T) {
	l := NewLedger(nil, []model.FlagRecord{
		flagOf("ana", "p1"), flagOf("ana", "p2"), flagOf("bo", "p3"),
	}, nil)
	paid := l.PayPassive(model.DefaultConfig().Scoring, after(time.Minute))
	if want := map[model.PlayerID]int{"ana": 20, "bo": 10}; !maps.Equal(paid, want) {
		t.Errorf("PayPassive = %v, want %v", paid, want)
	}
}

func TestPayPassiveAfterSettingsChange(t *testing.T) {
	scoring := model.DefaultConfig().Scoring
	l := holding("ana", "p1")
	l.PayPassive(scoring, after(time.Minute))

	scoring.PassivePointsPerMinute, scoring.PassiveDecayPoints = 30, 0
	if got := l.PayPassive(scoring, after(2*time.Minute))["ana"]; got != 30 {
		t.Errorf("the minute after the change paid %d, want 30", got)
	}
	if got := l.Score("ana"); got != 40 {
		t.Errorf("score = %d, want 40", got)
	}
}

func TestClearCooldowns(t *testing.T) {
	l := NewLedger(
		[]model.PlayerRecord{{ID: "ana", Score: 70}},
		[]model.FlagRecord{flagOf("ana", "p1")},
		[]model.CooldownRecord{
			{PlayerID: "bo", POIID: "p1", EndsAt: after(time.Hour)},
			{PlayerID: "bo", POIID: "p2", EndsAt: after(time.Hour)},
			{PlayerID: "cy", POIID: "p1", EndsAt: after(time.Hour)},
			{PlayerID: "di", POIID: "p1", EndsAt: start}, // already over
		},
	)
	if got := l.ClearCooldowns(start); !slices.Equal(got, []model.PlayerID{"bo", "cy"}) {
		t.Errorf("players = %v, want bo and cy", got)
	}
	if cooldowns := l.Cooldowns(start); len(cooldowns) != 0 {
		t.Errorf("cooldowns after ClearCooldowns = %v", cooldowns)
	}
	if flags := l.Flags(); len(flags) != 1 || l.Score("ana") != 70 {
		t.Errorf("flags = %v, score = %d", flags, l.Score("ana"))
	}
}

func TestClear(t *testing.T) {
	l := NewLedger(
		[]model.PlayerRecord{{ID: "ana", Score: 70}},
		[]model.FlagRecord{flagOf("ana", "p1")},
		[]model.CooldownRecord{{PlayerID: "bo", POIID: "p1", EndsAt: after(time.Hour)}},
	)
	l.Clear()

	if flags := l.Flags(); len(flags) != 0 {
		t.Errorf("flags after Clear = %v", flags)
	}
	if cooldowns := l.Cooldowns(start); len(cooldowns) != 0 {
		t.Errorf("cooldowns after Clear = %v", cooldowns)
	}
	if got := l.Score("ana"); got != 70 {
		t.Errorf("score after Clear = %d, want 70", got)
	}
	// A resumed game must not pay for the pause.
	if paid := l.PayPassive(model.DefaultConfig().Scoring, after(time.Hour)); len(paid) != 0 {
		t.Errorf("PayPassive after Clear paid %v", paid)
	}
}

func TestRemoveFlag(t *testing.T) {
	l := NewLedger(nil, []model.FlagRecord{flagOf("ana", "p1"), flagOf("ana", "p2")}, nil)
	l.RemoveFlag("p1")
	l.RemoveFlag("unheld")

	if _, held := l.Holder("p1"); held {
		t.Error("p1 is still held")
	}
	if flag, held := l.Holder("p2"); !held || flag.HolderID != "ana" {
		t.Errorf("Holder(p2) = %v, %v, want ana", flag, held)
	}
}

func TestNewLedgerRestoresSavedState(t *testing.T) {
	scoring := model.DefaultConfig().Scoring
	flag := flagOf("ana", "p1")
	flag.PassivePaidUntil = after(time.Minute)
	cooldown := model.CooldownRecord{PlayerID: "ana", POIID: "p2", EndsAt: after(time.Hour)}
	l := NewLedger([]model.PlayerRecord{{ID: "ana", Score: 10}}, []model.FlagRecord{flag}, []model.CooldownRecord{cooldown})

	if got := l.Flags(); !slices.Equal(got, []model.FlagRecord{flag}) {
		t.Errorf("Flags() = %v, want %v", got, flag)
	}
	if got := l.Cooldowns(start); !slices.Equal(got, []model.CooldownRecord{cooldown}) {
		t.Errorf("Cooldowns() = %v, want %v", got, cooldown)
	}
	// Only the minute not paid before the restart is paid.
	l.PayPassive(scoring, after(2*time.Minute))
	if got := l.Score("ana"); got != 20 {
		t.Errorf("score = %d, want 20", got)
	}
}

func TestFlagsAreOrderedCopies(t *testing.T) {
	l := NewLedger(nil, []model.FlagRecord{flagOf("ana", "p3"), flagOf("bo", "p1"), flagOf("cy", "p2")}, nil)
	flags := l.Flags()
	if got := []model.POIID{flags[0].POIID, flags[1].POIID, flags[2].POIID}; !slices.Equal(got, []model.POIID{"p1", "p2", "p3"}) {
		t.Errorf("Flags() are ordered %v", got)
	}
	flags[0].HolderID = "thief"
	if flag, _ := l.Holder("p1"); flag.HolderID != "bo" {
		t.Errorf("changing what Flags() returned changed the ledger: %v", flag)
	}
}

// start is when the flags of these tests were captured.
const start = model.UnixMs(1_800_000_000_000)

func after(d time.Duration) model.UnixMs {
	return start + model.UnixMs(d.Milliseconds())
}

func flagOf(player model.PlayerID, poi model.POIID) model.FlagRecord {
	return model.FlagRecord{POIID: poi, HolderID: player, TimeMs: 30_000, CapturedAt: start, PassivePaidUntil: start}
}

// holding returns a ledger in which a player has just captured a flag.
func holding(player model.PlayerID, poi model.POIID) *Ledger {
	return NewLedger(nil, []model.FlagRecord{flagOf(player, poi)}, nil)
}
