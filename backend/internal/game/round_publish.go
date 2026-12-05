package game

import (
	"time"

	"BoothBait/internal/model"
)

// publishRound sends a round to its players, any others given, and the displays.
func (r *Rounds) publishRound(live *liveRound, others ...model.PlayerID) {
	view := live.view()
	for _, f := range live.fighters {
		r.deps.Publisher.ToPlayer(f.state.PlayerID, view)
	}
	for _, player := range others {
		r.deps.Publisher.ToPlayer(player, view)
	}
	r.deps.Publisher.ToDisplays(view)
}

func (r *Rounds) publishQuestion(live *liveRound, f *liveFighter) {
	message := live.question(f)
	r.deps.Publisher.ToPlayer(message.PlayerID, message)
	r.deps.Publisher.ToDisplays(message)
}

func (r *Rounds) publishAnswer(result model.AnswerResult) {
	r.deps.Publisher.ToPlayer(result.PlayerID, result)
	r.deps.Publisher.ToDisplays(result)
}

// deliver tells a player how their fight ended, and keeps it for their next
// snapshot. It comes after the round has been published.
func (r *Rounds) deliver(player model.PlayerID, result model.FightResult) {
	r.last[player] = result
	r.deps.Publisher.ToPlayer(player, result)
}

// publishCapture tells everyone that a flag has changed hands.
func (r *Rounds) publishCapture(id model.POIID, at time.Time) {
	if poi, ok := r.deps.Venue.POI(id); ok {
		r.deps.Publisher.ToAll(r.poiView(poi, at))
	}
}

// refreshPOI has the tablet of a POI and the displays redrawn, after its round,
// its flag or a score changed.
func (r *Rounds) refreshPOI(id model.POIID) {
	r.deps.Publisher.RefreshTablet(id)
	r.deps.Publisher.RefreshDisplays()
}

// poiView completes a POI of the venue with its flag, what capturing it awards,
// and its round.
func (r *Rounds) poiView(poi model.POI, now time.Time) model.POI {
	scoring := r.deps.Settings.Config().Scoring
	poi.Holder = nil
	if flag, held := r.ledger.Holder(poi.ID); held {
		if name, ok := r.deps.Names.Username(flag.HolderID); ok {
			poi.Holder = &model.FlagHolder{
				PlayerID:               flag.HolderID,
				Username:               name,
				TimeMs:                 flag.TimeMs,
				CapturedAt:             flag.CapturedAt,
				PassivePointsPerMinute: PassiveRate(scoring, now.Sub(flag.CapturedAt.Time())),
			}
		}
	}
	poi.CapturePoints = scoring.CapturePoints
	poi.RoundStatus = model.POIIdle
	if live, ok := r.byPOI[poi.ID]; ok {
		poi.RoundStatus = model.POIForming
		if live.status == model.RoundRunning {
			poi.RoundStatus = model.POIRunning
		}
	}
	return poi
}
