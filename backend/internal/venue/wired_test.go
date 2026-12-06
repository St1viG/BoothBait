package venue_test

import (
	"net/url"
	"os"
	"testing"
	"time"

	"BoothBait/internal/game"
	"BoothBait/internal/model"
	"BoothBait/internal/player"
	"BoothBait/internal/qr"
	"BoothBait/internal/quiz"
	"BoothBait/internal/venue"
)

// What the other packages ask of the venue and of the settings, and what the
// venue asks of them.
var (
	_ game.Venue       = (*venue.Venue)(nil)
	_ qr.Venue         = (*venue.Venue)(nil)
	_ player.Venue     = (*venue.Venue)(nil)
	_ game.Settings    = (*venue.Settings)(nil)
	_ qr.Settings      = (*venue.Settings)(nil)
	_ venue.Pools      = (*quiz.Library)(nil)
	_ venue.Tablets    = (*qr.Tablets)(nil)
	_ venue.BoothLinks = (*qr.Codes)(nil)
	_ venue.RoundAt    = (*game.Rounds)(nil)
)

// board is the part of game.Rounds that qr.Tablets reads, built on a venue.
type board struct{ *venue.Venue }

func (board) RoundAt(model.POIID) *model.Round { return nil }

var _ qr.Board = board{}

// openRounds says which POIs have a round.
type openRounds map[model.POIID]bool

func (o openRounds) RoundAt(poi model.POIID) *model.Round {
	if o[poi] {
		return &model.Round{}
	}
	return nil
}

func codeOf(t *testing.T, link string) string {
	t.Helper()
	u, err := url.Parse(link)
	if err != nil || u.Query().Get("code") == "" {
		t.Fatalf("link %q has no code (%v)", link, err)
	}
	return u.Query().Get("code")
}

// TestWiredWithTheRealParts builds the venue from the shipped question pools and
// the real QR parts, in the order the server has to: the venue first, since the
// others read it, and Attach once they exist.
func TestWiredWithTheRealParts(t *testing.T) {
	pools, err := quiz.LoadPools(os.DirFS("../../data/questions"))
	if err != nil {
		t.Fatalf("LoadPools: %v", err)
	}
	library, err := quiz.NewLibrary(pools)
	if err != nil {
		t.Fatalf("NewLibrary: %v", err)
	}
	settings, err := venue.NewSettings(nil)
	if err != nil {
		t.Fatal(err)
	}
	v, err := venue.New(nil, library)
	if err != nil {
		t.Fatal(err)
	}
	publicURL, _ := url.Parse("https://boothbait.example")
	codes := qr.NewCodes(qr.Key("test secret"), publicURL, v, settings)
	tablets := qr.NewTablets(v.Records(), v, board{v})
	rounds := openRounds{}
	v.Attach(venue.Links{Busy: venue.BusyFromRounds(rounds), Tablets: tablets, Booth: codes})

	list := v.List()
	// RustRover's pool is in questions/shelved/, which the server does not read.
	if len(list.Bosses) != 4 {
		t.Errorf("%d bosses, want the 4 shipped pools", len(list.Bosses))
	}
	booth := list.POIs[0]
	if booth.Kind != model.POIBooth || booth.BoothURL == nil || booth.BossID == nil || booth.TabletPaired {
		t.Fatalf("booth = %+v", booth)
	}

	// The booth's printed code leads back to the booth.
	now := time.Now()
	if got, err := codes.POI(codeOf(t, *booth.BoothURL), now); err != nil || got != venue.BoothID {
		t.Errorf("booth code = %q, %v", got, err)
	}

	// A new spot gets rotating codes, and a tablet that pairs shows in the list
	// and in what is saved.
	pycharm := model.BossID("pycharm")
	if _, err := v.Put("hall", model.POIRequest{Name: "Hall", Kind: model.POISpot, BossID: &pycharm, Capturable: true}); err != nil {
		t.Fatal(err)
	}
	hall, _ := v.POI("hall")
	if got, err := codes.POI(codeOf(t, codes.TabletQR(hall, now).URL), now); err != nil || got != "hall" {
		t.Errorf("hall code = %q, %v", got, err)
	}
	pairing, err := tablets.NewPairingCode("hall")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := tablets.Pair(t.Context(), pairing.PairingCode); err != nil {
		t.Fatal(err)
	}
	if !v.List().POIs[1].TabletPaired {
		t.Error("the paired tablet does not show in the list")
	}
	records := v.Records()
	if len(records[1].TabletTokenHash) == 0 || len(records[0].TabletTokenHash) != 0 {
		t.Errorf("saved tablet hashes = %x, %x", records[0].TabletTokenHash, records[1].TabletTokenHash)
	}

	// Replacing the POI keeps its tablet; deleting it unpairs the tablet.
	if _, err := v.Put("hall", model.POIRequest{Name: "Hall 2", Kind: model.POISpot}); err != nil {
		t.Fatal(err)
	}
	if !tablets.Paired("hall") {
		t.Error("replacing a POI unpaired its tablet")
	}
	rounds["hall"] = true
	if err := v.Delete("hall"); err == nil {
		t.Error("deleted a POI with a round")
	}
	delete(rounds, "hall")
	if err := v.Delete("hall"); err != nil {
		t.Fatal(err)
	}
	if tablets.Paired("hall") {
		t.Error("deleting a POI left its tablet paired")
	}

	// The settings reach the QR codes: a refresh of 1 s gives a new period.
	var refreshed []time.Duration
	settings.Subscribe(func(c model.Config) { refreshed = append(refreshed, c.Rounds.QRRefreshMs.Duration()) })
	cfg := settings.Config()
	cfg.Rounds.QRRefreshMs = model.ToMillis(time.Second)
	if err := settings.Set(cfg); err != nil {
		t.Fatal(err)
	}
	if len(refreshed) != 1 || refreshed[0] != time.Second {
		t.Errorf("listener saw %v", refreshed)
	}
	if period := codes.TabletQR(booth2(v), now).ExpiresAt; time.UnixMilli(int64(period)).Sub(now) > time.Second {
		t.Errorf("codes still last longer than the new refresh: expire at %v", period)
	}
}

func booth2(v *venue.Venue) model.POI {
	poi, _ := v.POI(venue.BoothID)
	return poi
}
