package qr

import (
	"context"
	"strings"
	"sync"
	"testing"
	"time"

	"BoothBait/internal/model"
)

// fakeBoard shows the POIs of a venue, with whatever round it is given.
type fakeBoard struct {
	venue *fakeVenue
	round *model.Round
}

func (b *fakeBoard) POI(id model.POIID) (model.POI, bool) {
	poi, ok := b.venue.POI(id)
	poi.RoundStatus = model.POIIdle
	return poi, ok
}

func (b *fakeBoard) RoundAt(model.POIID) *model.Round { return b.round }

func newTablets() (*Tablets, *fakeVenue, *time.Time) {
	venue := newVenue()
	tablets := NewTablets(nil, venue, &fakeBoard{venue: venue})
	now := start
	tablets.now = func() time.Time { return now }
	return tablets, venue, &now
}

func pairingCode(t *testing.T, tablets *Tablets, poi model.POIID) string {
	t.Helper()
	response, err := tablets.NewPairingCode(poi)
	if err != nil {
		t.Fatalf("NewPairingCode(%q): %v", poi, err)
	}
	return response.PairingCode
}

func pair(t *testing.T, tablets *Tablets, poi model.POIID) string {
	t.Helper()
	response, err := tablets.Pair(t.Context(), pairingCode(t, tablets, poi))
	if err != nil {
		t.Fatalf("Pair: %v", err)
	}
	return response.Token
}

func wantPaired(t *testing.T, tablets *Tablets, token string, poi model.POIID) {
	t.Helper()
	if got, err := tablets.Authenticate(t.Context(), token); err != nil || got != poi {
		t.Errorf("Authenticate = %q, %v, want %q", got, err, poi)
	}
}

func wantNotPaired(t *testing.T, tablets *Tablets, token string) {
	t.Helper()
	_, err := tablets.Authenticate(t.Context(), token)
	wantCode(t, err, model.ErrUnauthorized)
}

func TestPairing(t *testing.T) {
	tablets, _, _ := newTablets()

	response, err := tablets.NewPairingCode("hall-a")
	if err != nil {
		t.Fatal(err)
	}
	if want := model.ToUnixMs(start.Add(10 * time.Minute)); response.ExpiresAt != want {
		t.Errorf("expires at %d, want %d", response.ExpiresAt, want)
	}
	if len(response.PairingCode) != 6 || strings.Trim(response.PairingCode, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789") != "" {
		t.Errorf("pairing code %q, want 6 characters that are not easily mistaken", response.PairingCode)
	}
	if tablets.Paired("hall-a") {
		t.Error("paired before the code was used")
	}

	paired, err := tablets.Pair(t.Context(), response.PairingCode)
	if err != nil {
		t.Fatal(err)
	}
	if paired.POI.ID != "hall-a" || paired.POI.RoundStatus != model.POIIdle {
		t.Errorf("paired with %+v, want hall-a as the board shows it", paired.POI)
	}
	if len(paired.Token) < 26 {
		t.Errorf("token %q is too short", paired.Token)
	}
	wantPaired(t, tablets, paired.Token, "hall-a")
	if !tablets.Paired("hall-a") || tablets.Paired("booth") {
		t.Error("Paired is wrong")
	}

	// A code works once.
	_, err = tablets.Pair(t.Context(), response.PairingCode)
	wantCode(t, err, model.ErrInvalidPairingCode)
	wantPaired(t, tablets, paired.Token, "hall-a")
}

func TestPairingCodeAsTyped(t *testing.T) {
	tablets, _, _ := newTablets()
	code := pairingCode(t, tablets, "hall-a")
	typed := " " + strings.ToLower(code[:3]) + " - " + strings.ToLower(code[3:]) + "\n"

	if _, err := tablets.Pair(t.Context(), typed); err != nil {
		t.Errorf("Pair(%q): %v", typed, err)
	}
}

func TestRefusedPairingCodes(t *testing.T) {
	tablets, venue, now := newTablets()
	replaced := pairingCode(t, tablets, "hall-a")
	current := pairingCode(t, tablets, "hall-a")
	for _, code := range []string{"", "AAAAAAA", "000000", replaced} {
		if code == current {
			continue
		}
		_, err := tablets.Pair(t.Context(), code)
		wantCode(t, err, model.ErrInvalidPairingCode)
	}

	*now = now.Add(10 * time.Minute)
	_, err := tablets.Pair(t.Context(), current)
	wantCode(t, err, model.ErrInvalidPairingCode)

	gone := pairingCode(t, tablets, "empty")
	venue.remove("empty")
	_, err = tablets.Pair(t.Context(), gone)
	wantCode(t, err, model.ErrInvalidPairingCode)

	_, err = tablets.NewPairingCode("nowhere")
	wantCode(t, err, model.ErrNotFound)
}

func TestPairingCodesOfDifferentPOIsLiveSideBySide(t *testing.T) {
	tablets, _, _ := newTablets()
	first := pairingCode(t, tablets, "hall-a")
	second := pairingCode(t, tablets, "booth")

	for code, want := range map[string]model.POIID{first: "hall-a", second: "booth"} {
		response, err := tablets.Pair(t.Context(), code)
		if err != nil || response.POI.ID != want {
			t.Errorf("Pair = %q, %v, want %q", response.POI.ID, err, want)
		}
	}
}

func TestAPairingCodeWorksForOneTabletOnly(t *testing.T) {
	tablets, _, _ := newTablets()
	code := pairingCode(t, tablets, "hall-a")
	var wait sync.WaitGroup
	results := make(chan error, 20)
	for range cap(results) {
		wait.Go(func() {
			_, err := tablets.Pair(context.Background(), code)
			results <- err
		})
	}
	wait.Wait()
	close(results)

	paired := 0
	for err := range results {
		if err == nil {
			paired++
		}
	}
	if paired != 1 {
		t.Errorf("%d tablets paired, want 1", paired)
	}
}

func TestPairingAgainReplacesTheTablet(t *testing.T) {
	tablets, _, _ := newTablets()
	old := pair(t, tablets, "hall-a")
	booth := pair(t, tablets, "booth")

	replacement := pair(t, tablets, "hall-a")

	wantNotPaired(t, tablets, old)
	wantPaired(t, tablets, replacement, "hall-a")
	wantPaired(t, tablets, booth, "booth")
}

func TestUnpair(t *testing.T) {
	tablets, _, _ := newTablets()
	token := pair(t, tablets, "hall-a")
	pending := pairingCode(t, tablets, "hall-a")

	tablets.Unpair("hall-a")
	tablets.Unpair("nowhere")

	wantNotPaired(t, tablets, token)
	_, err := tablets.Pair(t.Context(), pending)
	wantCode(t, err, model.ErrInvalidPairingCode)
	if tablets.Paired("hall-a") || tablets.TokenHash("hall-a") != nil {
		t.Error("still paired")
	}
}

func TestTabletOfADeletedPOI(t *testing.T) {
	tablets, venue, _ := newTablets()
	token := pair(t, tablets, "hall-a")

	venue.remove("hall-a")

	wantNotPaired(t, tablets, token)
}

func TestWrongTokens(t *testing.T) {
	tablets, _, _ := newTablets()
	token := pair(t, tablets, "hall-a")

	for _, wrong := range []string{"", token + "x", strings.ToLower(token), string(tablets.TokenHash("hall-a"))} {
		wantNotPaired(t, tablets, wrong)
	}
}

func TestSaveAndRestorePairings(t *testing.T) {
	tablets, venue, _ := newTablets()
	token := pair(t, tablets, "hall-a")
	saved := []model.POIRecord{
		{ID: "hall-a", TabletTokenHash: tablets.TokenHash("hall-a")},
		{ID: "booth", TabletTokenHash: tablets.TokenHash("booth")},
		{ID: "empty", TabletTokenHash: []byte("cut short")},
	}

	restored := NewTablets(saved, venue, &fakeBoard{venue: venue})
	saved[0].TabletTokenHash[0]++

	wantPaired(t, restored, token, "hall-a")
	if restored.Paired("booth") || restored.Paired("empty") {
		t.Error("a POI without a whole hash is paired")
	}
}
