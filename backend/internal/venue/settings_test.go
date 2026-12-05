package venue

import (
	"errors"
	"fmt"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"

	"BoothBait/internal/model"
)

func mustSettings(t *testing.T) *Settings {
	t.Helper()
	s, err := NewSettings(nil)
	if err != nil {
		t.Fatalf("NewSettings: %v", err)
	}
	return s
}

// invalidConfig asserts that err is an invalid_config APIError and returns its
// message.
func invalidConfig(t *testing.T, err error) string {
	t.Helper()
	var apiErr model.APIError
	if !errors.As(err, &apiErr) || apiErr.Code != model.ErrInvalidConfig {
		t.Fatalf("error = %v, want invalid_config", err)
	}
	return apiErr.Message
}

func TestSettingsStartWithTheDefaults(t *testing.T) {
	s := mustSettings(t)
	if got := s.Config(); !reflect.DeepEqual(got, model.DefaultConfig()) {
		t.Errorf("Config() = %+v, want the defaults", got)
	}
	if err := CheckConfig(model.DefaultConfig()); err != nil {
		t.Errorf("the defaults are not valid: %v", err)
	}
}

func TestNewSettingsKeepsSavedAndRefusesInvalid(t *testing.T) {
	saved := model.DefaultConfig()
	saved.Rounds.JoinWindowMs = model.ToMillis(30 * time.Second)
	s, err := NewSettings(&saved)
	if err != nil {
		t.Fatalf("NewSettings: %v", err)
	}
	if got := s.Config().Rounds.JoinWindowMs; got != saved.Rounds.JoinWindowMs {
		t.Errorf("joinWindowMs = %d, want the saved one", got)
	}

	saved.Rounds.JoinWindowMs = 0
	if _, err := NewSettings(&saved); err == nil {
		t.Error("NewSettings accepted an invalid config")
	}
}

func TestSetReplacesEverySetting(t *testing.T) {
	s := mustSettings(t)
	cfg := model.DefaultConfig()
	end := model.UnixMs(1_800_000_000_000)
	cfg.Rounds.JoinWindowMs = model.ToMillis(20 * time.Second)
	cfg.Combat.BossHealthByBoss = map[model.BossID]int{"clion": 200}
	cfg.Combat.CritTiers = []model.CritTier{{MinStacks: 2, Damage: 12}}
	cfg.Scoring.CapturePoints = 250
	cfg.Schedule.GameEndAt = &end
	cfg.Schedule.PeaceWindows = []model.PeaceWindow{{StartAt: 1_000, EndAt: 2_000}}
	cfg.Prizes = []model.Prize{{Place: 1, Name: "Laptop"}}
	if err := s.Set(cfg); err != nil {
		t.Fatalf("Set: %v", err)
	}
	if got := s.Config(); !reflect.DeepEqual(got, cfg) {
		t.Errorf("Config() = %+v, want %+v", got, cfg)
	}
}

func TestSetMakesNullListsEmpty(t *testing.T) {
	s := mustSettings(t)
	cfg := model.DefaultConfig()
	cfg.Combat.BossHealthByBoss = nil
	cfg.Combat.CritTiers = nil
	cfg.Schedule.PeaceWindows = nil
	cfg.Prizes = nil
	if err := s.Set(cfg); err != nil {
		t.Fatalf("Set: %v", err)
	}
	got := s.Config()
	if got.Combat.BossHealthByBoss == nil || got.Combat.CritTiers == nil ||
		got.Schedule.PeaceWindows == nil || got.Prizes == nil {
		t.Errorf("nil list or map kept: %+v", got)
	}
}

func TestConfigIsADeepCopy(t *testing.T) {
	s := mustSettings(t)
	cfg := model.DefaultConfig()
	end := model.UnixMs(1_800_000_000_000)
	cfg.Combat.BossHealthByBoss = map[model.BossID]int{"clion": 200}
	cfg.Schedule.GameEndAt = &end
	cfg.Schedule.PeaceWindows = []model.PeaceWindow{{StartAt: 1_000, EndAt: 2_000}}
	cfg.Prizes = []model.Prize{{Place: 1, Name: "Laptop"}}
	if err := s.Set(cfg); err != nil {
		t.Fatalf("Set: %v", err)
	}

	// Changing what was given to Set changes nothing inside.
	cfg.Combat.BossHealthByBoss["clion"] = 1
	end = 5
	cfg.Combat.CritTiers[0].Damage = 1
	cfg.Prizes[0].Name = "changed"

	// Nor does changing what Config returned.
	got := s.Config()
	got.Combat.BossHealthByBoss["clion"] = 2
	*got.Schedule.GameEndAt = 6
	got.Schedule.PeaceWindows[0].StartAt = 7
	got.Prizes[0].Name = "also changed"
	got.Combat.CritTiers[0].MinStacks = 99

	want := model.DefaultConfig()
	again := s.Config()
	if again.Combat.BossHealthByBoss["clion"] != 200 || *again.Schedule.GameEndAt != 1_800_000_000_000 ||
		again.Schedule.PeaceWindows[0].StartAt != 1_000 || again.Prizes[0].Name != "Laptop" ||
		!reflect.DeepEqual(again.Combat.CritTiers, want.Combat.CritTiers) {
		t.Errorf("settings changed through a copy: %+v", again)
	}
}

func TestEverySettingIsValidated(t *testing.T) {
	end := model.UnixMs(5_000_000_000_000)
	tests := []struct {
		name   string
		change func(*model.Config)
		want   string
	}{
		{"join window zero", func(c *model.Config) { c.Rounds.JoinWindowMs = 0 }, "rounds.joinWindowMs"},
		{"join window short", func(c *model.Config) { c.Rounds.JoinWindowMs = 10 }, "rounds.joinWindowMs"},
		{"join window long", func(c *model.Config) { c.Rounds.JoinWindowMs = model.ToMillis(time.Hour) }, "rounds.joinWindowMs"},
		{"question time zero", func(c *model.Config) { c.Rounds.QuestionTimeMs = 0 }, "rounds.questionTimeMs"},
		{"question time long", func(c *model.Config) { c.Rounds.QuestionTimeMs = model.ToMillis(time.Hour) }, "rounds.questionTimeMs"},
		{"cooldown negative", func(c *model.Config) { c.Rounds.CooldownMs = -1 }, "rounds.cooldownMs"},
		{"cooldown long", func(c *model.Config) { c.Rounds.CooldownMs = model.ToMillis(48 * time.Hour) }, "rounds.cooldownMs"},
		{"cutoff negative", func(c *model.Config) { c.Rounds.FightCutoffMs = -1 }, "rounds.fightCutoffMs"},
		{"cutoff long", func(c *model.Config) { c.Rounds.FightCutoffMs = model.ToMillis(3 * time.Hour) }, "rounds.fightCutoffMs"},
		{"flag reset zero", func(c *model.Config) { c.Rounds.FlagResetIntervalMs = 0 }, "rounds.flagResetIntervalMs"},
		{"flag reset short", func(c *model.Config) { c.Rounds.FlagResetIntervalMs = 1000 }, "rounds.flagResetIntervalMs"},
		{"flag reset long", func(c *model.Config) { c.Rounds.FlagResetIntervalMs = model.ToMillis(72 * time.Hour) }, "rounds.flagResetIntervalMs"},
		{"qr refresh zero", func(c *model.Config) { c.Rounds.QRRefreshMs = 0 }, "rounds.qrRefreshMs"},
		{"qr refresh short", func(c *model.Config) { c.Rounds.QRRefreshMs = 50 }, "rounds.qrRefreshMs"},
		{"qr refresh long", func(c *model.Config) { c.Rounds.QRRefreshMs = model.ToMillis(5 * time.Hour) }, "rounds.qrRefreshMs"},
		{"player health zero", func(c *model.Config) { c.Combat.PlayerHealth = 0 }, "combat.playerHealth"},
		{"player health huge", func(c *model.Config) { c.Combat.PlayerHealth = 10_000_000 }, "combat.playerHealth"},
		{"boss health zero", func(c *model.Config) { c.Combat.BossHealth = 0 }, "combat.bossHealth"},
		{"boss health huge", func(c *model.Config) { c.Combat.BossHealth = 10_000_000 }, "combat.bossHealth"},
		{"boss health of one boss", func(c *model.Config) { c.Combat.BossHealthByBoss = map[model.BossID]int{"clion": 0} }, "combat.bossHealthByBoss.clion"},
		{"boss health of one boss huge", func(c *model.Config) { c.Combat.BossHealthByBoss = map[model.BossID]int{"clion": 10_000_000} }, "combat.bossHealthByBoss.clion"},
		{"boss id", func(c *model.Config) { c.Combat.BossHealthByBoss = map[model.BossID]int{"Not A Boss": 10} }, "bossHealthByBoss key"},
		{"correct damage zero", func(c *model.Config) { c.Combat.CorrectDamage = 0 }, "combat.correctDamage"},
		{"correct damage huge", func(c *model.Config) { c.Combat.CorrectDamage = 10_000_000 }, "combat.correctDamage"},
		{"crit not above damage", func(c *model.Config) { c.Combat.CritTiers = []model.CritTier{{MinStacks: 1, Damage: 5}} }, "combat.critTiers[0].damage"},
		{"crit stacks not rising", func(c *model.Config) {
			c.Combat.CritTiers = []model.CritTier{{MinStacks: 3, Damage: 15}, {MinStacks: 3, Damage: 20}}
		}, "combat.critTiers[1].minStacks"},
		{"crit stacks huge", func(c *model.Config) { c.Combat.CritTiers = []model.CritTier{{MinStacks: 5000, Damage: 15}} }, "combat.critTiers[0].minStacks"},
		{"too many crit tiers", func(c *model.Config) {
			c.Combat.CritTiers = nil
			for i := 1; i <= 11; i++ {
				c.Combat.CritTiers = append(c.Combat.CritTiers, model.CritTier{MinStacks: i, Damage: 10 + i})
			}
		}, "combat.critTiers must have at most"},
		{"missed damage zero", func(c *model.Config) { c.Combat.MissedDamage = 0 }, "combat.missedDamage"},
		{"wrong below missed", func(c *model.Config) { c.Combat.WrongDamage = 1 }, "combat.wrongDamage"},
		{"wrong damage huge", func(c *model.Config) { c.Combat.WrongDamage = 10_000_000 }, "combat.wrongDamage"},
		{"escalation step zero", func(c *model.Config) { c.Combat.EscalationStepMs = 0 }, "combat.escalationStepMs"},
		{"escalation step short", func(c *model.Config) { c.Combat.EscalationStepMs = 5 }, "combat.escalationStepMs"},
		{"growth negative", func(c *model.Config) { c.Combat.DamageGrowthPercent = -1 }, "combat.damageGrowthPercent"},
		{"growth huge", func(c *model.Config) { c.Combat.DamageGrowthPercent = 5000 }, "combat.damageGrowthPercent"},
		{"questions per difficulty zero", func(c *model.Config) { c.Combat.QuestionsPerDifficulty = 0 }, "combat.questionsPerDifficulty"},
		{"questions per difficulty huge", func(c *model.Config) { c.Combat.QuestionsPerDifficulty = 1000 }, "combat.questionsPerDifficulty"},
		{"capture points negative", func(c *model.Config) { c.Scoring.CapturePoints = -1 }, "scoring.capturePoints"},
		{"capture points huge", func(c *model.Config) { c.Scoring.CapturePoints = 100_000_000 }, "scoring.capturePoints"},
		{"death penalty negative", func(c *model.Config) { c.Scoring.DeathPenaltyPoints = -1 }, "scoring.deathPenaltyPoints"},
		{"passive negative", func(c *model.Config) { c.Scoring.PassivePointsPerMinute = -1 }, "scoring.passivePointsPerMinute"},
		{"passive huge", func(c *model.Config) { c.Scoring.PassivePointsPerMinute = 100_000_000 }, "scoring.passivePointsPerMinute"},
		{"floor above rate", func(c *model.Config) { c.Scoring.PassiveFloorPointsPerMinute = 50 }, "scoring.passiveFloorPointsPerMinute"},
		{"floor negative", func(c *model.Config) { c.Scoring.PassiveFloorPointsPerMinute = -1 }, "scoring.passiveFloorPointsPerMinute"},
		{"decay negative", func(c *model.Config) { c.Scoring.PassiveDecayPoints = -1 }, "scoring.passiveDecayPoints"},
		{"decay interval zero", func(c *model.Config) { c.Scoring.PassiveDecayEveryMs = 0 }, "scoring.passiveDecayEveryMs"},
		{"decay interval short", func(c *model.Config) { c.Scoring.PassiveDecayEveryMs = 10 }, "scoring.passiveDecayEveryMs"},
		{"game end not positive", func(c *model.Config) { c.Schedule.GameEndAt = new(model.UnixMs(0)) }, "schedule.gameEndAt"},
		{"game end far away", func(c *model.Config) { c.Schedule.GameEndAt = &end }, "schedule.gameEndAt"},
		{"peace window backwards", func(c *model.Config) {
			c.Schedule.PeaceWindows = []model.PeaceWindow{{StartAt: 2000, EndAt: 1000}}
		}, "schedule.peaceWindows[0].endAt"},
		{"peace windows overlap", func(c *model.Config) {
			c.Schedule.PeaceWindows = []model.PeaceWindow{{StartAt: 1000, EndAt: 3000}, {StartAt: 2000, EndAt: 4000}}
		}, "must not overlap"},
		{"peace window too long", func(c *model.Config) {
			c.Schedule.PeaceWindows = []model.PeaceWindow{{StartAt: 1000, EndAt: 1000 + model.UnixMs(30*24*time.Hour/time.Millisecond)}}
		}, "schedule.peaceWindows[0] must last at most"},
		{"too many peace windows", func(c *model.Config) {
			for i := range 101 {
				start := model.UnixMs(1000 + i*10_000)
				c.Schedule.PeaceWindows = append(c.Schedule.PeaceWindows, model.PeaceWindow{StartAt: start, EndAt: start + 1000})
			}
		}, "schedule.peaceWindows must have at most"},
		{"prize place zero", func(c *model.Config) { c.Prizes = []model.Prize{{Place: 0, Name: "x"}} }, "prizes[0].place"},
		{"prize place huge", func(c *model.Config) { c.Prizes = []model.Prize{{Place: 1000, Name: "x"}} }, "prizes[0].place must be at most"},
		{"prize place repeated", func(c *model.Config) {
			c.Prizes = []model.Prize{{Place: 1, Name: "x"}, {Place: 1, Name: "y"}}
		}, "prizes[1].place repeats"},
		{"prize name empty", func(c *model.Config) { c.Prizes = []model.Prize{{Place: 1, Name: "  "}} }, "prizes[0].name"},
		{"prize name long", func(c *model.Config) { c.Prizes = []model.Prize{{Place: 1, Name: strings.Repeat("x", 81)}} }, "prizes[0].name must be at most"},
		{"too many prizes", func(c *model.Config) {
			for i := 1; i <= 21; i++ {
				c.Prizes = append(c.Prizes, model.Prize{Place: i, Name: "x"})
			}
		}, "prizes must have at most"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := mustSettings(t)
			cfg := model.DefaultConfig()
			tt.change(&cfg)
			message := invalidConfig(t, s.Set(cfg))
			if !strings.Contains(message, tt.want) {
				t.Errorf("message %q does not name %q", message, tt.want)
			}
			if got := s.Config(); !reflect.DeepEqual(got, model.DefaultConfig()) {
				t.Errorf("a refused Set changed the settings")
			}
		})
	}
}

func TestSetNamesEverySettingThatIsWrong(t *testing.T) {
	s := mustSettings(t)
	cfg := model.DefaultConfig()
	cfg.Rounds.JoinWindowMs = 0
	cfg.Rounds.QRRefreshMs = model.ToMillis(10 * time.Hour)
	cfg.Combat.PlayerHealth = -5
	cfg.Scoring.PassiveDecayEveryMs = 0
	cfg.Prizes = []model.Prize{{Place: 0, Name: ""}}
	message := invalidConfig(t, s.Set(cfg))
	for _, want := range []string{
		"rounds.joinWindowMs", "rounds.qrRefreshMs", "combat.playerHealth",
		"scoring.passiveDecayEveryMs", "prizes[0].place", "prizes[0].name",
	} {
		if !strings.Contains(message, want) {
			t.Errorf("message %q does not name %q", message, want)
		}
	}
	if strings.Count(message, "; ") < 5 {
		t.Errorf("message %q does not list the problems one by one", message)
	}
}

func TestSettingsChangeCallsTheHookThenTheListeners(t *testing.T) {
	s := mustSettings(t)
	var order []string
	s.SetChanged(func(c model.Config) {
		order = append(order, fmt.Sprintf("hook %d", c.Scoring.CapturePoints))
	})
	cancelA := s.Subscribe(func(c model.Config) {
		order = append(order, fmt.Sprintf("a %d", c.Scoring.CapturePoints))
	})
	s.Subscribe(func(c model.Config) {
		order = append(order, fmt.Sprintf("b %d", c.Scoring.CapturePoints))
		c.Prizes = append(c.Prizes, model.Prize{Place: 9, Name: "listener's copy"})
	})

	cfg := model.DefaultConfig()
	cfg.Scoring.CapturePoints = 7
	if err := s.Set(cfg); err != nil {
		t.Fatal(err)
	}
	cancelA()
	cfg.Scoring.CapturePoints = 8
	if err := s.Set(cfg); err != nil {
		t.Fatal(err)
	}

	want := []string{"hook 7", "a 7", "b 7", "hook 8", "b 8"}
	if !reflect.DeepEqual(order, want) {
		t.Errorf("calls = %v, want %v", order, want)
	}
	if len(s.Config().Prizes) != 0 {
		t.Error("a listener changed the settings through its copy")
	}
}

func TestRefusedSetNotifiesNobody(t *testing.T) {
	s := mustSettings(t)
	calls := 0
	s.SetChanged(func(model.Config) { calls++ })
	s.Subscribe(func(model.Config) { calls++ })
	cfg := model.DefaultConfig()
	cfg.Combat.PlayerHealth = 0
	if err := s.Set(cfg); err == nil {
		t.Fatal("Set accepted an invalid config")
	}
	if calls != 0 {
		t.Errorf("%d calls for a refused change", calls)
	}
}

func TestSettingsListenersMayReadSettings(t *testing.T) {
	s := mustSettings(t)
	var seen int
	s.Subscribe(func(model.Config) { seen = s.Config().Scoring.CapturePoints })
	cfg := model.DefaultConfig()
	cfg.Scoring.CapturePoints = 11
	if err := s.Set(cfg); err != nil {
		t.Fatal(err)
	}
	if seen != 11 {
		t.Errorf("a listener read %d, want 11", seen)
	}
}

func TestSettingsConcurrentUse(t *testing.T) {
	s := mustSettings(t)
	var mu sync.Mutex
	last := 0
	s.Subscribe(func(c model.Config) {
		mu.Lock()
		last = c.Scoring.CapturePoints
		mu.Unlock()
	})

	var wg sync.WaitGroup
	for i := range 8 {
		wg.Go(func() {
			for j := range 100 {
				cfg := model.DefaultConfig()
				cfg.Scoring.CapturePoints = i*1000 + j
				if err := s.Set(cfg); err != nil {
					t.Errorf("Set: %v", err)
				}
				cfg.Scoring.CapturePoints = -1
				if err := s.Set(cfg); err == nil {
					t.Error("Set accepted an invalid config")
				}
			}
		})
		wg.Go(func() {
			for range 200 {
				got := s.Config()
				got.Prizes = append(got.Prizes, model.Prize{Place: 1, Name: "x"})
				got.Combat.BossHealthByBoss["x"] = 1
				if got.Scoring.CapturePoints < 0 {
					t.Error("read a refused setting")
				}
			}
		})
	}
	wg.Wait()

	// The last listener call carries the value that was stored last.
	mu.Lock()
	defer mu.Unlock()
	if got := s.Config().Scoring.CapturePoints; got != last {
		t.Errorf("settings hold %d, the last listener saw %d", got, last)
	}
}
