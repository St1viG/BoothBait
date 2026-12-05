package game_test

import (
	"BoothBait/internal/api"
	"BoothBait/internal/game"
)

// The API calls the rounds, and the rounds publish through its hub.
var (
	_ api.Rounds     = (*game.Rounds)(nil)
	_ game.Publisher = (*api.Hub)(nil)
)
