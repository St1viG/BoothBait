package model

import (
	"cmp"
	"errors"
	"fmt"
	"maps"
	"slices"
	"strings"
	"time"
)

// MaxFighters is the most players one round can hold. It is a rule of the game,
// not a setting.
const MaxFighters = 5

// Config is every setting of the admin panel. A running round keeps the settings
// it started with. Which bosses are active follows from the bosses assigned to
// POIs.
type Config struct {
	Rounds   RoundConfig    `json:"rounds"`
	Combat   CombatConfig   `json:"combat"`
	Scoring  ScoringConfig  `json:"scoring"`
	Schedule ScheduleConfig `json:"schedule"`
	Prizes   []Prize        `json:"prizes"`
}

// RoundConfig holds the timings of rounds and POIs.
type RoundConfig struct {
	// JoinWindowMs is how long others can join after the first scan.
	JoinWindowMs Millis `json:"joinWindowMs"`
	// QuestionTimeMs is how long a player has to answer one question.
	QuestionTimeMs Millis `json:"questionTimeMs"`
	// CooldownMs is how long a player who is out of a round cannot fight at that
	// POI again.
	CooldownMs Millis `json:"cooldownMs"`
	// FightCutoffMs is how long before a scheduled time of peace or game end
	// nobody can start or join a fight. Zero turns the cutoff off.
	FightCutoffMs Millis `json:"fightCutoffMs"`
	// FlagResetIntervalMs is how often all flags and cooldowns reset.
	FlagResetIntervalMs Millis `json:"flagResetIntervalMs"`
	// QRRefreshMs is how often a tablet's QR code changes. The server accepts the
	// current and the previous code.
	QRRefreshMs Millis `json:"qrRefreshMs"`
}

// CombatConfig holds health, damage and escalation. Its defaults are
// placeholders for the balance task (I5).
type CombatConfig struct {
	PlayerHealth int `json:"playerHealth"`
	// BossHealth is the health of every boss without an entry in BossHealthByBoss.
	BossHealth       int            `json:"bossHealth"`
	BossHealthByBoss map[BossID]int `json:"bossHealthByBoss"`
	// CorrectDamage is what a correct answer deals to the boss without a crit.
	CorrectDamage int `json:"correctDamage"`
	// CritTiers are the critical hits. A correct answer that brings the stacks to
	// MinStacks or more deals that tier's damage instead of CorrectDamage; the
	// highest tier reached counts. A wrong or missed answer resets the stacks.
	CritTiers []CritTier `json:"critTiers"`
	// WrongDamage and MissedDamage are what the player loses on a wrong answer and
	// on a question that runs out of time.
	WrongDamage  int `json:"wrongDamage"`
	MissedDamage int `json:"missedDamage"`
	// Damage to both sides grows by DamageGrowthPercent of its base value for
	// every full EscalationStepMs since the round started.
	EscalationStepMs    Millis `json:"escalationStepMs"`
	DamageGrowthPercent int    `json:"damageGrowthPercent"`
	// QuestionsPerDifficulty is how many questions of the sequence are asked at
	// one difficulty before it rises. The hardest difficulty lasts to the end.
	QuestionsPerDifficulty int `json:"questionsPerDifficulty"`
}

// HealthFor returns the starting health of a boss.
func (c CombatConfig) HealthFor(boss BossID) int {
	if health, ok := c.BossHealthByBoss[boss]; ok {
		return health
	}
	return c.BossHealth
}

// CritTier is one level of critical hit.
type CritTier struct {
	MinStacks int `json:"minStacks"`
	Damage    int `json:"damage"`
}

// ScoringConfig holds point values. Its defaults are placeholders for the
// balance task (I5).
type ScoringConfig struct {
	// CapturePoints is awarded for capturing a flag.
	CapturePoints int `json:"capturePoints"`
	// DeathPenaltyPoints is taken from a player the boss kills or who leaves.
	DeathPenaltyPoints int `json:"deathPenaltyPoints"`
	// A held flag earns PassivePointsPerMinute at first. The rate drops by
	// PassiveDecayPoints every PassiveDecayEveryMs until it reaches
	// PassiveFloorPointsPerMinute.
	PassivePointsPerMinute      int    `json:"passivePointsPerMinute"`
	PassiveFloorPointsPerMinute int    `json:"passiveFloorPointsPerMinute"`
	PassiveDecayPoints          int    `json:"passiveDecayPoints"`
	PassiveDecayEveryMs         Millis `json:"passiveDecayEveryMs"`
}

// ScheduleConfig holds what happens at set times.
type ScheduleConfig struct {
	// GameEndAt is when the game ends, or null if no end is scheduled.
	GameEndAt *UnixMs `json:"gameEndAt"`
	// PeaceWindows are the scheduled times of peace.
	PeaceWindows []PeaceWindow `json:"peaceWindows"`
}

// PeaceWindow is a scheduled time of peace, which works like a pause.
type PeaceWindow struct {
	StartAt UnixMs `json:"startAt"`
	EndAt   UnixMs `json:"endAt"`
}

// Prize goes to the player who held a place on the leaderboard the longest.
type Prize struct {
	Place int    `json:"place"`
	Name  string `json:"name"`
}

// DefaultConfig returns the settings of a new game. Every call returns its own
// slices and maps.
func DefaultConfig() Config {
	return Config{
		Rounds: RoundConfig{
			JoinWindowMs:        ToMillis(15 * time.Second),
			QuestionTimeMs:      ToMillis(8 * time.Second),
			CooldownMs:          ToMillis(15 * time.Minute),
			FightCutoffMs:       ToMillis(3 * time.Minute),
			FlagResetIntervalMs: ToMillis(2 * time.Hour),
			QRRefreshMs:         ToMillis(10 * time.Second),
		},
		Combat: CombatConfig{
			PlayerHealth:     100,
			BossHealth:       130,
			BossHealthByBoss: map[BossID]int{},
			CorrectDamage:    15,
			CritTiers: []CritTier{
				{MinStacks: 3, Damage: 25},
				{MinStacks: 6, Damage: 35},
			},
			WrongDamage:            20,
			MissedDamage:           10,
			EscalationStepMs:       ToMillis(20 * time.Second),
			DamageGrowthPercent:    25,
			QuestionsPerDifficulty: 4,
		},
		Scoring: ScoringConfig{
			CapturePoints:               100,
			DeathPenaltyPoints:          50,
			PassivePointsPerMinute:      10,
			PassiveFloorPointsPerMinute: 2,
			PassiveDecayPoints:          1,
			PassiveDecayEveryMs:         ToMillis(5 * time.Minute),
		},
		Schedule: ScheduleConfig{PeaceWindows: []PeaceWindow{}},
		Prizes:   []Prize{},
	}
}

// OnlineConfig is the settings of a new online demo, which a visitor plays for a
// few minutes, mostly alone: DefaultConfig with a short join window and cooldown,
// and flags that stay a day so that the next visitor finds them held.
func OnlineConfig() Config {
	config := DefaultConfig()
	config.Rounds.JoinWindowMs = ToMillis(5 * time.Second)
	config.Rounds.CooldownMs = ToMillis(time.Minute)
	config.Rounds.FlagResetIntervalMs = ToMillis(24 * time.Hour)
	return config
}

// Validate reports every setting that has a value the game cannot run with. Each
// problem starts with the JSON path of the setting.
func (c Config) Validate() error {
	var problems []error
	check := func(ok bool, format string, args ...any) {
		if !ok {
			problems = append(problems, fmt.Errorf(format, args...))
		}
	}

	r := c.Rounds
	check(r.JoinWindowMs > 0, "rounds.joinWindowMs must be positive")
	check(r.QuestionTimeMs > 0, "rounds.questionTimeMs must be positive")
	check(r.CooldownMs >= 0, "rounds.cooldownMs must not be negative")
	check(r.FightCutoffMs >= 0, "rounds.fightCutoffMs must not be negative")
	check(r.FlagResetIntervalMs > 0, "rounds.flagResetIntervalMs must be positive")
	check(r.QRRefreshMs > 0, "rounds.qrRefreshMs must be positive")

	m := c.Combat
	check(m.PlayerHealth > 0, "combat.playerHealth must be positive")
	check(m.BossHealth > 0, "combat.bossHealth must be positive")
	for _, boss := range slices.Sorted(maps.Keys(m.BossHealthByBoss)) {
		check(m.BossHealthByBoss[boss] > 0, "combat.bossHealthByBoss.%s must be positive", boss)
	}
	check(m.CorrectDamage > 0, "combat.correctDamage must be positive")
	previous := CritTier{Damage: m.CorrectDamage}
	for i, tier := range m.CritTiers {
		check(tier.MinStacks > previous.MinStacks,
			"combat.critTiers[%d].minStacks must be higher than %d", i, previous.MinStacks)
		check(tier.Damage > previous.Damage,
			"combat.critTiers[%d].damage must be higher than %d", i, previous.Damage)
		previous = tier
	}
	check(m.MissedDamage > 0, "combat.missedDamage must be positive")
	check(m.WrongDamage >= m.MissedDamage, "combat.wrongDamage must be at least combat.missedDamage")
	check(m.EscalationStepMs > 0, "combat.escalationStepMs must be positive")
	check(m.DamageGrowthPercent >= 0, "combat.damageGrowthPercent must not be negative")
	check(m.QuestionsPerDifficulty > 0, "combat.questionsPerDifficulty must be positive")

	s := c.Scoring
	check(s.CapturePoints >= 0, "scoring.capturePoints must not be negative")
	check(s.DeathPenaltyPoints >= 0, "scoring.deathPenaltyPoints must not be negative")
	check(s.PassivePointsPerMinute >= 0, "scoring.passivePointsPerMinute must not be negative")
	check(s.PassiveFloorPointsPerMinute >= 0, "scoring.passiveFloorPointsPerMinute must not be negative")
	check(s.PassiveFloorPointsPerMinute <= s.PassivePointsPerMinute,
		"scoring.passiveFloorPointsPerMinute must not be above scoring.passivePointsPerMinute")
	check(s.PassiveDecayPoints >= 0, "scoring.passiveDecayPoints must not be negative")
	check(s.PassiveDecayEveryMs > 0, "scoring.passiveDecayEveryMs must be positive")

	check(c.Schedule.GameEndAt == nil || *c.Schedule.GameEndAt > 0, "schedule.gameEndAt must be positive or null")
	for i, window := range c.Schedule.PeaceWindows {
		check(window.StartAt > 0, "schedule.peaceWindows[%d].startAt must be positive", i)
		check(window.EndAt > window.StartAt, "schedule.peaceWindows[%d].endAt must be after startAt", i)
	}
	windows := slices.SortedFunc(slices.Values(c.Schedule.PeaceWindows), func(a, b PeaceWindow) int {
		return cmp.Compare(a.StartAt, b.StartAt)
	})
	for i := 1; i < len(windows); i++ {
		check(windows[i].StartAt >= windows[i-1].EndAt,
			"schedule.peaceWindows must not overlap, as the one starting at %d does", windows[i].StartAt)
	}

	places := map[int]bool{}
	for i, prize := range c.Prizes {
		check(prize.Place >= 1, "prizes[%d].place must be at least 1", i)
		check(!places[prize.Place], "prizes[%d].place repeats place %d", i, prize.Place)
		check(strings.TrimSpace(prize.Name) != "", "prizes[%d].name must not be empty", i)
		places[prize.Place] = true
	}

	return errors.Join(problems...)
}
