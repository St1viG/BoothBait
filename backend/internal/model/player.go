package model

// Limits of a username, in characters, after trimming surrounding spaces.
// Usernames are unique, ignoring case.
const (
	MinUsernameLength = 1
	MaxUsernameLength = 20
)

// EmailStatus says what the server knows about a player's email. Whether emails
// are verified is still open; without verification they stay unverified.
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
	// NeedsEmail is true once the first fight is over and no email is registered.
	NeedsEmail bool `json:"needsEmail"`
	// Flags are the POIs whose flag the player holds.
	Flags []POI `json:"flags"`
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
