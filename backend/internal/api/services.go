package api

import (
	"context"

	"BoothBait/internal/model"
)

// The interfaces in this file are what the player and tablet endpoints need from
// the game. Implementations must be safe for concurrent use and must not hand out
// slices or maps that they later change.
//
// An expected failure is returned as a model.APIError value, not a pointer, and
// is sent to the client as it is. Any other error is logged and answered as
// internal. A token that is unknown, or whose player or POI is gone, is
// model.ErrUnauthorized, which makes the client drop it; no other failure may use
// that code.

// Players registers players and knows them by their tokens.
type Players interface {
	// Register creates a player from the booth's code and puts them in their
	// first fight.
	Register(ctx context.Context, request model.RegisterRequest) (model.RegisterResponse, error)
	// Authenticate returns the player a token belongs to.
	Authenticate(ctx context.Context, token string) (model.PlayerID, error)
	// SetEmail stores a player's email.
	SetEmail(ctx context.Context, player model.PlayerID, request model.EmailRequest) (model.Profile, error)
	// SaveWithGoogle saves a player's account with a Google account, in the online
	// demo.
	SaveWithGoogle(ctx context.Context, player model.PlayerID, request model.GoogleRequest) (model.Profile, error)
	// SignInWithGoogle signs in the player saved with a Google account, with a new
	// token for this device.
	SignInWithGoogle(ctx context.Context, request model.GoogleRequest) (model.RegisterResponse, error)
}

// Rounds runs the fights.
type Rounds interface {
	// Scan handles a scanned code. The player is nil without a token.
	Scan(ctx context.Context, player *model.PlayerID, code string) (model.ScanResult, error)
	// Answer answers the open question. A choice that is missing from the request
	// is -1.
	Answer(ctx context.Context, player model.PlayerID, round model.RoundID, request model.AnswerRequest) (model.AnswerResult, error)
	// Leave takes the player out of a round.
	Leave(ctx context.Context, player model.PlayerID, round model.RoundID) (model.FightResult, error)
	// Fight is a scan by tapping a spot in the online game: the player names the
	// POI instead of showing its code.
	Fight(ctx context.Context, player model.PlayerID, poi model.POIID) (model.ScanResult, error)
}

// Tablets pairs POI tablets and knows them by their tokens.
type Tablets interface {
	// Pair redeems a pairing code, which replaces the POI's previous tablet.
	Pair(ctx context.Context, pairingCode string) (model.PairResponse, error)
	// Authenticate returns the POI a tablet token belongs to.
	Authenticate(ctx context.Context, token string) (model.POIID, error)
}

// PlayerViews builds what a player's app shows.
type PlayerViews interface {
	PlayerSnapshot(ctx context.Context, player model.PlayerID) (model.PlayerSnapshot, error)
}

// TabletViews builds what a POI tablet shows.
type TabletViews interface {
	TabletSnapshot(ctx context.Context, poi model.POIID) (model.TabletSnapshot, error)
}

// Deps are the parts of the server the API works with. A missing service answers
// that it is not available yet.
type Deps struct {
	// Hub is the WebSocket hub the game publishes through. New makes one if it is
	// nil.
	Hub         *Hub
	Players     Players
	Rounds      Rounds
	Tablets     Tablets
	PlayerViews PlayerViews
	TabletViews TabletViews
	Admin       AdminDeps
	Display     DisplayDeps
}

// errUnavailable is internal and never unauthorized, so that no client drops its
// token because a part of the server is missing.
var errUnavailable = model.APIError{Code: model.ErrInternal, Message: "this is not available yet"}

type noPlayers struct{}

func (noPlayers) Register(context.Context, model.RegisterRequest) (model.RegisterResponse, error) {
	return model.RegisterResponse{}, errUnavailable
}

func (noPlayers) Authenticate(context.Context, string) (model.PlayerID, error) {
	return "", errUnavailable
}

func (noPlayers) SetEmail(context.Context, model.PlayerID, model.EmailRequest) (model.Profile, error) {
	return model.Profile{}, errUnavailable
}

func (noPlayers) SaveWithGoogle(context.Context, model.PlayerID, model.GoogleRequest) (model.Profile, error) {
	return model.Profile{}, errUnavailable
}

func (noPlayers) SignInWithGoogle(context.Context, model.GoogleRequest) (model.RegisterResponse, error) {
	return model.RegisterResponse{}, errUnavailable
}

type noRounds struct{}

func (noRounds) Scan(context.Context, *model.PlayerID, string) (model.ScanResult, error) {
	return model.ScanResult{}, errUnavailable
}

func (noRounds) Answer(context.Context, model.PlayerID, model.RoundID, model.AnswerRequest) (model.AnswerResult, error) {
	return model.AnswerResult{}, errUnavailable
}

func (noRounds) Leave(context.Context, model.PlayerID, model.RoundID) (model.FightResult, error) {
	return model.FightResult{}, errUnavailable
}

func (noRounds) Fight(context.Context, model.PlayerID, model.POIID) (model.ScanResult, error) {
	return model.ScanResult{}, errUnavailable
}

type noTablets struct{}

func (noTablets) Pair(context.Context, string) (model.PairResponse, error) {
	return model.PairResponse{}, errUnavailable
}

func (noTablets) Authenticate(context.Context, string) (model.POIID, error) {
	return "", errUnavailable
}

type noViews struct{}

func (noViews) PlayerSnapshot(context.Context, model.PlayerID) (model.PlayerSnapshot, error) {
	return model.PlayerSnapshot{}, errUnavailable
}

func (noViews) TabletSnapshot(context.Context, model.POIID) (model.TabletSnapshot, error) {
	return model.TabletSnapshot{}, errUnavailable
}
