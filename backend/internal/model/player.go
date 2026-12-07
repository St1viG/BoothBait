package model

// Limits of a username, in characters, after trimming surrounding spaces.
// Usernames are unique, ignoring case.
const (
	MinUsernameLength = 1
	MaxUsernameLength = 20
)

// EmailStatus says what the server knows about a player's email. Emails are not
// verified, so a stored one is unverified.
type EmailStatus string

const (
	EmailNone       EmailStatus = "none"
	EmailUnverified EmailStatus = "unverified"
	EmailVerified   EmailStatus = "verified"
)

// Profile is what a player sees about themselves.
type Profile struct {
	ID       PlayerID `json:"id"`
	Username string   `json:"username"`
	Score    int      `json:"score"`
	// Rank is the place on the leaderboard, from 1. Equal scores share a rank.
	Rank        int         `json:"rank"`
	EmailStatus EmailStatus `json:"emailStatus"`
	// NeedsEmail is true once the first fight is over, even a cancelled one, and no
	// email is registered.
	NeedsEmail bool `json:"needsEmail"`
	// Saved is true once the player has saved their account with Google, in the
	// online demo, so that they can sign in again on another device.
	Saved bool `json:"saved"`
	// Flags are the POIs whose flag the player holds.
	Flags []POI `json:"flags"`
	// Stats count what the player has done in the game.
	Stats PlayerStats `json:"stats"`
}

// PlayerStats count what a player has done in the game, for the Camp page of the
// player app. They are kept and cleared together with the score.
type PlayerStats struct {
	// BossWins counts the fights won against each boss. A boss never beaten is
	// left out.
	BossWins map[BossID]int `json:"bossWins"`
	// BossesFought are the bosses the player has fought at least once, won or
	// not, in the order they were first fought. A fight that was cancelled before
	// it started does not count.
	BossesFought []BossID `json:"bossesFought"`
	// FlagsCaptured counts the flags the player took.
	FlagsCaptured int `json:"flagsCaptured"`
	// FlagsLost counts the flags other players took from them.
	FlagsLost int `json:"flagsLost"`
	// AnswersRight counts right answers; AnswersTotal counts every question the
	// player answered or missed.
	AnswersRight int `json:"answersRight"`
	AnswersTotal int `json:"answersTotal"`
	// BestStreak is the most right answers in a row within one fight.
	BestStreak int `json:"bestStreak"`
}

// Cooldown blocks a player from one POI for a while.
type Cooldown struct {
	POIID   POIID  `json:"poiId"`
	POIName string `json:"poiName"`
	EndsAt  UnixMs `json:"endsAt"`
}

// PlayerSnapshot is everything a player's app needs to draw itself, for example
// after opening it or reconnecting.
type PlayerSnapshot struct {
	ServerTime UnixMs     `json:"serverTime"`
	Game       Game       `json:"game"`
	Profile    Profile    `json:"profile"`
	Cooldowns  []Cooldown `json:"cooldowns"`
	// Round is the round the player is in, forming or running.
	Round *Round `json:"round"`
	// Question is the question the player has open.
	Question *Question `json:"question"`
	// LastResult is the player's latest fight, so that one that ended while they
	// were disconnected is not missed.
	LastResult *FightResult `json:"lastResult"`
}
