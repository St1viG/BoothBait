package qr

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"time"

	"BoothBait/internal/model"
)

var (
	errInvalidCode = model.APIError{Code: model.ErrInvalidCode, Message: "this code is not of this game"}
	errCodeExpired = model.APIError{Code: model.ErrCodeExpired, Message: "the code has changed; scan it again"}
)

const (
	// fixedSlot stands where the slot is in a code that never changes. It is not a
	// number.
	fixedSlot = "booth"
	// staticSlot stands there in a spot's code when spot codes are fixed.
	staticSlot = "static"
	// signatureLength is how many bytes of the signature a code carries: 128 bits,
	// which keeps the printed code easy to scan.
	signatureLength = 16
	// signingContext keeps these signatures apart from any other use of the key.
	signingContext = "BoothBait QR code\n"
	// keyLength is the length of a random key.
	keyLength = 32
	// rotationCheck is how often Rotate looks whether the codes have changed.
	rotationCheck = 200 * time.Millisecond
)

// Venue knows the points of interest as the admin set them up. It must be safe
// for concurrent use.
type Venue interface {
	// POI returns a POI, of which this package reads the kind.
	POI(id model.POIID) (model.POI, bool)
}

// Settings holds the settings of the admin panel.
type Settings interface {
	Config() model.Config
}

// Codes signs and reads the codes of the QR links. It is safe for concurrent use.
//
// A code reads "<poi>.<slot>.<signature>". The slot counts the periods of
// rounds.qrRefreshMs since 1970, so that a code changes every period. The
// booth's code has no slot: it never changes, and can be printed. After
// FixSpotCodes the same goes for the codes of the other POIs. The four codes of
// the stones (stones.go) are always accepted.
type Codes struct {
	key       []byte
	publicURL *url.URL
	venue     Venue
	settings  Settings
	now       func() time.Time
	// fixedSpots is set by FixSpotCodes.
	fixedSpots bool
}

// NewCodes returns codes signed with key, for links under publicURL. Without a
// key it makes a random one.
func NewCodes(key []byte, publicURL *url.URL, venue Venue, settings Settings) *Codes {
	if len(key) == 0 {
		key = Key("")
	}
	return &Codes{key: slices.Clone(key), publicURL: publicURL, venue: venue, settings: settings, now: time.Now}
}

// FixSpotCodes makes the codes of all POIs fixed, so that they can be printed.
// A photo of such a code starts a fight from anywhere. Call it before the Codes
// are in use.
func (c *Codes) FixSpotCodes() { c.fixedSpots = true }

// Key returns the key that signs codes for the server's QR_SECRET. Without a
// secret it is random, and the codes, the booth's printed one included, only
// last until a restart.
func Key(secret string) []byte {
	if secret != "" {
		return []byte(secret)
	}
	key := make([]byte, keyLength)
	rand.Read(key) // never fails
	return key
}

// POI returns the POI a code is of, if the code is valid at the instant at: the
// code of this period or of the one before, the booth's, or a spot's fixed one
// while spot codes are fixed.
func (c *Codes) POI(code string, at time.Time) (model.POIID, error) {
	if id, isStone, err := c.stonePOI(code); isStone {
		return id, err
	}
	body, signature, ok := cutLast(code, ".")
	// Comparing the text and not the decoded bytes accepts one spelling of a
	// signature only.
	if !ok || !hmac.Equal([]byte(signature), []byte(c.sign(body))) {
		return "", errInvalidCode
	}
	name, slot, ok := cutLast(body, ".")
	if !ok {
		return "", errInvalidCode
	}
	id := model.POIID(name)
	poi, ok := c.venue.POI(id)
	// A POI that became the booth, or stopped being it, has another kind of code.
	if !ok || (slot == fixedSlot) != (poi.Kind == model.POIBooth) {
		return "", errInvalidCode
	}
	if slot == fixedSlot {
		return id, nil
	}
	if slot == staticSlot {
		if !c.fixedSpots {
			return "", errCodeExpired
		}
		return id, nil
	}
	number, err := strconv.ParseInt(slot, 10, 64)
	if err != nil {
		return "", errInvalidCode
	}
	if current := at.UnixMilli() / c.period(); number != current && number != current-1 {
		return "", errCodeExpired
	}
	return id, nil
}

// TabletQR is what the tablet of a POI shows at the instant at. ExpiresAt is when
// the codes next change, also at the booth, whose own code stays the same.
func (c *Codes) TabletQR(poi model.POI, at time.Time) model.TabletQR {
	period := c.period()
	slot := at.UnixMilli() / period
	return model.TabletQR{
		URL:       c.link(poi, slot),
		ExpiresAt: model.UnixMs((slot + 1) * period),
	}
}

// BoothURL returns the link to print for the booth. It reports false for a POI
// that is not the booth.
func (c *Codes) BoothURL(id model.POIID) (string, bool) {
	poi, ok := c.venue.POI(id)
	if !ok || poi.Kind != model.POIBooth {
		return "", false
	}
	return c.link(poi, 0), true
}

// FixedSpotURL returns the link to print for a POI other than the booth. Servers
// with the same key and public URL accept it after FixSpotCodes. It does not
// check that the POI exists.
func (c *Codes) FixedSpotURL(id model.POIID) string {
	return c.linkIn(id, staticSlot)
}

// Rotate calls changed every time the codes change, also because the period
// does, until ctx is done. The server passes it the hub's RefreshTablets.
func (c *Codes) Rotate(ctx context.Context, changed func()) {
	ticker := time.NewTicker(rotationCheck)
	defer ticker.Stop()
	shown := c.now().UnixMilli() / c.period()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
		if slot := c.now().UnixMilli() / c.period(); slot != shown {
			shown = slot
			changed()
		}
	}
}

// link is the URL a QR code of a POI holds in a slot.
func (c *Codes) link(poi model.POI, slot int64) string {
	switch {
	case poi.Kind == model.POIBooth:
		return c.linkIn(poi.ID, fixedSlot)
	case c.fixedSpots:
		return c.linkIn(poi.ID, staticSlot)
	}
	return c.linkIn(poi.ID, strconv.FormatInt(slot, 10))
}

// linkIn is the URL of the signed code of a POI with the given slot.
func (c *Codes) linkIn(id model.POIID, slot string) string {
	body := string(id) + "." + slot
	link := c.publicURL.JoinPath("scan")
	link.RawQuery = url.Values{"code": {body + "." + c.sign(body)}}.Encode()
	return link.String()
}

func (c *Codes) sign(body string) string {
	signature := hmac.New(sha256.New, c.key)
	signature.Write([]byte(signingContext + body))
	return base64.RawURLEncoding.EncodeToString(signature.Sum(nil)[:signatureLength])
}

// period is how long a rotating code lasts, in milliseconds.
func (c *Codes) period() int64 {
	return max(1, int64(c.settings.Config().Rounds.QRRefreshMs))
}

// cutLast is strings.Cut at the last separator.
func cutLast(s, separator string) (before, after string, found bool) {
	i := strings.LastIndex(s, separator)
	if i < 0 {
		return s, "", false
	}
	return s[:i], s[i+len(separator):], true
}
