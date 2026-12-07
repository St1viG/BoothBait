package model

// The records in this file are what the server keeps across a restart. They hold
// token hashes and emails, so they are never sent to a client and have no
// TypeScript counterpart.
//
// Rounds that are forming or running are not among them: a restart forgets them.

// State is the whole game as saved.
type State struct {
	Game       GameRecord
	Config     Config
	Players    []PlayerRecord
	POIs       []POIRecord
	Flags      []FlagRecord
	Cooldowns  []CooldownRecord
	Fights     []FightRecord
	PlaceTimes []PlaceTime
	Feed       []FeedEvent
	Pools      []QuestionPool
}

// GameRecord is the saved state of the game clock.
type GameRecord struct {
	Status          GameStatus
	PauseKind       *PauseKind
	NextFlagResetAt *UnixMs
	// PeaceSkippedUntil is set once an admin has resumed during a time of peace, to
	// when that one was to end. No time of peace applies before it.
	PeaceSkippedUntil *UnixMs
}

// PlayerRecord is a saved player.
type PlayerRecord struct {
	ID       PlayerID
	Username string
	// TokenHash is the SHA-256 of the player's token. The token itself is not
	// kept.
	TokenHash []byte
	// ExtraTokenHashes are the hashes of the tokens of later sign-ins, on other
	// devices, in the online demo. The oldest goes first when there are too many.
	ExtraTokenHashes [][]byte
	// GoogleSub is the Google account the player saved their account with, in the
	// online demo, or empty. It is the subject of Google's ID token: an id, not an
	// address.
	GoogleSub      string
	Email          *string
	EmailConsentAt *UnixMs
	EmailStatus    EmailStatus
	Score          int
	CreatedAt      UnixMs
	// Stats are kept with the score, and cleared with it.
	Stats PlayerStats
}

// POIRecord is a saved POI.
type POIRecord struct {
	ID         POIID
	Name       string
	Hint       string
	Kind       POIKind
	BossID     *BossID
	Capturable bool
	MapX, MapY float64
	// TabletTokenHash is the SHA-256 of the paired tablet's token, or nil.
	TabletTokenHash []byte
}

// FlagRecord is a held flag.
type FlagRecord struct {
	POIID      POIID
	HolderID   PlayerID
	TimeMs     Millis
	CapturedAt UnixMs
	// PassivePaidUntil is the instant up to which the holder has been paid passive
	// points.
	PassivePaidUntil UnixMs
}

// CooldownRecord is a running cooldown.
type CooldownRecord struct {
	PlayerID PlayerID
	POIID    POIID
	EndsAt   UnixMs
}

// FightRecord is one player's finished fight, kept for statistics.
type FightRecord struct {
	RoundID     RoundID
	POIID       POIID
	BossID      BossID
	PlayerID    PlayerID
	Outcome     FightOutcome
	Captured    bool
	TimeMs      *Millis
	PointsDelta int
	EndedAt     UnixMs
}

// PlaceTime is how long a player has held one place on the leaderboard.
type PlaceTime struct {
	Place    int
	PlayerID PlayerID
	HeldMs   Millis
}
