package model

// GameStatus is the state of the whole game.
type GameStatus string

const (
	GameNotStarted GameStatus = "not_started"
	GameRunning    GameStatus = "running"
	GamePaused     GameStatus = "paused"
	GameEnded      GameStatus = "ended"
)

// PauseKind tells a pause by hand from a scheduled time of peace. Both work the
// same way.
type PauseKind string

const (
	PauseManual    PauseKind = "manual"
	PauseScheduled PauseKind = "scheduled"
)

// Game is the state of the game that every client can see.
type Game struct {
	Status GameStatus `json:"status"`
	// PauseKind is set while the game is paused.
	PauseKind *PauseKind `json:"pauseKind"`
	// ResumesAt is when a time of peace ends. It is null during a manual pause.
	ResumesAt *UnixMs `json:"resumesAt"`
	// NextPeaceAt is when the next scheduled time of peace starts.
	NextPeaceAt *UnixMs `json:"nextPeaceAt"`
	// EndsAt is the scheduled end of the game.
	EndsAt *UnixMs `json:"endsAt"`
	// FightsBlockedAt is when the cutoff before the next time of peace or game end
	// begins. From then on nobody can start or join a fight.
	FightsBlockedAt *UnixMs `json:"fightsBlockedAt"`
	// NextFlagResetAt is when all flags and cooldowns reset next.
	NextFlagResetAt *UnixMs `json:"nextFlagResetAt"`
}

// Boss is a product boss that a POI can host.
type Boss struct {
	ID   BossID `json:"id"`
	Name string `json:"name"`
}

// POIKind tells our booth, where players register, from the other POIs.
type POIKind string

const (
	POIBooth POIKind = "booth"
	POISpot  POIKind = "spot"
)

// POIRoundStatus says what is happening at a POI.
type POIRoundStatus string

const (
	POIIdle    POIRoundStatus = "idle"
	POIForming POIRoundStatus = "forming"
	POIRunning POIRoundStatus = "running"
)

// FlagHolder is who holds a flag.
type FlagHolder struct {
	PlayerID PlayerID `json:"playerId"`
	Username string   `json:"username"`
	// TimeMs is the fight time a winner has to beat to take the flag.
	TimeMs     Millis `json:"timeMs"`
	CapturedAt UnixMs `json:"capturedAt"`
	// PassivePointsPerMinute is what the flag earns its holder right now.
	PassivePointsPerMinute int `json:"passivePointsPerMinute"`
}

// POI is a point of interest with its flag and boss.
type POI struct {
	ID   POIID  `json:"id"`
	Name string `json:"name"`
	// Hint tells players how to find the spot. It is empty without one.
	Hint string  `json:"hint"`
	Kind POIKind `json:"kind"`
	// Boss is null until the admin assigns one.
	Boss *Boss `json:"boss"`
	// Capturable is false for a POI without a flag.
	Capturable bool        `json:"capturable"`
	Holder     *FlagHolder `json:"holder"`
	// CapturePoints is what capturing this flag awards right now.
	CapturePoints int            `json:"capturePoints"`
	RoundStatus   POIRoundStatus `json:"roundStatus"`
	// MapX and MapY place the POI on the venue map, from 0 to 1, starting at the
	// top left.
	MapX float64 `json:"mapX"`
	MapY float64 `json:"mapY"`
}
