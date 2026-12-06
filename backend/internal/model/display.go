package model

// TabletQR is the code a POI tablet shows right now.
type TabletQR struct {
	// URL is what the QR code encodes. Clients treat the code in it as opaque.
	URL       string `json:"url"`
	ExpiresAt UnixMs `json:"expiresAt"`
}

// TabletSnapshot is everything a POI tablet shows.
type TabletSnapshot struct {
	ServerTime UnixMs `json:"serverTime"`
	Game       Game   `json:"game"`
	POI        POI    `json:"poi"`
	// Round is the round forming or running at the POI.
	Round *Round `json:"round"`
	// QR is null while nobody can scan, for example during a pause.
	QR *TabletQR `json:"qr"`
}

// LeaderboardEntry is one player on the leaderboard.
type LeaderboardEntry struct {
	Rank      int      `json:"rank"`
	PlayerID  PlayerID `json:"playerId"`
	Username  string   `json:"username"`
	Score     int      `json:"score"`
	FlagsHeld int      `json:"flagsHeld"`
}

// FeedKind sorts feed events.
type FeedKind string

const (
	FeedPlayerRegistered FeedKind = "player_registered"
	FeedRoundStarted     FeedKind = "round_started"
	FeedFlagCaptured     FeedKind = "flag_captured"
	FeedPlayerDied       FeedKind = "player_died"
	FeedPlayerLeft       FeedKind = "player_left"
	FeedGameStarted      FeedKind = "game_started"
	FeedGamePaused       FeedKind = "game_paused"
	FeedGameResumed      FeedKind = "game_resumed"
	FeedFlagsReset       FeedKind = "flags_reset"
	FeedGameEnded        FeedKind = "game_ended"
)

// FeedEvent is one message of the venue feed.
type FeedEvent struct {
	ID   EventID  `json:"id"`
	At   UnixMs   `json:"at"`
	Kind FeedKind `json:"kind"`
	// Message is ready to show, for example "Ana captured the PyCharm flag".
	Message  string  `json:"message"`
	POIID    *POIID  `json:"poiId"`
	Username *string `json:"username"`
}

// POIStats counts what happened at one POI.
type POIStats struct {
	POIID    POIID `json:"poiId"`
	Players  int   `json:"players"`
	Fights   int   `json:"fights"`
	Captures int   `json:"captures"`
}

// Stats are the live statistics of the game.
type Stats struct {
	Players      int        `json:"players"`
	ActiveRounds int        `json:"activeRounds"`
	POIs         []POIStats `json:"pois"`
}

// RoundQuestion is the question one fighter has open.
type RoundQuestion struct {
	RoundID  RoundID  `json:"roundId"`
	PlayerID PlayerID `json:"playerId"`
	Question Question `json:"question"`
}

// DisplaySnapshot is everything the venue display shows. It is public, so it
// never holds emails.
type DisplaySnapshot struct {
	ServerTime UnixMs `json:"serverTime"`
	Game       Game   `json:"game"`
	POIs       []POI  `json:"pois"`
	// Rounds are all rounds forming or running.
	Rounds []Round `json:"rounds"`
	// Questions are the open questions of running rounds.
	Questions []RoundQuestion `json:"questions"`
	// FeaturedRoundID is the fight to stream, or null to let the display choose.
	FeaturedRoundID *RoundID           `json:"featuredRoundId"`
	Leaderboard     []LeaderboardEntry `json:"leaderboard"`
	Stats           Stats              `json:"stats"`
	// Feed holds the latest events, newest first.
	Feed []FeedEvent `json:"feed"`
}

// AdminPOI is a POI as the admin panel edits it.
type AdminPOI struct {
	ID           POIID   `json:"id"`
	Name         string  `json:"name"`
	Hint         string  `json:"hint"`
	Kind         POIKind `json:"kind"`
	BossID       *BossID `json:"bossId"`
	Capturable   bool    `json:"capturable"`
	MapX         float64 `json:"mapX"`
	MapY         float64 `json:"mapY"`
	TabletPaired bool    `json:"tabletPaired"`
	// BoothURL is the booth's code, to print or show. It is null for other POIs.
	BoothURL *string `json:"boothUrl"`
}

// PoolSummary counts the questions of one boss by difficulty.
type PoolSummary struct {
	BossID   BossID `json:"bossId"`
	BossName string `json:"bossName"`
	Easy     int    `json:"easy"`
	Medium   int    `json:"medium"`
	Hard     int    `json:"hard"`
}

// Standing is how long a player has held one place on the leaderboard.
type Standing struct {
	PlayerID PlayerID `json:"playerId"`
	Username string   `json:"username"`
	Email    *string  `json:"email"`
	HeldMs   Millis   `json:"heldMs"`
}

// PrizePlace is the race for the prize of one place.
type PrizePlace struct {
	Place int    `json:"place"`
	Name  string `json:"name"`
	// WinnerIDs is who would win now. How ties are settled is still open.
	WinnerIDs []PlayerID `json:"winnerIds"`
	// Standings are the players who held the place, longest first.
	Standings []Standing `json:"standings"`
}
