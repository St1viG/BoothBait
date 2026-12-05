package model

import (
	"encoding/json/v2"
	"reflect"
	"strings"
	"testing"
	"time"
)

func TestDefaultConfigIsValid(t *testing.T) {
	if err := DefaultConfig().Validate(); err != nil {
		t.Fatalf("DefaultConfig().Validate() = %v, want nil", err)
	}
}

// The values the game rules in docs/features fix.
func TestDefaultConfigFollowsRules(t *testing.T) {
	config := DefaultConfig()
	tests := []struct {
		name string
		got  Millis
		want time.Duration
	}{
		{"join window", config.Rounds.JoinWindowMs, 15 * time.Second},
		{"cooldown", config.Rounds.CooldownMs, 15 * time.Minute},
		{"fight cutoff", config.Rounds.FightCutoffMs, 3 * time.Minute},
		{"flag reset", config.Rounds.FlagResetIntervalMs, 2 * time.Hour},
	}
	for _, test := range tests {
		if got := test.got.Duration(); got != test.want {
			t.Errorf("%s = %v, want %v", test.name, got, test.want)
		}
	}
	if MaxFighters != 5 {
		t.Errorf("MaxFighters = %d, want 5", MaxFighters)
	}
	if config.Combat.WrongDamage <= config.Combat.MissedDamage {
		t.Errorf("wrong damage %d must be heavier than missed damage %d",
			config.Combat.WrongDamage, config.Combat.MissedDamage)
	}
}

func TestDefaultConfigReturnsCopies(t *testing.T) {
	first := DefaultConfig()
	first.Combat.CritTiers[0].Damage = 999
	first.Combat.BossHealthByBoss["clion"] = 999

	second := DefaultConfig()
	if got := second.Combat.CritTiers[0].Damage; got == 999 {
		t.Error("DefaultConfig() shares CritTiers between calls")
	}
	if _, ok := second.Combat.BossHealthByBoss["clion"]; ok {
		t.Error("DefaultConfig() shares BossHealthByBoss between calls")
	}
}

func TestConfigValidateRejects(t *testing.T) {
	zero := UnixMs(0)
	tests := []struct {
		name   string
		change func(*Config)
		want   string
	}{
		{"no join window", func(c *Config) { c.Rounds.JoinWindowMs = 0 }, "rounds.joinWindowMs"},
		{"no question time", func(c *Config) { c.Rounds.QuestionTimeMs = 0 }, "rounds.questionTimeMs"},
		{"negative cooldown", func(c *Config) { c.Rounds.CooldownMs = -1 }, "rounds.cooldownMs"},
		{"negative cutoff", func(c *Config) { c.Rounds.FightCutoffMs = -1 }, "rounds.fightCutoffMs"},
		{"no reset interval", func(c *Config) { c.Rounds.FlagResetIntervalMs = 0 }, "rounds.flagResetIntervalMs"},
		{"no QR refresh", func(c *Config) { c.Rounds.QRRefreshMs = 0 }, "rounds.qrRefreshMs"},
		{"dead player", func(c *Config) { c.Combat.PlayerHealth = 0 }, "combat.playerHealth"},
		{"dead boss", func(c *Config) { c.Combat.BossHealth = 0 }, "combat.bossHealth"},
		{"dead boss override", func(c *Config) { c.Combat.BossHealthByBoss["clion"] = 0 }, "combat.bossHealthByBoss.clion"},
		{"harmless answer", func(c *Config) { c.Combat.CorrectDamage = 0 }, "combat.correctDamage"},
		{"weak crit", func(c *Config) { c.Combat.CritTiers = []CritTier{{MinStacks: 3, Damage: 10}} }, "combat.critTiers[0].damage"},
		{"crit without stacks", func(c *Config) { c.Combat.CritTiers = []CritTier{{MinStacks: 0, Damage: 15}} }, "combat.critTiers[0].minStacks"},
		{"unordered crits", func(c *Config) {
			c.Combat.CritTiers = []CritTier{{MinStacks: 6, Damage: 15}, {MinStacks: 3, Damage: 20}}
		}, "combat.critTiers[1].minStacks"},
		{"free miss", func(c *Config) { c.Combat.MissedDamage = 0 }, "combat.missedDamage"},
		{"miss heavier than wrong", func(c *Config) { c.Combat.MissedDamage = c.Combat.WrongDamage + 1 }, "combat.wrongDamage"},
		{"no escalation step", func(c *Config) { c.Combat.EscalationStepMs = 0 }, "combat.escalationStepMs"},
		{"shrinking damage", func(c *Config) { c.Combat.DamageGrowthPercent = -1 }, "combat.damageGrowthPercent"},
		{"no questions per level", func(c *Config) { c.Combat.QuestionsPerDifficulty = 0 }, "combat.questionsPerDifficulty"},
		{"negative capture", func(c *Config) { c.Scoring.CapturePoints = -1 }, "scoring.capturePoints"},
		{"negative penalty", func(c *Config) { c.Scoring.DeathPenaltyPoints = -1 }, "scoring.deathPenaltyPoints"},
		{"floor above rate", func(c *Config) { c.Scoring.PassiveFloorPointsPerMinute = 11 }, "scoring.passiveFloorPointsPerMinute"},
		{"negative decay", func(c *Config) { c.Scoring.PassiveDecayPoints = -1 }, "scoring.passiveDecayPoints"},
		{"no decay period", func(c *Config) { c.Scoring.PassiveDecayEveryMs = 0 }, "scoring.passiveDecayEveryMs"},
		{"zero game end", func(c *Config) { c.Schedule.GameEndAt = &zero }, "schedule.gameEndAt"},
		{"backwards peace", func(c *Config) { c.Schedule.PeaceWindows = []PeaceWindow{{StartAt: 20, EndAt: 10}} }, "schedule.peaceWindows[0].endAt"},
		{"overlapping peace", func(c *Config) {
			c.Schedule.PeaceWindows = []PeaceWindow{{StartAt: 30, EndAt: 40}, {StartAt: 10, EndAt: 31}}
		}, "must not overlap"},
		{"place zero", func(c *Config) { c.Prizes = []Prize{{Place: 0, Name: "Mug"}} }, "prizes[0].place"},
		{"repeated place", func(c *Config) {
			c.Prizes = []Prize{{Place: 1, Name: "Mug"}, {Place: 1, Name: "Cap"}}
		}, "prizes[1].place"},
		{"nameless prize", func(c *Config) { c.Prizes = []Prize{{Place: 1, Name: "  "}} }, "prizes[0].name"},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			config := DefaultConfig()
			test.change(&config)
			err := config.Validate()
			if err == nil {
				t.Fatalf("Validate() = nil, want an error about %s", test.want)
			}
			if !strings.Contains(err.Error(), test.want) {
				t.Errorf("Validate() = %q, want it to mention %s", err, test.want)
			}
		})
	}
}

func TestConfigValidateAllows(t *testing.T) {
	end := UnixMs(100)
	tests := []struct {
		name   string
		change func(*Config)
	}{
		{"no cooldown", func(c *Config) { c.Rounds.CooldownMs = 0 }},
		{"no cutoff", func(c *Config) { c.Rounds.FightCutoffMs = 0 }},
		{"no crits", func(c *Config) { c.Combat.CritTiers = nil }},
		{"no escalation", func(c *Config) { c.Combat.DamageGrowthPercent = 0 }},
		{"no points", func(c *Config) { c.Scoring = ScoringConfig{PassiveDecayEveryMs: 1} }},
		{"scheduled end", func(c *Config) { c.Schedule.GameEndAt = &end }},
		{"back to back peace", func(c *Config) {
			c.Schedule.PeaceWindows = []PeaceWindow{{StartAt: 20, EndAt: 30}, {StartAt: 10, EndAt: 20}}
		}},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			config := DefaultConfig()
			test.change(&config)
			if err := config.Validate(); err != nil {
				t.Errorf("Validate() = %v, want nil", err)
			}
		})
	}
}

func TestConfigValidateReportsEveryProblem(t *testing.T) {
	config := DefaultConfig()
	config.Rounds.JoinWindowMs = 0
	config.Combat.PlayerHealth = 0

	err := config.Validate()
	if err == nil {
		t.Fatal("Validate() = nil, want two problems")
	}
	for _, want := range []string{"rounds.joinWindowMs", "combat.playerHealth"} {
		if !strings.Contains(err.Error(), want) {
			t.Errorf("Validate() = %q, want it to mention %s", err, want)
		}
	}
}

func TestConfigValidateKeepsPeaceWindowOrder(t *testing.T) {
	config := DefaultConfig()
	config.Schedule.PeaceWindows = []PeaceWindow{{StartAt: 30, EndAt: 40}, {StartAt: 10, EndAt: 20}}
	if err := config.Validate(); err != nil {
		t.Fatalf("Validate() = %v, want nil", err)
	}
	if got := config.Schedule.PeaceWindows[0].StartAt; got != 30 {
		t.Errorf("Validate() reordered the peace windows, first now starts at %d", got)
	}
}

func TestConfigJSONRoundTrip(t *testing.T) {
	want := DefaultConfig()
	data, err := json.Marshal(want)
	if err != nil {
		t.Fatal(err)
	}
	for _, part := range []string{`"joinWindowMs":15000`, `"gameEndAt":null`, `"peaceWindows":[]`, `"bossHealthByBoss":{}`, `"prizes":[]`} {
		if !strings.Contains(string(data), part) {
			t.Errorf("config JSON %s does not contain %s", data, part)
		}
	}

	var got Config
	if err := json.Unmarshal(data, &got, json.RejectUnknownMembers(true)); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("round trip gave %+v, want %+v", got, want)
	}
}

func TestHealthFor(t *testing.T) {
	combat := DefaultConfig().Combat
	combat.BossHealthByBoss["rustrover"] = 200

	if got := combat.HealthFor("rustrover"); got != 200 {
		t.Errorf("HealthFor(rustrover) = %d, want 200", got)
	}
	if got := combat.HealthFor("clion"); got != combat.BossHealth {
		t.Errorf("HealthFor(clion) = %d, want %d", got, combat.BossHealth)
	}
}

func TestTimeConversions(t *testing.T) {
	instant := time.Date(2026, 12, 5, 18, 30, 0, 123_456_789, time.UTC)
	if got, want := ToUnixMs(instant).Time(), instant.Truncate(time.Millisecond); !got.Equal(want) {
		t.Errorf("ToUnixMs(%v).Time() = %v, want %v", instant, got, want)
	}
	if got := ToMillis(1500 * time.Microsecond); got != 1 {
		t.Errorf("ToMillis(1.5ms) = %d, want 1", got)
	}
	if got := Millis(1500).Duration(); got != 1500*time.Millisecond {
		t.Errorf("Millis(1500).Duration() = %v, want 1.5s", got)
	}
}
