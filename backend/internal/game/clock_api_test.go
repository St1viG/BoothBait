package game_test

import (
	"BoothBait/internal/api"
	"BoothBait/internal/game"
)

// The clock publishes through the hub of the API, and is the gate of its rounds.
var (
	_ game.ClockPublisher = (*api.Hub)(nil)
	_ game.Gate           = (*game.Clock)(nil)
)
