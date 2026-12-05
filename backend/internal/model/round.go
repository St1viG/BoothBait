package model

// RoundStatus is the stage of a round.
type RoundStatus string

const (
	RoundForming RoundStatus = "forming"
	RoundRunning RoundStatus = "running"
	RoundEnded   RoundStatus = "ended"
)

// RoundEndReason says why a round ended.
type RoundEndReason string

const (
	EndBossKilled  RoundEndReason = "boss_killed"
	EndNoSurvivors RoundEndReason = "no_survivors"
	EndCancelled   RoundEndReason = "cancelled"
)

// CancelReason says what cancelled a round. Nobody in a cancelled round gains or
// loses points, and no cooldown starts.
type CancelReason string

const (
	CancelPause     CancelReason = "pause"
	CancelFlagReset CancelReason = "flag_reset"
	CancelMapReset  CancelReason = "map_reset"
	CancelGameEnd   CancelReason = "game_end"
	CancelWipe      CancelReason = "wipe"
)

// FighterStatus is where one player of a round stands.
type FighterStatus string

const (
	FighterWaiting  FighterStatus = "waiting"
	FighterFighting FighterStatus = "fighting"
	FighterWon      FighterStatus = "won"
	FighterDied     FighterStatus = "died"
	FighterLeft     FighterStatus = "left"
	// FighterBeaten was still in a group fight when someone else won it.
	FighterBeaten    FighterStatus = "beaten"
	FighterCancelled FighterStatus = "cancelled"
)

// Fighter is one player of a round, fighting their own copy of the boss.
type Fighter struct {
	PlayerID      PlayerID      `json:"playerId"`
	Username      string        `json:"username"`
	Status        FighterStatus `json:"status"`
	Health        int           `json:"health"`
	MaxHealth     int           `json:"maxHealth"`
	BossHealth    int           `json:"bossHealth"`
	BossMaxHealth int           `json:"bossMaxHealth"`
	Stacks        int           `json:"stacks"`
	// TimeMs is how long the player took to kill the boss, from the start of the
	// round. It is null unless they did.
	TimeMs *Millis `json:"timeMs"`
}

// Round is a fight at one POI. With one fighter it is a solo fight, with more a
// group fight.
type Round struct {
	ID        RoundID     `json:"id"`
	POIID     POIID       `json:"poiId"`
	BossID    BossID      `json:"bossId"`
	Status    RoundStatus `json:"status"`
	CreatedAt UnixMs      `json:"createdAt"`
	// StartsAt is the end of the join window.
	StartsAt  UnixMs          `json:"startsAt"`
	EndedAt   *UnixMs         `json:"endedAt"`
	EndReason *RoundEndReason `json:"endReason"`
	// CancelReason is set when EndReason is cancelled.
	CancelReason *CancelReason `json:"cancelReason"`
	MaxFighters  int           `json:"maxFighters"`
	Fighters     []Fighter     `json:"fighters"`
}

// Question is one question as a player sees it, without the answer.
type Question struct {
	// Seq is the position in the round's sequence, from 1. The sequence is the same
	// for every fighter, and each moves through it at their own pace.
	Seq        int      `json:"seq"`
	Difficulty int      `json:"difficulty"`
	Prompt     string   `json:"prompt"`
	Code       *string  `json:"code"`
	Choices    []string `json:"choices"`
	AskedAt    UnixMs   `json:"askedAt"`
	// DeadlineAt is when the question counts as missed.
	DeadlineAt UnixMs `json:"deadlineAt"`
}

// AnswerOutcome is how one question went.
type AnswerOutcome string

const (
	AnswerCorrect AnswerOutcome = "correct"
	AnswerWrong   AnswerOutcome = "wrong"
	AnswerMissed  AnswerOutcome = "missed"
)

// AnswerResult is what one answered or missed question did.
type AnswerResult struct {
	RoundID  RoundID       `json:"roundId"`
	PlayerID PlayerID      `json:"playerId"`
	Seq      int           `json:"seq"`
	Outcome  AnswerOutcome `json:"outcome"`
	// Choice is the index the player picked, or null if they missed.
	Choice *int `json:"choice"`
	// CorrectChoice is always null: the server never says which choice was right,
	// so that a faster player in a group fight cannot pass answers on.
	CorrectChoice *int `json:"correctChoice"`
	BossDamage    int  `json:"bossDamage"`
	PlayerDamage  int  `json:"playerDamage"`
	Crit          bool `json:"crit"`
	// Fighter is the player's state after this question.
	Fighter Fighter `json:"fighter"`
}

// FightOutcome is how a fight ended for one player.
type FightOutcome string

const (
	OutcomeWon       FightOutcome = "won"
	OutcomeDied      FightOutcome = "died"
	OutcomeLeft      FightOutcome = "left"
	OutcomeBeaten    FightOutcome = "beaten"
	OutcomeCancelled FightOutcome = "cancelled"
)

// CaptureOutcome says what a win did with the flag.
type CaptureOutcome string

const (
	CaptureTaken CaptureOutcome = "captured"
	// CaptureTooSlow means the winner was not faster than the holder.
	CaptureTooSlow CaptureOutcome = "too_slow"
	// CaptureNoFlag means the POI has no flag.
	CaptureNoFlag CaptureOutcome = "no_flag"
)

// FightResult is the end of a fight for one player. They get it as soon as they
// are out of the round.
type FightResult struct {
	RoundID RoundID      `json:"roundId"`
	POIID   POIID        `json:"poiId"`
	BossID  BossID       `json:"bossId"`
	Outcome FightOutcome `json:"outcome"`
	// Capture is set when the player won.
	Capture *CaptureOutcome `json:"capture"`
	// CancelReason is set when the fight was cancelled.
	CancelReason *CancelReason `json:"cancelReason"`
	// TimeMs is the player's fight time, set when they won.
	TimeMs *Millis `json:"timeMs"`
	// HolderTimeMs and HolderName describe the holder the winner had to beat.
	HolderTimeMs *Millis `json:"holderTimeMs"`
	HolderName   *string `json:"holderName"`
	// WinnerName is who beat the player in a group fight.
	WinnerName  *string `json:"winnerName"`
	PointsDelta int     `json:"pointsDelta"`
	Score       int     `json:"score"`
	// CooldownEndsAt is null when no cooldown started.
	CooldownEndsAt *UnixMs `json:"cooldownEndsAt"`
	EndedAt        UnixMs  `json:"endedAt"`
}

// ScanOutcome says what a scan led to. A refused scan is a result, not an error.
type ScanOutcome string

const (
	// ScanRegister asks an unregistered player at our booth for a username.
	ScanRegister ScanOutcome = "register"
	// ScanGoToBooth sends an unregistered player to our booth.
	ScanGoToBooth ScanOutcome = "go_to_booth"
	// ScanJoined put the player in this POI's round, or found them already in it.
	ScanJoined ScanOutcome = "joined"
	// ScanAlreadyFighting means the player is in a fight at another POI.
	ScanAlreadyFighting ScanOutcome = "already_fighting"
	ScanNotStarted      ScanOutcome = "not_started"
	ScanPaused          ScanOutcome = "paused"
	ScanEnded           ScanOutcome = "ended"
	// ScanClosingSoon is the cutoff before a time of peace or the game end.
	ScanClosingSoon ScanOutcome = "closing_soon"
	// ScanUnavailable means no fight is offered at this POI.
	ScanUnavailable  ScanOutcome = "unavailable"
	ScanHolder       ScanOutcome = "holder"
	ScanCooldown     ScanOutcome = "cooldown"
	ScanRoundRunning ScanOutcome = "round_running"
	ScanRoundFull    ScanOutcome = "round_full"
)

// ScanResult answers a scanned QR code.
type ScanResult struct {
	ServerTime UnixMs      `json:"serverTime"`
	Outcome    ScanOutcome `json:"outcome"`
	// POI is where the scanned code is.
	POI POI `json:"poi"`
	// Round is the player's round after joined or already_fighting.
	Round *Round `json:"round"`
	// RetryAt is when the cooldown ends, or when fights reopen if that is known.
	RetryAt *UnixMs `json:"retryAt"`
}
