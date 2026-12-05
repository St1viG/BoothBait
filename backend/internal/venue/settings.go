package venue

import (
	"fmt"
	"maps"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"BoothBait/internal/model"
)

// The bounds a sane game needs. model.Config.Validate checks that values make
// sense at all (positive, ordered); these keep them from being absurd.
const (
	minJoinWindow    = time.Second
	maxJoinWindow    = 5 * time.Minute
	minQuestionTime  = time.Second
	maxQuestionTime  = 2 * time.Minute
	maxCooldown      = 24 * time.Hour
	maxFightCutoff   = time.Hour
	minFlagReset     = 10 * time.Second
	maxFlagReset     = 24 * time.Hour
	minQRRefresh     = time.Second
	maxQRRefresh     = time.Hour
	minEscalation    = time.Second
	maxEscalation    = time.Hour
	minPassiveDecay  = time.Second
	maxPassiveDecay  = 24 * time.Hour
	maxHealth        = 100_000
	maxDamage        = 100_000
	maxGrowthPercent = 1_000
	maxPerDifficulty = 100
	maxCritTiers     = 10
	maxCritStacks    = 1_000
	maxPoints        = 1_000_000
	maxPeaceWindows  = 100
	maxPeaceLength   = 7 * 24 * time.Hour
	maxInstant       = model.UnixMs(4_102_444_800_000) // 2100-01-01
	maxPrizes        = 20
	maxPrizePlace    = 100
	maxPrizeName     = 80
)

// idPattern is what POI ids and boss ids look like.
var idPattern = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)

// Settings holds the settings of the admin panel. It is safe for concurrent
// use.
type Settings struct {
	// setMu makes changes one at a time, and keeps listeners in order. It is held
	// while they are called, but never by a reader.
	setMu     sync.Mutex
	changed   func(model.Config)
	listeners []*listener

	mu  sync.RWMutex
	cfg model.Config
}

type listener struct{ fn func(model.Config) }

// NewSettings returns the settings to start with: the saved ones, or the
// defaults for nil. Saved settings that are not valid are an error.
func NewSettings(saved *model.Config) (*Settings, error) {
	cfg := model.DefaultConfig()
	if saved != nil {
		cfg = normalize(*saved)
	}
	if err := CheckConfig(cfg); err != nil {
		return nil, fmt.Errorf("saved settings: %w", err)
	}
	return &Settings{cfg: cfg}, nil
}

// Config returns the current settings. The caller owns the copy.
func (s *Settings) Config() model.Config {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return CloneConfig(s.cfg)
}

// Set replaces every setting. An invalid configuration is refused with a
// model.APIError of code invalid_config whose message names every setting that
// is wrong, and nothing changes. A change calls the hook of SetChanged, then the
// listeners.
func (s *Settings) Set(cfg model.Config) error {
	cfg = normalize(cfg)
	if err := CheckConfig(cfg); err != nil {
		return err
	}

	s.setMu.Lock()
	defer s.setMu.Unlock()
	s.mu.Lock()
	s.cfg = cfg
	s.mu.Unlock()

	// Everyone gets their own copy, so none can change what another sees.
	if s.changed != nil {
		s.changed(CloneConfig(cfg))
	}
	for _, l := range s.listeners {
		l.fn(CloneConfig(cfg))
	}
	return nil
}

// SetChanged sets the hook that sees every change before the listeners do, for
// saving the state. It must not call Set. Pass nil to remove it.
func (s *Settings) SetChanged(fn func(model.Config)) {
	s.setMu.Lock()
	defer s.setMu.Unlock()
	s.changed = fn
}

// Subscribe has fn called with the new settings after every change, in the
// order the changes were made. It must not call Set. The returned function
// removes the listener.
func (s *Settings) Subscribe(fn func(model.Config)) (cancel func()) {
	l := &listener{fn: fn}
	s.setMu.Lock()
	defer s.setMu.Unlock()
	s.listeners = append(s.listeners, l)
	return func() {
		s.setMu.Lock()
		defer s.setMu.Unlock()
		s.listeners = slices.DeleteFunc(s.listeners, func(other *listener) bool { return other == l })
	}
}

// CheckConfig reports every setting that is wrong as a model.APIError of code
// invalid_config, or nil. It checks what model.Config.Validate checks, and the
// bounds a sane game needs.
func CheckConfig(cfg model.Config) error {
	problems := flatten(cfg.Validate())
	add := func(ok bool, format string, args ...any) {
		if !ok {
			problems = append(problems, fmt.Sprintf(format, args...))
		}
	}
	// within adds a problem for a value that is set but outside its bounds. A
	// value that is not positive is already reported by Validate.
	within := func(path string, v model.Millis, lo, hi time.Duration) {
		if v > 0 {
			add(v.Duration() >= lo && v.Duration() <= hi, "%s must be between %s and %s", path, lo, hi)
		}
	}
	atMost := func(path string, v, hi int) {
		add(v <= hi, "%s must be at most %d", path, hi)
	}

	r := cfg.Rounds
	within("rounds.joinWindowMs", r.JoinWindowMs, minJoinWindow, maxJoinWindow)
	within("rounds.questionTimeMs", r.QuestionTimeMs, minQuestionTime, maxQuestionTime)
	add(r.CooldownMs.Duration() <= maxCooldown, "rounds.cooldownMs must be at most %s", maxCooldown)
	add(r.FightCutoffMs.Duration() <= maxFightCutoff, "rounds.fightCutoffMs must be at most %s", maxFightCutoff)
	within("rounds.flagResetIntervalMs", r.FlagResetIntervalMs, minFlagReset, maxFlagReset)
	within("rounds.qrRefreshMs", r.QRRefreshMs, minQRRefresh, maxQRRefresh)

	c := cfg.Combat
	atMost("combat.playerHealth", c.PlayerHealth, maxHealth)
	atMost("combat.bossHealth", c.BossHealth, maxHealth)
	for _, boss := range slices.Sorted(maps.Keys(c.BossHealthByBoss)) {
		add(idPattern.MatchString(string(boss)), "combat.bossHealthByBoss key %q is not a boss id", boss)
		atMost("combat.bossHealthByBoss."+string(boss), c.BossHealthByBoss[boss], maxHealth)
	}
	atMost("combat.correctDamage", c.CorrectDamage, maxDamage)
	atMost("combat.wrongDamage", c.WrongDamage, maxDamage)
	atMost("combat.missedDamage", c.MissedDamage, maxDamage)
	add(len(c.CritTiers) <= maxCritTiers, "combat.critTiers must have at most %d tiers", maxCritTiers)
	for i, tier := range c.CritTiers {
		atMost(fmt.Sprintf("combat.critTiers[%d].minStacks", i), tier.MinStacks, maxCritStacks)
		atMost(fmt.Sprintf("combat.critTiers[%d].damage", i), tier.Damage, maxDamage)
	}
	within("combat.escalationStepMs", c.EscalationStepMs, minEscalation, maxEscalation)
	atMost("combat.damageGrowthPercent", c.DamageGrowthPercent, maxGrowthPercent)
	atMost("combat.questionsPerDifficulty", c.QuestionsPerDifficulty, maxPerDifficulty)

	s := cfg.Scoring
	atMost("scoring.capturePoints", s.CapturePoints, maxPoints)
	atMost("scoring.deathPenaltyPoints", s.DeathPenaltyPoints, maxPoints)
	atMost("scoring.passivePointsPerMinute", s.PassivePointsPerMinute, maxPoints)
	atMost("scoring.passiveDecayPoints", s.PassiveDecayPoints, maxPoints)
	within("scoring.passiveDecayEveryMs", s.PassiveDecayEveryMs, minPassiveDecay, maxPassiveDecay)

	if end := cfg.Schedule.GameEndAt; end != nil {
		add(*end <= maxInstant, "schedule.gameEndAt must be before the year 2100")
	}
	add(len(cfg.Schedule.PeaceWindows) <= maxPeaceWindows,
		"schedule.peaceWindows must have at most %d windows", maxPeaceWindows)
	for i, w := range cfg.Schedule.PeaceWindows {
		if w.StartAt <= 0 || w.EndAt <= w.StartAt {
			continue // Validate has reported it
		}
		if w.EndAt > maxInstant {
			add(false, "schedule.peaceWindows[%d] must end before the year 2100", i)
			continue
		}
		add(time.Duration(w.EndAt-w.StartAt)*time.Millisecond <= maxPeaceLength,
			"schedule.peaceWindows[%d] must last at most %s", i, maxPeaceLength)
	}

	add(len(cfg.Prizes) <= maxPrizes, "prizes must have at most %d places", maxPrizes)
	for i, prize := range cfg.Prizes {
		atMost(fmt.Sprintf("prizes[%d].place", i), prize.Place, maxPrizePlace)
		add(utf8.RuneCountInString(prize.Name) <= maxPrizeName,
			"prizes[%d].name must be at most %d characters", i, maxPrizeName)
	}

	if len(problems) == 0 {
		return nil
	}
	return model.APIError{Code: model.ErrInvalidConfig, Message: strings.Join(problems, "; ")}
}

// flatten returns the messages of an error that joins several.
func flatten(err error) []string {
	if err == nil {
		return nil
	}
	var parts []string
	var walk func(error)
	walk = func(e error) {
		if joined, ok := e.(interface{ Unwrap() []error }); ok {
			for _, inner := range joined.Unwrap() {
				walk(inner)
			}
			return
		}
		parts = append(parts, e.Error())
	}
	walk(err)
	return parts
}

// normalize copies the settings and makes the lists and maps that the contract
// sends as [] and {} empty rather than nil.
func normalize(cfg model.Config) model.Config {
	cfg = CloneConfig(cfg)
	if cfg.Combat.BossHealthByBoss == nil {
		cfg.Combat.BossHealthByBoss = map[model.BossID]int{}
	}
	if cfg.Combat.CritTiers == nil {
		cfg.Combat.CritTiers = []model.CritTier{}
	}
	if cfg.Schedule.PeaceWindows == nil {
		cfg.Schedule.PeaceWindows = []model.PeaceWindow{}
	}
	if cfg.Prizes == nil {
		cfg.Prizes = []model.Prize{}
	}
	return cfg
}

// CloneConfig copies the settings deeply, so that the copy shares no memory
// with the original.
func CloneConfig(cfg model.Config) model.Config {
	cfg.Combat.BossHealthByBoss = maps.Clone(cfg.Combat.BossHealthByBoss)
	cfg.Combat.CritTiers = slices.Clone(cfg.Combat.CritTiers)
	if cfg.Schedule.GameEndAt != nil {
		cfg.Schedule.GameEndAt = new(*cfg.Schedule.GameEndAt)
	}
	cfg.Schedule.PeaceWindows = slices.Clone(cfg.Schedule.PeaceWindows)
	cfg.Prizes = slices.Clone(cfg.Prizes)
	return cfg
}
