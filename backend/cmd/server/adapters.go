package main

import (
	"context"
	"log/slog"
	"slices"
	"time"

	"BoothBait/internal/api"
	"BoothBait/internal/game"
	"BoothBait/internal/model"
	"BoothBait/internal/player"
	"BoothBait/internal/qr"
	"BoothBait/internal/store"
	"BoothBait/internal/venue"
)

// savingPublisher passes everything on to the hub and notes what it means for the
// saved game. A message that only shows a fight in progress (a question, an
// answer, a round's players) saves nothing, so a busy venue does not save more
// than once per delay for each of them; the result of the fight does, and so does
// everything that is announced to all.
//
// It also asks for the leaderboard to be told the scores, which it may not do
// itself: a publisher must not call back into the clock.
type savingPublisher struct {
	game.ClockPublisher
	changed func()
	kick    chan<- struct{}
}

func (p *savingPublisher) note() {
	p.changed()
	select {
	case p.kick <- struct{}{}:
	default:
	}
}

func (p *savingPublisher) ToPlayer(id model.PlayerID, payload model.Payload) {
	p.ClockPublisher.ToPlayer(id, payload)
	if _, ok := payload.(model.FightResult); ok {
		p.note()
	}
}

func (p *savingPublisher) ToAll(payload model.Payload) {
	p.ClockPublisher.ToAll(payload)
	p.note()
}

func (p *savingPublisher) RefreshDisplays() {
	p.ClockPublisher.RefreshDisplays()
	p.note()
}

func (p *savingPublisher) RefreshPlayer(id model.PlayerID) {
	p.ClockPublisher.RefreshPlayer(id)
	p.note()
}

func (p *savingPublisher) Reset(kind model.ResetKind) {
	p.ClockPublisher.Reset(kind)
	p.note()
}

// savedPlayers is the api.Players that also tells the feed about a new player and
// saves the registration at once: a player who is lost at a crash is signed out,
// with their token.
type savedPlayers struct {
	*player.Service
	feed  *game.Feed
	saver *store.Saver
	log   *slog.Logger
}

func (p *savedPlayers) Register(ctx context.Context, request model.RegisterRequest) (model.RegisterResponse, error) {
	response, err := p.Service.Register(ctx, request)
	if err != nil {
		return response, err
	}
	p.feed.PlayerRegistered(response.Profile.Username)
	p.saver.Changed()
	if err := p.saver.Flush(ctx); err != nil {
		p.log.Error("saving a new player", "error", err)
	}
	return response, nil
}

func (p *savedPlayers) SetEmail(ctx context.Context, id model.PlayerID, request model.EmailRequest) (model.Profile, error) {
	profile, err := p.Service.SetEmail(ctx, id, request)
	if err == nil {
		p.saver.Changed()
	}
	return profile, err
}

// SaveWithGoogle saves the link at once: it is what lets the player back in on
// another device.
func (p *savedPlayers) SaveWithGoogle(ctx context.Context, id model.PlayerID, request model.GoogleRequest) (model.Profile, error) {
	profile, err := p.Service.SaveWithGoogle(ctx, id, request)
	if err == nil {
		p.flush(ctx, "saving a player's Google account")
	}
	return profile, err
}

// SignInWithGoogle saves the new token at once, as a registration does.
func (p *savedPlayers) SignInWithGoogle(ctx context.Context, request model.GoogleRequest) (model.RegisterResponse, error) {
	response, err := p.Service.SignInWithGoogle(ctx, request)
	if err == nil {
		p.flush(ctx, "saving a sign-in with Google")
	}
	return response, err
}

func (p *savedPlayers) flush(ctx context.Context, what string) {
	p.saver.Changed()
	if err := p.saver.Flush(ctx); err != nil {
		p.log.Error(what, "error", err)
	}
}

// savedTablets is the api.Tablets that saves a pairing, whose token hash is part
// of the saved POIs.
type savedTablets struct {
	*qr.Tablets
	saver *store.Saver
	log   *slog.Logger
}

func (t *savedTablets) Pair(ctx context.Context, code string) (model.PairResponse, error) {
	response, err := t.Tablets.Pair(ctx, code)
	if err != nil {
		return response, err
	}
	t.saver.Changed()
	if err := t.saver.Flush(ctx); err != nil {
		t.log.Error("saving a paired tablet", "error", err)
	}
	return response, nil
}

// standings is the player.Game: what the rounds hold for a player.
type standings struct{ rounds *game.Rounds }

func (s standings) Standing(id model.PlayerID) player.Standing {
	var scores map[model.PlayerID]int
	var held []model.POIID
	var stats model.PlayerStats
	s.rounds.WithLedger(func(ledger *game.Ledger) {
		scores = ledger.Scores()
		stats = ledger.Stats(id)
		for _, flag := range ledger.Flags() {
			if flag.HolderID == id {
				held = append(held, flag.POIID)
			}
		}
	})
	// The POIs are read outside the ledger, which may not call the rounds.
	flags := make([]model.POI, 0, len(held))
	for _, poi := range held {
		if view, ok := s.rounds.POI(poi); ok {
			flags = append(flags, view)
		}
	}
	fought := slices.ContainsFunc(s.rounds.History(), func(f model.FightRecord) bool { return f.PlayerID == id })
	return player.Standing{Scores: scores, Flags: flags, Fought: fought, Stats: stats}
}

// playerViews builds the snapshot of a player's app: the api.PlayerViews.
type playerViews struct {
	service *player.Service
	clock   *game.Clock
	rounds  *game.Rounds
	venue   *venue.Venue
}

func (v *playerViews) PlayerSnapshot(_ context.Context, id model.PlayerID) (model.PlayerSnapshot, error) {
	profile, err := v.service.Profile(id)
	if err != nil {
		return model.PlayerSnapshot{}, err
	}
	now := time.Now()
	snapshot := model.PlayerSnapshot{
		ServerTime: model.ToUnixMs(now),
		Game:       v.clock.Game(),
		Profile:    profile,
		Cooldowns:  []model.Cooldown{},
	}
	var cooldowns []model.CooldownRecord
	v.rounds.WithLedger(func(ledger *game.Ledger) { cooldowns = ledger.Cooldowns(snapshot.ServerTime) })
	for _, cooldown := range cooldowns {
		if cooldown.PlayerID != id {
			continue
		}
		name := string(cooldown.POIID)
		if poi, ok := v.venue.POI(cooldown.POIID); ok {
			name = poi.Name
		}
		snapshot.Cooldowns = append(snapshot.Cooldowns, model.Cooldown{POIID: cooldown.POIID, POIName: name, EndsAt: cooldown.EndsAt})
	}
	snapshot.Round, snapshot.Question, snapshot.LastResult = v.rounds.Player(id)
	return snapshot, nil
}

var (
	_ api.Players     = (*savedPlayers)(nil)
	_ api.Rounds      = (*game.Rounds)(nil)
	_ api.Tablets     = (*savedTablets)(nil)
	_ api.PlayerViews = (*playerViews)(nil)
	_ api.TabletViews = (*qr.Views)(nil)
	_ player.Game     = standings{}
)
