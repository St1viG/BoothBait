package qr

import (
	"testing"
	"time"

	"BoothBait/internal/model"
)

type fakeGame model.Game

func (g fakeGame) Game() model.Game { return model.Game(g) }

func newViews(t *testing.T, game model.Game, round *model.Round) (*Views, *Codes, *fakeVenue) {
	t.Helper()
	venue := newVenue()
	codes := newCodes(t, venue, newSettings())
	codes.now = func() time.Time { return start }
	return NewViews(codes, &fakeBoard{venue: venue, round: round}, fakeGame(game)), codes, venue
}

func TestTabletSnapshot(t *testing.T) {
	game := model.Game{Status: model.GameRunning}
	round := &model.Round{ID: "r1", Status: model.RoundForming}
	views, codes, _ := newViews(t, game, round)

	snapshot, err := views.TabletSnapshot(t.Context(), "hall-a")
	if err != nil {
		t.Fatal(err)
	}

	if snapshot.ServerTime != model.ToUnixMs(start) || snapshot.Game.Status != model.GameRunning {
		t.Errorf("time %d and game %+v", snapshot.ServerTime, snapshot.Game)
	}
	if snapshot.POI.ID != "hall-a" || snapshot.Round == nil || snapshot.Round.ID != "r1" {
		t.Errorf("POI %q and round %+v", snapshot.POI.ID, snapshot.Round)
	}
	if snapshot.QR == nil {
		t.Fatal("no QR code")
	}
	if got, err := codes.POI(codeIn(t, snapshot.QR.URL), start); err != nil || got != "hall-a" {
		t.Errorf("the code shown is of %q, %v", got, err)
	}
}

func TestWhenATabletShowsACode(t *testing.T) {
	cutoff := func(offset time.Duration) *model.UnixMs { return new(model.ToUnixMs(start.Add(offset))) }
	running := model.Game{Status: model.GameRunning}
	tests := []struct {
		name  string
		game  model.Game
		poi   model.POIID
		shown bool
	}{
		{"running", running, "hall-a", true},
		{"before a cutoff", model.Game{Status: model.GameRunning, FightsBlockedAt: cutoff(time.Second)}, "hall-a", true},
		{"in a cutoff", model.Game{Status: model.GameRunning, FightsBlockedAt: cutoff(0)}, "hall-a", false},
		{"not started", model.Game{Status: model.GameNotStarted}, "hall-a", false},
		{"paused", model.Game{Status: model.GamePaused}, "hall-a", false},
		{"ended", model.Game{Status: model.GameEnded}, "hall-a", false},
		{"without a boss", running, "empty", false},
		// New players register at the booth at any time.
		{"booth before the start", model.Game{Status: model.GameNotStarted}, "booth", true},
		{"booth in a pause", model.Game{Status: model.GamePaused}, "booth", true},
		{"booth in a cutoff", model.Game{Status: model.GameRunning, FightsBlockedAt: cutoff(0)}, "booth", true},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			views, _, _ := newViews(t, test.game, nil)

			snapshot, err := views.TabletSnapshot(t.Context(), test.poi)

			if err != nil {
				t.Fatal(err)
			}
			if shown := snapshot.QR != nil; shown != test.shown {
				t.Errorf("code shown = %v, want %v", shown, test.shown)
			}
		})
	}
}

func TestSnapshotOfADeletedPOI(t *testing.T) {
	views, _, venue := newViews(t, model.Game{Status: model.GameRunning}, nil)
	venue.remove("hall-a")

	_, err := views.TabletSnapshot(t.Context(), "hall-a")

	wantCode(t, err, model.ErrUnauthorized)
}
