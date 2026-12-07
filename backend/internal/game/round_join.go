package game

import (
	"context"
	crand "crypto/rand"
	"errors"
	"time"

	"BoothBait/internal/boss"
	"BoothBait/internal/model"
	"BoothBait/internal/quiz"
)

// Scan handles a scanned code, which also starts or joins a fight. The player is
// nil without a token. A refused scan is a result, not an error.
func (r *Rounds) Scan(_ context.Context, player *model.PlayerID, code string) (model.ScanResult, error) {
	poi, err := r.deps.Codes.POI(code, time.Now())
	if err != nil {
		return model.ScanResult{}, err
	}
	return r.scan(player, poi)
}

// Join is Scan for a caller that has already read the code, such as the
// registration at the booth, which puts a new player in their first fight.
func (r *Rounds) Join(player model.PlayerID, poi model.POIID) (model.ScanResult, error) {
	return r.scan(&player, poi)
}

// Fight is a scan by tapping a spot, in the online game: the player names the POI
// instead of showing its code, and the same rules apply. An unknown POI is not
// found, where an unknown code is not of the game.
func (r *Rounds) Fight(_ context.Context, player model.PlayerID, poi model.POIID) (model.ScanResult, error) {
	result, err := r.scan(&player, poi)
	if err == errUnknownPOI {
		return model.ScanResult{}, errNoSuchPOI
	}
	return result, err
}

func (r *Rounds) scan(player *model.PlayerID, id model.POIID) (model.ScanResult, error) {
	now, done := r.enter()
	defer done()

	poi, ok := r.deps.Venue.POI(id)
	if !ok {
		return model.ScanResult{}, errUnknownPOI
	}
	answer, err := r.admit(player, poi, now)
	if err != nil {
		return model.ScanResult{}, err
	}
	result := model.ScanResult{
		ServerTime: model.ToUnixMs(now),
		Outcome:    answer.outcome,
		POI:        r.poiView(poi, now),
		RetryAt:    answer.retryAt,
	}
	if answer.round != nil {
		result.Round = new(answer.round.view())
	}
	return result, nil
}

// admission is what a scan led to.
type admission struct {
	outcome model.ScanOutcome
	// round is the player's round after joined and already_fighting.
	round   *liveRound
	retryAt *model.UnixMs
}

// admit puts a player who scanned a POI into its round, or says why not. The
// checks are in the order of the table of POST /api/scan in docs/API.md, of which
// the first that applies is the answer.
func (r *Rounds) admit(player *model.PlayerID, poi model.POI, now time.Time) (admission, error) {
	refuse := func(outcome model.ScanOutcome) (admission, error) {
		return admission{outcome: outcome}, nil
	}

	if player == nil {
		if poi.Kind == model.POIBooth {
			return refuse(model.ScanRegister)
		}
		return refuse(model.ScanGoToBooth)
	}
	username, ok := r.deps.Names.Username(*player)
	if !ok {
		return admission{}, errUnknownPlayer
	}
	if own, ok := r.byPlayer[*player]; ok {
		if own.poi == poi.ID {
			return admission{outcome: model.ScanJoined, round: own}, nil
		}
		return admission{outcome: model.ScanAlreadyFighting, round: own}, nil
	}
	if outcome, retryAt, refused := r.deps.Gate.Refusal(now); refused {
		return admission{outcome: outcome, retryAt: retryAt}, nil
	}

	if poi.Boss == nil {
		return refuse(model.ScanUnavailable)
	}
	live := r.byPOI[poi.ID]
	if live == nil {
		// Made before the player's own refusals, because a boss without questions
		// comes first among the answers. It is only kept if they are let in.
		config := cloneConfig(r.deps.Settings.Config())
		sequence, err := r.deps.Questions.NewSequence(poi.Boss.ID, quiz.NewSeed(), config)
		if errors.Is(err, quiz.ErrUnknownBoss) {
			return refuse(model.ScanUnavailable)
		}
		if err != nil {
			return admission{}, err
		}
		live = newLiveRound(poi, config, sequence, now)
	}
	if outcome, retryAt, refused := r.ledger.Refusal(*player, poi.ID, model.ToUnixMs(now)); refused {
		return admission{outcome: outcome, retryAt: retryAt}, nil
	}
	if live.status == model.RoundRunning {
		return refuse(model.ScanRoundRunning)
	}
	if len(live.fighters) >= model.MaxFighters {
		return refuse(model.ScanRoundFull)
	}

	r.open[live.id] = live
	r.byPOI[poi.ID] = live
	r.byPlayer[*player] = live
	f := &liveFighter{state: model.Fighter{PlayerID: *player, Username: username, Status: model.FighterWaiting}}
	boss.Prepare(&f.state, live.config.Combat, live.bossID)
	live.fighters = append(live.fighters, f)
	r.publishRound(live)
	r.refreshPOI(poi.ID)
	return admission{outcome: model.ScanJoined, round: live}, nil
}

// newLiveRound forms a round at a POI with a boss, without fighters yet.
func newLiveRound(poi model.POI, config model.Config, sequence *quiz.Sequence, now time.Time) *liveRound {
	return &liveRound{
		id:         model.RoundID(crand.Text()),
		poi:        poi.ID,
		bossID:     poi.Boss.ID,
		capturable: poi.Capturable,
		config:     config,
		sequence:   sequence,
		status:     model.RoundForming,
		createdAt:  now,
		startsAt:   now.Add(config.Rounds.JoinWindowMs.Duration()),
	}
}
