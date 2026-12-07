package player

import (
	"context"
	"fmt"
	"time"

	"BoothBait/internal/model"
)

var (
	errInvalidCode    = model.APIError{Code: model.ErrInvalidCode, Message: "this code is not of this game"}
	errNotBoothCode   = model.APIError{Code: model.ErrNotBoothCode, Message: "register by scanning the code at our booth"}
	errGoogleDisabled = model.APIError{Code: model.ErrGoogleDisabled, Message: "this server has no Google sign-in"}
)

// Codes reads the codes of scanned QR links, as task BE9 does.
type Codes interface {
	// POI returns the POI a code is of, if the code is valid at the instant at. A
	// code that is not of this game, or no longer valid, is a model.APIError.
	POI(code string, at time.Time) (model.POIID, error)
}

// Venue knows the points of interest as the admin set them up.
type Venue interface {
	// POI returns a POI, of which the Service reads the kind.
	POI(id model.POIID) (model.POI, bool)
}

// Fights puts players into rounds, as game.Rounds of task BE6 does.
type Fights interface {
	// Join handles a player's scan of a POI.
	Join(player model.PlayerID, poi model.POIID) (model.ScanResult, error)
}

// Game says what the fights have given a player. It may ask the Registry while
// it answers.
type Game interface {
	// Standing returns what the game holds for a player, all as of one moment.
	Standing(player model.PlayerID) Standing
}

// Standing is what the game holds for one player.
type Standing struct {
	// Scores are the points of the players. One without an entry has none.
	Scores map[model.PlayerID]int
	// Flags are the POIs whose flag the player holds.
	Flags []model.POI
	// Fought is true once a fight of the player has ended, however it did: a
	// cancelled fight counts too.
	Fought bool
	// Stats count what the player has done in the game.
	Stats model.PlayerStats
}

// Parts are what registration and profiles need from the rest of the game. All
// are required, except Online.
type Parts struct {
	Codes  Codes
	Venue  Venue
	Fights Fights
	Game   Game
	// Online is the online demo: a player registers with a name alone and is never
	// asked for an email.
	Online bool
	// Google checks the credentials of Google's sign-in button, with which an
	// online player saves their account. Nil turns that off.
	Google GoogleVerifier
}

// Service registers players and answers with their profiles. It is the server's
// api.Players.
type Service struct {
	players *Registry
	parts   Parts
	now     func() time.Time
}

// NewService returns a service for the players of a registry.
func NewService(players *Registry, parts Parts) *Service {
	return &Service{players: players, parts: parts, now: time.Now}
}

// Register creates a player. With the booth's code they go into their first fight
// there; without one they give their email and fight when they scan a boss. It is
// open at any time: before the game starts or during a pause the first fight only
// says so.
func (s *Service) Register(_ context.Context, request model.RegisterRequest) (model.RegisterResponse, error) {
	var booth model.POIID
	if request.Code != "" {
		var err error
		if booth, err = s.booth(request.Code); err != nil {
			return model.RegisterResponse{}, err
		}
	}
	record, token, err := s.players.Create(request.Username)
	if err != nil {
		return model.RegisterResponse{}, err
	}
	scan, err := s.begin(record.ID, booth, request)
	if err != nil {
		// The token would be lost with this answer, and the name with it.
		s.players.Remove(record.ID)
		return model.RegisterResponse{}, err
	}
	profile, err := s.Profile(record.ID)
	if err != nil {
		return model.RegisterResponse{}, err
	}
	return model.RegisterResponse{Token: token, Profile: profile, Scan: scan}, nil
}

// begin stores the email a new player gave, which one without a booth has to at
// the venue, and puts one at the booth into their first fight.
func (s *Service) begin(player model.PlayerID, booth model.POIID, request model.RegisterRequest) (*model.ScanResult, error) {
	if (booth == "" && !s.parts.Online) || request.Email != "" {
		if err := s.players.SetEmail(player, model.EmailRequest{Email: request.Email, Consent: request.Consent}); err != nil {
			return nil, err
		}
	}
	if booth == "" {
		return nil, nil
	}
	scan, err := s.parts.Fights.Join(player, booth)
	if err != nil {
		return nil, fmt.Errorf("player: joining the first fight: %w", err)
	}
	return &scan, nil
}

// SaveWithGoogle saves a player's account with the Google account of a credential,
// so that they can sign in with it on another device. Only the account's id is
// kept.
func (s *Service) SaveWithGoogle(ctx context.Context, player model.PlayerID, request model.GoogleRequest) (model.Profile, error) {
	sub, err := s.googleAccount(ctx, request)
	if err != nil {
		return model.Profile{}, err
	}
	if err := s.players.LinkGoogle(player, sub); err != nil {
		return model.Profile{}, err
	}
	return s.Profile(player)
}

// SignInWithGoogle signs in the player saved with the Google account of a
// credential: it answers like a registration, with a new token for this device.
func (s *Service) SignInWithGoogle(ctx context.Context, request model.GoogleRequest) (model.RegisterResponse, error) {
	sub, err := s.googleAccount(ctx, request)
	if err != nil {
		return model.RegisterResponse{}, err
	}
	record, token, err := s.players.SignInGoogle(sub)
	if err != nil {
		return model.RegisterResponse{}, err
	}
	profile, err := s.Profile(record.ID)
	if err != nil {
		return model.RegisterResponse{}, err
	}
	return model.RegisterResponse{Token: token, Profile: profile}, nil
}

func (s *Service) googleAccount(ctx context.Context, request model.GoogleRequest) (string, error) {
	if s.parts.Google == nil {
		return "", errGoogleDisabled
	}
	return s.parts.Google.Verify(ctx, request.Credential)
}

// Authenticate returns the player a token belongs to.
func (s *Service) Authenticate(ctx context.Context, token string) (model.PlayerID, error) {
	return s.players.Authenticate(ctx, token)
}

// SetEmail stores a player's email and returns their profile.
func (s *Service) SetEmail(_ context.Context, player model.PlayerID, request model.EmailRequest) (model.Profile, error) {
	if err := s.players.SetEmail(player, request); err != nil {
		return model.Profile{}, err
	}
	return s.Profile(player)
}

// Profile is what a player sees about themselves. The snapshot of the player app
// holds it too.
func (s *Service) Profile(player model.PlayerID) (model.Profile, error) {
	// The game is asked without the registry's lock, which it may need.
	standing := s.parts.Game.Standing(player)
	record, rank, ok := s.players.ranked(player, standing.Scores)
	if !ok {
		return model.Profile{}, errUnknownPlayer
	}
	return model.Profile{
		ID:          record.ID,
		Username:    record.Username,
		Score:       standing.Scores[player],
		Rank:        rank,
		EmailStatus: record.EmailStatus,
		NeedsEmail:  !s.parts.Online && standing.Fought && record.Email == nil,
		Saved:       record.GoogleSub != "",
		Flags:       standing.Flags,
		Stats:       withEmpties(standing.Stats),
	}, nil
}

// booth returns the POI of a code, which has to be the booth's.
func (s *Service) booth(code string) (model.POIID, error) {
	id, err := s.parts.Codes.POI(code, s.now())
	if err != nil {
		return "", err
	}
	poi, ok := s.parts.Venue.POI(id)
	if !ok {
		return "", errInvalidCode
	}
	if poi.Kind != model.POIBooth {
		return "", errNotBoothCode
	}
	return id, nil
}

// withEmpties gives stats an empty map and slice in place of missing ones, so the
// app gets {} and [] and never null.
func withEmpties(stats model.PlayerStats) model.PlayerStats {
	if stats.BossWins == nil {
		stats.BossWins = map[model.BossID]int{}
	}
	if stats.BossesFought == nil {
		stats.BossesFought = []model.BossID{}
	}
	return stats
}
