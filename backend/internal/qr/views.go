package qr

import (
	"context"
	"time"

	"BoothBait/internal/model"
)

// Game gives the state of the whole game, as task BE8 will.
type Game interface {
	Game() model.Game
}

// Views builds what the POI tablets show.
type Views struct {
	codes *Codes
	board Board
	game  Game
}

// NewViews returns the views of the tablets.
func NewViews(codes *Codes, board Board, game Game) *Views {
	return &Views{codes: codes, board: board, game: game}
}

// TabletSnapshot is everything the tablet of a POI shows now.
func (v *Views) TabletSnapshot(_ context.Context, id model.POIID) (model.TabletSnapshot, error) {
	now := v.codes.now()
	poi, ok := v.board.POI(id)
	if !ok {
		// The tablet's POI is gone, and with it the tablet's token.
		return model.TabletSnapshot{}, errNotPaired
	}
	game := v.game.Game()
	snapshot := model.TabletSnapshot{
		ServerTime: model.ToUnixMs(now),
		Game:       game,
		POI:        poi,
		Round:      v.board.RoundAt(id),
	}
	if scannable(game, poi, now) {
		snapshot.QR = new(v.codes.TabletQR(poi, now))
	}
	return snapshot, nil
}

// scannable reports whether a scan could lead anywhere. New players register at
// the booth at any time; elsewhere a scan only matters while a fight can start.
func scannable(game model.Game, poi model.POI, now time.Time) bool {
	if poi.Kind == model.POIBooth {
		return true
	}
	cutOff := game.FightsBlockedAt != nil && !now.Before(game.FightsBlockedAt.Time())
	return game.Status == model.GameRunning && poi.Boss != nil && !cutOff
}
