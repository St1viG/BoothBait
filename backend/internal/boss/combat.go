// Package boss is the combat math of a fight: health, damage, stacks and
// critical hits. It keeps no state and reads no clock: the round passes in the
// fighter, the settings it started with and the time. docs/API.md, under "How a
// fight goes", gives the rules.
//
// The settings must be valid, as model.Config.Validate checks.
package boss

import (
	"errors"
	"fmt"
	"time"

	"BoothBait/internal/model"
)

// ErrOver is returned for a question resolved when the fighter or their boss has
// no health left, such as a deadline that passes just after the killing answer.
var ErrOver = errors.New("boss: the fight is already over")

// Hit is what one question did to a fighter and their boss.
type Hit struct {
	// BossDamage and PlayerDamage are the health actually taken, so a final blow
	// counts only what was left.
	BossDamage   int
	PlayerDamage int
	// Crit is set when a correct answer did the damage of a crit tier.
	Crit         bool
	BossKilled   bool
	PlayerKilled bool
}

// Prepare gives a fighter full health, a fresh copy of the boss and no stacks.
func Prepare(f *model.Fighter, combat model.CombatConfig, id model.BossID) {
	f.MaxHealth = combat.PlayerHealth
	f.Health = f.MaxHealth
	f.BossMaxHealth = combat.HealthFor(id)
	f.BossHealth = f.BossMaxHealth
	f.Stacks = 0
}

// Resolve applies one question to a fighter: their health, their boss's health
// and their stacks. It leaves their status and time to the round.
//
// sinceStart is how long after the start of the round the answer arrived, or,
// for a missed question, its deadline passed. On an error the fighter is
// unchanged.
func Resolve(f *model.Fighter, combat model.CombatConfig, outcome model.AnswerOutcome, sinceStart time.Duration) (Hit, error) {
	if f.Health <= 0 || f.BossHealth <= 0 {
		return Hit{}, ErrOver
	}

	var hit Hit
	hurtPlayer := func(base int) {
		f.Stacks = 0
		hit.PlayerDamage = min(escalate(base, combat, sinceStart), f.Health)
		f.Health -= hit.PlayerDamage
		hit.PlayerKilled = f.Health == 0
	}

	switch outcome {
	case model.AnswerCorrect:
		f.Stacks++
		base, crit := strike(combat, f.Stacks)
		hit.Crit = crit
		hit.BossDamage = min(escalate(base, combat, sinceStart), f.BossHealth)
		f.BossHealth -= hit.BossDamage
		hit.BossKilled = f.BossHealth == 0
	case model.AnswerWrong:
		hurtPlayer(combat.WrongDamage)
	case model.AnswerMissed:
		hurtPlayer(combat.MissedDamage)
	default:
		return Hit{}, fmt.Errorf("boss: unknown answer outcome %q", outcome)
	}
	return hit, nil
}

// strike returns the base damage of a correct answer that brings the fighter to
// this many stacks: that of the highest crit tier reached, if any.
func strike(combat model.CombatConfig, stacks int) (damage int, crit bool) {
	damage = combat.CorrectDamage
	// Valid tiers are listed from the lowest to the highest.
	for _, tier := range combat.CritTiers {
		if stacks >= tier.MinStacks {
			damage, crit = tier.Damage, true
		}
	}
	return damage, crit
}

// escalate grows a base damage by DamageGrowthPercent of that base for every
// full EscalationStepMs since the round started. The growth does not compound,
// and fractions of a health point are dropped.
func escalate(base int, combat model.CombatConfig, sinceStart time.Duration) int {
	steps := int(max(0, sinceStart) / combat.EscalationStepMs.Duration())
	return base + base*combat.DamageGrowthPercent*steps/100
}
