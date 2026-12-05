package api

import (
	"BoothBait/internal/game"
	"BoothBait/internal/player"
	"BoothBait/internal/qr"
	"BoothBait/internal/quiz"
	"BoothBait/internal/venue"
)

// The real parts fit what the admin API asks of them. Importing them here makes
// no cycle, since none of them imports api outside its own tests.
var (
	_ AdminSettings = (*venue.Settings)(nil)
	_ AdminVenue    = (*venue.Venue)(nil)
	_ AdminClock    = (*game.Clock)(nil)
	_ AdminTablets  = (*qr.Tablets)(nil)
	_ AdminPools    = (*quiz.Library)(nil)
	_ AdminBoard    = (*game.Leaderboard)(nil)
	_ AdminPlayers  = (*player.Registry)(nil)
)
