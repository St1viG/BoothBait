package boss_test

import (
	"errors"
	"slices"
	"testing"
	"time"

	"BoothBait/internal/boss"
	"BoothBait/internal/model"
)

// settings are the defaults, whose numbers the expectations below are worked
// from. They are written out so that balancing the game does not break the tests
// of the math.
func settings() model.CombatConfig {
	return model.CombatConfig{
		PlayerHealth:     100,
		BossHealth:       130,
		BossHealthByBoss: map[model.BossID]int{},
		CorrectDamage:    10,
		CritTiers: []model.CritTier{
			{MinStacks: 3, Damage: 15},
			{MinStacks: 6, Damage: 20},
		},
		WrongDamage:            20,
		MissedDamage:           10,
		EscalationStepMs:       model.ToMillis(20 * time.Second),
		DamageGrowthPercent:    25,
		QuestionsPerDifficulty: 4,
	}
}

func fighter(combat model.CombatConfig) model.Fighter {
	f := model.Fighter{PlayerID: "p1", Status: model.FighterFighting}
	boss.Prepare(&f, combat, "clion")
	return f
}

func resolve(t *testing.T, f *model.Fighter, combat model.CombatConfig, outcome model.AnswerOutcome, sinceStart time.Duration) boss.Hit {
	t.Helper()
	hit, err := boss.Resolve(f, combat, outcome, sinceStart)
	if err != nil {
		t.Fatalf("Resolve(%s, %v) = %v", outcome, sinceStart, err)
	}
	return hit
}

func TestPrepare(t *testing.T) {
	combat := settings()
	combat.BossHealthByBoss["pycharm"] = 200
	tests := []struct {
		boss model.BossID
		want int
	}{
		{"clion", 130},
		{"pycharm", 200},
	}
	for _, test := range tests {
		f := model.Fighter{PlayerID: "p1", Username: "Ana", Status: model.FighterWaiting, Health: 3, Stacks: 7}
		boss.Prepare(&f, combat, test.boss)
		want := model.Fighter{
			PlayerID: "p1", Username: "Ana", Status: model.FighterWaiting,
			Health: 100, MaxHealth: 100, BossHealth: test.want, BossMaxHealth: test.want,
		}
		if f != want {
			t.Errorf("Prepare(%s) = %+v, want %+v", test.boss, f, want)
		}
	}
}

func TestUnbrokenChainBuildsCritsAndKills(t *testing.T) {
	combat := settings()
	f := fighter(combat)
	var damage []int
	var crits []bool
	for f.BossHealth > 0 {
		hit := resolve(t, &f, combat, model.AnswerCorrect, 0)
		damage = append(damage, hit.BossDamage)
		crits = append(crits, hit.Crit)
		if hit.BossKilled != (f.BossHealth == 0) || hit.PlayerKilled || hit.PlayerDamage != 0 {
			t.Fatalf("hit %d = %+v with %d boss health left", len(damage), hit, f.BossHealth)
		}
	}
	// The ninth answer finds 5 health left, and counts only that.
	if want := []int{10, 10, 15, 15, 15, 20, 20, 20, 5}; !slices.Equal(damage, want) {
		t.Errorf("damage = %v, want %v", damage, want)
	}
	if want := []bool{false, false, true, true, true, true, true, true, true}; !slices.Equal(crits, want) {
		t.Errorf("crits = %v, want %v", crits, want)
	}
	if f.Stacks != 9 || f.Health != 100 {
		t.Errorf("stacks = %d and health = %d, want 9 and 100", f.Stacks, f.Health)
	}
}

func TestMistakesHurtThePlayerAndResetStacks(t *testing.T) {
	tests := []struct {
		outcome model.AnswerOutcome
		damage  int
	}{
		{model.AnswerWrong, 20},
		{model.AnswerMissed, 10},
	}
	for _, test := range tests {
		combat := settings()
		f := fighter(combat)
		for range 4 {
			resolve(t, &f, combat, model.AnswerCorrect, 0)
		}
		bossBefore := f.BossHealth

		hit := resolve(t, &f, combat, test.outcome, 0)
		if hit != (boss.Hit{PlayerDamage: test.damage}) {
			t.Errorf("%s: hit = %+v, want %d player damage only", test.outcome, hit, test.damage)
		}
		if f.Health != 100-test.damage || f.Stacks != 0 || f.BossHealth != bossBefore {
			t.Errorf("%s: fighter = %+v", test.outcome, f)
		}

		// The chain starts over, so the next hit is an ordinary one.
		next := resolve(t, &f, combat, model.AnswerCorrect, 0)
		if next.BossDamage != 10 || next.Crit || f.Stacks != 1 {
			t.Errorf("%s: next hit = %+v with %d stacks", test.outcome, next, f.Stacks)
		}
	}
}

func TestDamageGrowsWithTheRound(t *testing.T) {
	tests := []struct {
		name       string
		outcome    model.AnswerOutcome
		stacks     int
		sinceStart time.Duration
		want       int
	}{
		{"before the start", model.AnswerCorrect, 0, -30 * time.Second, 10},
		{"at the start", model.AnswerCorrect, 0, 0, 10},
		{"just short of a step", model.AnswerCorrect, 0, 20*time.Second - time.Millisecond, 10},
		{"one step, rounded down", model.AnswerCorrect, 0, 20 * time.Second, 12},
		{"two steps, not compounded", model.AnswerCorrect, 0, 40 * time.Second, 15},
		{"three steps, rounded down", model.AnswerCorrect, 0, time.Minute, 17},
		{"a long round", model.AnswerCorrect, 0, 5 * time.Minute, 47},
		{"a crit grows too", model.AnswerCorrect, 2, 20 * time.Second, 18},
		{"the top crit grows too", model.AnswerCorrect, 5, 40 * time.Second, 30},
		{"a wrong answer", model.AnswerWrong, 0, 20 * time.Second, 25},
		{"a missed question", model.AnswerMissed, 0, 20 * time.Second, 12},
		{"a missed question later", model.AnswerMissed, 0, 2 * time.Minute, 25},
	}
	for _, test := range tests {
		combat := settings()
		f := fighter(combat)
		f.Stacks = test.stacks
		hit := resolve(t, &f, combat, test.outcome, test.sinceStart)
		got := hit.BossDamage + hit.PlayerDamage
		if got != test.want {
			t.Errorf("%s: damage = %d, want %d", test.name, got, test.want)
		}
	}
}

func TestZeroGrowthKeepsDamageFlat(t *testing.T) {
	combat := settings()
	combat.DamageGrowthPercent = 0
	f := fighter(combat)
	if hit := resolve(t, &f, combat, model.AnswerWrong, time.Hour); hit.PlayerDamage != 20 {
		t.Errorf("damage = %d, want 20", hit.PlayerDamage)
	}
}

func TestWithoutCritTiersEveryHitIsOrdinary(t *testing.T) {
	combat := settings()
	combat.CritTiers = nil
	f := fighter(combat)
	for range 8 {
		if hit := resolve(t, &f, combat, model.AnswerCorrect, 0); hit.BossDamage != 10 || hit.Crit {
			t.Fatalf("hit at %d stacks = %+v", f.Stacks, hit)
		}
	}
}

func TestFinalBlowKillsThePlayer(t *testing.T) {
	combat := settings()
	f := fighter(combat)
	f.Health = 5
	hit := resolve(t, &f, combat, model.AnswerWrong, 0)
	if hit != (boss.Hit{PlayerDamage: 5, PlayerKilled: true}) || f.Health != 0 {
		t.Errorf("hit = %+v and health = %d, want 5 damage, killed, 0 health", hit, f.Health)
	}
}

func TestResolveRefuses(t *testing.T) {
	combat := settings()
	dead := fighter(combat)
	dead.Health = 0
	won := fighter(combat)
	won.BossHealth = 0
	fighting := fighter(combat)
	fighting.Stacks = 4

	tests := []struct {
		name    string
		fighter model.Fighter
		outcome model.AnswerOutcome
		over    bool
	}{
		{"a dead player", dead, model.AnswerCorrect, true},
		{"a killed boss", won, model.AnswerMissed, true},
		{"a fighter never prepared", model.Fighter{}, model.AnswerCorrect, true},
		{"no outcome", fighting, "", false},
		{"an unknown outcome", fighting, "skipped", false},
	}
	for _, test := range tests {
		f := test.fighter
		hit, err := boss.Resolve(&f, combat, test.outcome, 0)
		if err == nil || errors.Is(err, boss.ErrOver) != test.over {
			t.Errorf("%s: error = %v, want ErrOver: %t", test.name, err, test.over)
		}
		if hit != (boss.Hit{}) || f != test.fighter {
			t.Errorf("%s: hit = %+v and fighter = %+v, want nothing to happen", test.name, hit, f)
		}
	}
}

// Whatever a player does, health stays in range, every question costs one side
// something and the fight ends.
func FuzzFightEnds(f *testing.F) {
	f.Add([]byte{0}, int64(0))
	f.Add([]byte{1}, int64(3*time.Second))
	f.Add([]byte{2}, int64(8*time.Second))
	f.Add([]byte{0, 0, 0, 1, 0, 2}, int64(time.Hour))
	f.Fuzz(func(t *testing.T, answers []byte, pace int64) {
		if len(answers) == 0 {
			return
		}
		pace = min(max(pace, 0), int64(time.Hour))
		combat := model.DefaultConfig().Combat
		player := fighter(combat)
		outcomes := []model.AnswerOutcome{model.AnswerCorrect, model.AnswerWrong, model.AnswerMissed}
		// Even with no growth, this many questions use up one side's health.
		limit := player.MaxHealth/combat.MissedDamage + player.BossMaxHealth/combat.CorrectDamage + 2

		for question := 0; player.Health > 0 && player.BossHealth > 0; question++ {
			if question == limit {
				t.Fatalf("fight still running after %d questions: %+v", limit, player)
			}
			before := player
			outcome := outcomes[int(answers[question%len(answers)])%len(outcomes)]
			hit := resolve(t, &player, combat, outcome, time.Duration(question)*time.Duration(pace))
			lost := (before.Health - player.Health) + (before.BossHealth - player.BossHealth)
			if lost <= 0 || lost != hit.PlayerDamage+hit.BossDamage {
				t.Fatalf("%s took %d health, hit = %+v", outcome, lost, hit)
			}
			if player.Health < 0 || player.BossHealth < 0 || player.Health > before.Health || player.BossHealth > before.BossHealth {
				t.Fatalf("health out of range: %+v", player)
			}
		}
	})
}
