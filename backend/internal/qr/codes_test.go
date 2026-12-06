package qr

import (
	"bytes"
	"context"
	"errors"
	"net/url"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"

	"BoothBait/internal/model"
)

// fakeVenue is a venue with a booth and two other POIs, of which "empty" has no
// boss.
type fakeVenue struct {
	mu   sync.Mutex
	pois map[model.POIID]model.POI
}

func newVenue() *fakeVenue {
	boss := &model.Boss{ID: "clion", Name: "CLion"}
	return &fakeVenue{pois: map[model.POIID]model.POI{
		"booth":  {ID: "booth", Name: "Booth", Kind: model.POIBooth, Boss: boss, Capturable: true},
		"hall-a": {ID: "hall-a", Name: "Hall A", Kind: model.POISpot, Boss: boss, Capturable: true},
		"empty":  {ID: "empty", Name: "Empty", Kind: model.POISpot},
	}}
}

func (v *fakeVenue) POI(id model.POIID) (model.POI, bool) {
	v.mu.Lock()
	defer v.mu.Unlock()
	poi, ok := v.pois[id]
	return poi, ok
}

func (v *fakeVenue) change(id model.POIID, edit func(*model.POI)) {
	v.mu.Lock()
	defer v.mu.Unlock()
	poi := v.pois[id]
	edit(&poi)
	v.pois[id] = poi
}

func (v *fakeVenue) remove(id model.POIID) {
	v.mu.Lock()
	defer v.mu.Unlock()
	delete(v.pois, id)
}

// fakeSettings holds the QR period, 10 seconds unless changed.
type fakeSettings struct{ period atomic.Int64 }

func newSettings() *fakeSettings {
	s := &fakeSettings{}
	s.period.Store(10_000)
	return s
}

func (s *fakeSettings) Config() model.Config {
	config := model.DefaultConfig()
	config.Rounds.QRRefreshMs = model.Millis(s.period.Load())
	return config
}

// start is the beginning of a 10 second period.
var start = time.Date(2026, 12, 5, 12, 0, 0, 0, time.UTC)

func publicURL(t *testing.T, raw string) *url.URL {
	t.Helper()
	parsed, err := url.Parse(raw)
	if err != nil {
		t.Fatal(err)
	}
	return parsed
}

func newCodes(t *testing.T, venue *fakeVenue, settings *fakeSettings) *Codes {
	t.Helper()
	return NewCodes([]byte("a secret for the tests"), publicURL(t, "https://game.example"), venue, settings)
}

// codeIn is the code a link holds.
func codeIn(t *testing.T, link string) string {
	t.Helper()
	code := publicURL(t, link).Query().Get("code")
	if code == "" {
		t.Fatalf("link %q holds no code", link)
	}
	return code
}

func tabletCode(t *testing.T, codes *Codes, venue *fakeVenue, id model.POIID, at time.Time) string {
	t.Helper()
	poi, ok := venue.POI(id)
	if !ok {
		t.Fatalf("no POI %q", id)
	}
	return codeIn(t, codes.TabletQR(poi, at).URL)
}

func wantCode(t *testing.T, err error, code model.ErrorCode) {
	t.Helper()
	apiError, ok := errors.AsType[model.APIError](err)
	if !ok || apiError.Code != code {
		t.Errorf("error = %v, want %s", err, code)
	}
}

func TestRotatingCode(t *testing.T) {
	venue, settings := newVenue(), newSettings()
	codes := newCodes(t, venue, settings)
	issued := start.Add(3 * time.Second)
	code := tabletCode(t, codes, venue, "hall-a", issued)

	// The current and the previous code are accepted.
	for _, at := range []time.Time{start, issued, start.Add(19999 * time.Millisecond)} {
		if got, err := codes.POI(code, at); err != nil || got != "hall-a" {
			t.Errorf("at +%v: POI = %q, %v, want hall-a", at.Sub(start), got, err)
		}
	}
	for _, at := range []time.Time{start.Add(20 * time.Second), start.Add(time.Hour), start.Add(-time.Millisecond)} {
		_, err := codes.POI(code, at)
		wantCode(t, err, model.ErrCodeExpired)
	}

	if next := tabletCode(t, codes, venue, "hall-a", start.Add(10*time.Second)); next == code {
		t.Error("the code did not change with the period")
	}
	if same := tabletCode(t, codes, venue, "hall-a", start.Add(9999*time.Millisecond)); same != code {
		t.Error("the code changed within its period")
	}
}

func TestTabletQRExpiresWhenTheCodeChanges(t *testing.T) {
	venue := newVenue()
	codes := newCodes(t, venue, newSettings())
	for _, id := range []model.POIID{"hall-a", "booth"} {
		poi, _ := venue.POI(id)
		qr := codes.TabletQR(poi, start.Add(3*time.Second))
		if want := model.ToUnixMs(start.Add(10 * time.Second)); qr.ExpiresAt != want {
			t.Errorf("%s: expires at %d, want %d", id, qr.ExpiresAt, want)
		}
	}
}

func TestBoothCodeIsFixed(t *testing.T) {
	venue := newVenue()
	codes := newCodes(t, venue, newSettings())

	link, ok := codes.BoothURL("booth")
	if !ok {
		t.Fatal("no booth link")
	}

	for _, at := range []time.Time{start, start.Add(48 * time.Hour), start.AddDate(-1, 0, 0)} {
		if got, err := codes.POI(codeIn(t, link), at); err != nil || got != "booth" {
			t.Errorf("at %v: POI = %q, %v, want booth", at, got, err)
		}
		poi, _ := venue.POI("booth")
		if shown := codes.TabletQR(poi, at).URL; shown != link {
			t.Errorf("the booth tablet shows %q, want the printed %q", shown, link)
		}
	}
	for _, id := range []model.POIID{"hall-a", "nowhere"} {
		if link, ok := codes.BoothURL(id); ok {
			t.Errorf("%s has a booth link %q", id, link)
		}
	}
}

func TestLinks(t *testing.T) {
	venue := newVenue()
	for public, want := range map[string]string{
		"https://game.example":      "https://game.example/scan?code=booth.booth.",
		"http://192.168.1.20:5173":  "http://192.168.1.20:5173/scan?code=booth.booth.",
		"https://game.example/play": "https://game.example/play/scan?code=booth.booth.",
	} {
		codes := NewCodes([]byte("key"), publicURL(t, public), venue, newSettings())
		link, _ := codes.BoothURL("booth")
		signature, ok := strings.CutPrefix(link, want)
		// 128 bits in base64url, which needs no escaping in a link.
		if !ok || len(signature) != 22 || strings.ContainsAny(signature, "%=+/&") {
			t.Errorf("%s: link = %q, want %q and a signature", public, link, want)
		}
	}
}

func TestInvalidCodes(t *testing.T) {
	venue := newVenue()
	codes := newCodes(t, venue, newSettings())
	spot := tabletCode(t, codes, venue, "hall-a", start)
	booth := tabletCode(t, codes, venue, "booth", start)
	parts := strings.Split(spot, ".")
	slot, signature := parts[1], parts[2]
	other := NewCodes([]byte("another secret"), publicURL(t, "https://game.example"), venue, newSettings())

	for name, code := range map[string]string{
		"empty":                   "",
		"nonsense":                "nonsense",
		"no signature":            "hall-a." + slot,
		"empty signature":         "hall-a." + slot + ".",
		"cut signature":           spot[:len(spot)-1],
		"longer signature":        spot + "A",
		"other POI":               "empty." + slot + "." + signature,
		"later slot":              "hall-a." + slot + "1." + signature,
		"spot made fixed":         "hall-a.booth." + signature,
		"booth signature reused":  "hall-a.booth." + strings.Split(booth, ".")[2],
		"signed with another key": tabletCode(t, other, venue, "hall-a", start),
		"padded signature":        spot + "==",
	} {
		_, err := codes.POI(code, start)
		if err == nil {
			t.Errorf("%s: %q was accepted", name, code)
			continue
		}
		wantCode(t, err, model.ErrInvalidCode)
	}
}

func TestCodesOfChangedPOIs(t *testing.T) {
	venue := newVenue()
	codes := newCodes(t, venue, newSettings())
	spot := tabletCode(t, codes, venue, "hall-a", start)
	booth := tabletCode(t, codes, venue, "booth", start)

	// The booth moves from one POI to the other.
	venue.change("booth", func(p *model.POI) { p.Kind = model.POISpot })
	venue.change("hall-a", func(p *model.POI) { p.Kind = model.POIBooth })

	_, err := codes.POI(booth, start)
	wantCode(t, err, model.ErrInvalidCode)
	_, err = codes.POI(spot, start)
	wantCode(t, err, model.ErrInvalidCode)

	venue.remove("hall-a")
	venue.change("booth", func(p *model.POI) { p.Kind = model.POIBooth })
	if _, err := codes.POI(booth, start); err != nil {
		t.Errorf("the booth's code after it became the booth again: %v", err)
	}
	_, err = codes.POI(spot, start)
	wantCode(t, err, model.ErrInvalidCode)
}

func TestChangingThePeriodExpiresCodes(t *testing.T) {
	venue, settings := newVenue(), newSettings()
	codes := newCodes(t, venue, settings)
	code := tabletCode(t, codes, venue, "hall-a", start)

	for _, period := range []int64{5_000, 60_000} {
		settings.period.Store(period)
		_, err := codes.POI(code, start)
		wantCode(t, err, model.ErrCodeExpired)
	}
}

func TestFixedSpotCodes(t *testing.T) {
	venue, settings := newVenue(), newSettings()
	rotating := newCodes(t, venue, settings)
	fixed := newCodes(t, venue, settings)
	fixed.FixSpotCodes()

	code := tabletCode(t, fixed, venue, "hall-a", start)
	later := start.Add(30 * 24 * time.Hour)
	if got := tabletCode(t, fixed, venue, "hall-a", later); got != code {
		t.Errorf("the fixed code changed from %q to %q", code, got)
	}
	if printed := codeIn(t, rotating.FixedSpotURL("hall-a")); printed != code {
		t.Errorf("FixedSpotURL holds %q, the tablet shows %q", printed, code)
	}
	if got, err := fixed.POI(code, later); err != nil || got != "hall-a" {
		t.Errorf("POI = %q, %v, want hall-a", got, err)
	}

	// With rotation back on, printed codes stop working.
	_, err := rotating.POI(code, start)
	wantCode(t, err, model.ErrCodeExpired)

	// A rotating code does not become permanent.
	old := tabletCode(t, rotating, venue, "hall-a", start)
	_, err = fixed.POI(old, later)
	wantCode(t, err, model.ErrCodeExpired)

	// The booth keeps its own kind of code.
	_, err = fixed.POI(codeIn(t, fixed.FixedSpotURL("booth")), start)
	wantCode(t, err, model.ErrInvalidCode)
	booth := tabletCode(t, fixed, venue, "booth", start)
	if got, err := rotating.POI(booth, later); err != nil || got != "booth" {
		t.Errorf("booth: POI = %q, %v", got, err)
	}
}

// The printed booth code has to survive a restart, which makes new Codes.
func TestKeys(t *testing.T) {
	venue := newVenue()
	boothLink := func(key []byte) string {
		link, _ := NewCodes(key, publicURL(t, "https://game.example"), venue, newSettings()).BoothURL("booth")
		return link
	}

	if boothLink(Key("the same secret")) != boothLink(Key("the same secret")) {
		t.Error("the same secret gave another booth code")
	}
	if boothLink(Key("one secret")) == boothLink(Key("another secret")) {
		t.Error("different secrets gave the same booth code")
	}
	random := Key("")
	if len(random) != 32 || bytes.Equal(random, Key("")) {
		t.Errorf("keys without a secret are not random: %x", random)
	}
	if boothLink(nil) == boothLink(nil) {
		t.Error("codes without a key are signed with a fixed one")
	}

	key := []byte("a secret that changes")
	codes := NewCodes(key, publicURL(t, "https://game.example"), venue, newSettings())
	before, _ := codes.BoothURL("booth")
	key[0] = 'b'
	if after, _ := codes.BoothURL("booth"); after != before {
		t.Error("changing the caller's key changed the codes")
	}
}

func TestRotate(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		venue, settings := newVenue(), newSettings()
		codes := newCodes(t, venue, settings)
		var changes atomic.Int64
		ctx, cancel := context.WithCancel(t.Context())
		done := make(chan struct{})
		go func() {
			codes.Rotate(ctx, func() { changes.Add(1) })
			close(done)
		}()
		after := func(d time.Duration, want int64) {
			t.Helper()
			time.Sleep(d)
			synctest.Wait()
			if got := changes.Load(); got != want {
				t.Errorf("%d changes after another %v, want %d", got, d, want)
			}
		}
		// The bubble's clock starts at a whole second, in the first period.
		now := time.Now()
		after(now.Truncate(10*time.Second).Add(10*time.Second).Sub(now)-time.Second, 0)
		after(2*time.Second, 1)
		after(30*time.Second, 4)

		// A new period counts as a change at once.
		settings.period.Store(3_600_000)
		after(time.Second, 5)
		after(time.Minute, 5)

		cancel()
		<-done
	})
}

// The printed stones work with any key, and with spot codes rotating.
func TestStoneCodes(t *testing.T) {
	venue, settings := newVenue(), newSettings()
	for _, id := range []model.POIID{"spot-1", "spot-2"} {
		venue.pois[id] = model.POI{ID: id, Name: string(id), Kind: model.POISpot}
	}
	otherKey := NewCodes([]byte("another secret"), publicURL(t, "https://elsewhere.example"), venue, settings)
	later := start.Add(30 * 24 * time.Hour)
	for code, want := range map[string]model.POIID{
		"spot-1.static.IesiZP3fIA9ScB2RTCyTuQ": "spot-1",
		"spot-2.static.AhDDbMyta-4fB5Lc2o6O4w": "spot-2",
	} {
		if got, err := otherKey.POI(code, later); err != nil || got != want {
			t.Errorf("POI(%q) = %q, %v, want %q", code, got, err, want)
		}
	}

	// A stone whose POI is gone is refused, and so is one that became the booth.
	_, err := otherKey.POI("spot-3.static.R1EnbT7STPSNTNxAWEQhCQ", start)
	wantCode(t, err, model.ErrInvalidCode)
	venue.change("spot-1", func(p *model.POI) { p.Kind = model.POIBooth })
	_, err = otherKey.POI("spot-1.static.IesiZP3fIA9ScB2RTCyTuQ", start)
	wantCode(t, err, model.ErrInvalidCode)

	// A code that only looks like a stone is not one.
	_, err = otherKey.POI("spot-2.static.AhDDbMyta-4fB5Lc2o6O4x", start)
	wantCode(t, err, model.ErrInvalidCode)
}
