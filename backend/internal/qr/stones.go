package qr

import "BoothBait/internal/model"

// stoneCodes are the codes printed on the four stones. They are written down
// here, so the stones keep working whatever QR_SECRET the server has and
// whether or not STATIC_QR is on. Each belongs to one POI; the venue's seed has
// the same ids.
var stoneCodes = map[string]model.POIID{
	"spot-1.static.IesiZP3fIA9ScB2RTCyTuQ": "spot-1", // Twin Dragons
	"spot-2.static.AhDDbMyta-4fB5Lc2o6O4w": "spot-2", // Storm Wizard
	"spot-3.static.R1EnbT7STPSNTNxAWEQhCQ": "spot-3", // CLion
	"spot-4.static.9zlZe0Ht2qCJWnrhlU8dgg": "spot-4", // PyCharm
}

// stonePOI returns the POI of a stone's code. A stone whose POI is gone, or has
// become the booth, is refused like any other code that is not of this game.
func (c *Codes) stonePOI(code string) (model.POIID, bool, error) {
	id, ok := stoneCodes[code]
	if !ok {
		return "", false, nil
	}
	if poi, found := c.venue.POI(id); !found || poi.Kind == model.POIBooth {
		return "", true, errInvalidCode
	}
	return id, true, nil
}
