package player

import (
	"encoding/json"
	"errors"
	"maps"
	"slices"
	"testing"
	"time"

	"BoothBait/internal/model"
)

// fakeGame stands in for the rest of the game. Its codes are "booth" and "spot"
// for the POIs of those names, "ghost" for a POI that is gone, and "old" for an
// expired one.
type fakeGame struct {
	joined []model.PlayerID
	// joinErr, if set, is what Join returns.
	joinErr error
	scores  map[model.PlayerID]int
	flags   []model.POI
	fought  map[model.PlayerID]bool
	stats   map[model.PlayerID]model.PlayerStats
	// asked, if set, runs inside Standing.
	asked func(model.PlayerID)
}

func (g *fakeGame) parts() Parts {
	return Parts{Codes: g, Venue: fakeVenue{}, Fights: g, Game: g}
}

func (g *fakeGame) POI(code string, _ time.Time) (model.POIID, error) {
	switch code {
	case "booth", "spot", "ghost":
		return model.POIID(code), nil
	case "old":
		return "", model.APIError{Code: model.ErrCodeExpired, Message: "scan again"}
	}
	return "", model.APIError{Code: model.ErrInvalidCode, Message: "unknown"}
}

func (g *fakeGame) Join(player model.PlayerID, poi model.POIID) (model.ScanResult, error) {
	if g.joinErr != nil {
		return model.ScanResult{}, g.joinErr
	}
	g.joined = append(g.joined, player)
	return model.ScanResult{Outcome: model.ScanJoined, POI: model.POI{ID: poi}}, nil
}

func (g *fakeGame) Standing(player model.PlayerID) Standing {
	if g.asked != nil {
		g.asked(player)
	}
	return Standing{Scores: maps.Clone(g.scores), Flags: slices.Clone(g.flags), Fought: g.fought[player], Stats: g.stats[player]}
}

type fakeVenue struct{}

func (fakeVenue) POI(id model.POIID) (model.POI, bool) {
	switch id {
	case "booth":
		return model.POI{ID: id, Kind: model.POIBooth}, true
	case "spot":
		return model.POI{ID: id, Kind: model.POISpot}, true
	}
	return model.POI{}, false
}

func newService(game *fakeGame) (*Service, *Registry) {
	players := NewRegistry(nil)
	return NewService(players, game.parts()), players
}

func register(t *testing.T, service *Service, username string) model.RegisterResponse {
	t.Helper()
	response, err := service.Register(t.Context(), model.RegisterRequest{Username: username, Code: "booth"})
	if err != nil {
		t.Fatalf("Register(%q): %v", username, err)
	}
	return response
}

func TestRegister(t *testing.T) {
	game := &fakeGame{}
	service, _ := newService(game)

	response := register(t, service, " Ana ")

	id := response.Profile.ID
	if got, err := service.Authenticate(t.Context(), response.Token); err != nil || got != id {
		t.Errorf("Authenticate = %q, %v, want %q", got, err, id)
	}
	if !slices.Equal(game.joined, []model.PlayerID{id}) {
		t.Errorf("joined %v, want the new player", game.joined)
	}
	if response.Scan.Outcome != model.ScanJoined || response.Scan.POI.ID != "booth" {
		t.Errorf("scan = %+v, want joined at the booth", response.Scan)
	}
	want := model.Profile{ID: id, Username: "Ana", Rank: 1, EmailStatus: model.EmailNone}
	if got := response.Profile; got.ID != want.ID || got.Username != want.Username || got.Score != 0 ||
		got.Rank != 1 || got.EmailStatus != want.EmailStatus || got.NeedsEmail {
		t.Errorf("profile = %+v, want %+v", got, want)
	}
}

func TestRegisterRefusals(t *testing.T) {
	tests := []struct {
		name, username, code string
		want                 model.ErrorCode
	}{
		{"unknown code", "Bo", "nonsense", model.ErrInvalidCode},
		{"expired code", "Bo", "old", model.ErrCodeExpired},
		{"code of a POI that is gone", "Bo", "ghost", model.ErrInvalidCode},
		{"code of another POI", "Bo", "spot", model.ErrNotBoothCode},
		{"bad name", " ", "booth", model.ErrInvalidUsername},
		{"taken name", "ANA", "booth", model.ErrUsernameTaken},
		// Without the booth's code, nobody learns which names are taken.
		{"taken name and another POI", "Ana", "spot", model.ErrNotBoothCode},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			game := &fakeGame{}
			service, players := newService(game)
			register(t, service, "Ana")

			_, err := service.Register(t.Context(), model.RegisterRequest{Username: test.username, Code: test.code})

			wantCode(t, err, test.want)
			if got := len(players.Records()); got != 1 || len(game.joined) != 1 {
				t.Errorf("%d players and %d joins, want only Ana", got, len(game.joined))
			}
		})
	}
}

func TestRegisterFreesTheNameWhenTheFirstFightFails(t *testing.T) {
	failure := errors.New("no questions")
	game := &fakeGame{joinErr: failure}
	service, players := newService(game)

	_, err := service.Register(t.Context(), model.RegisterRequest{Username: "Ana", Code: "booth"})

	if !errors.Is(err, failure) {
		t.Errorf("error = %v, want %v", err, failure)
	}
	if got := len(players.Records()); got != 0 {
		t.Errorf("%d players left behind", got)
	}
	game.joinErr = nil
	register(t, service, "Ana")
}

func TestRank(t *testing.T) {
	game := &fakeGame{scores: map[model.PlayerID]int{}}
	service, players := newService(game)
	ids := map[string]model.PlayerID{}
	for _, name := range []string{"first", "tied", "alsoTied", "zero", "last", "gone"} {
		ids[name] = register(t, service, name).Profile.ID
	}
	game.scores = map[model.PlayerID]int{
		ids["first"]:    200,
		ids["tied"]:     50,
		ids["alsoTied"]: 50,
		ids["last"]:     -50,
		ids["gone"]:     900,
		"never existed": 900,
	}
	players.Remove(ids["gone"])

	for name, want := range map[string]int{"first": 1, "tied": 2, "alsoTied": 2, "zero": 4, "last": 5} {
		profile, err := service.Profile(ids[name])
		if err != nil {
			t.Fatal(err)
		}
		if profile.Rank != want || profile.Score != game.scores[ids[name]] {
			t.Errorf("%s: rank %d with %d points, want rank %d", name, profile.Rank, profile.Score, want)
		}
	}
}

func TestProfileFlagsAndEmail(t *testing.T) {
	game := &fakeGame{flags: []model.POI{{ID: "spot"}}, fought: map[model.PlayerID]bool{}}
	service, _ := newService(game)
	id := register(t, service, "Ana").Profile.ID
	profile := func() model.Profile {
		t.Helper()
		got, err := service.Profile(id)
		if err != nil {
			t.Fatal(err)
		}
		return got
	}

	if got := profile(); got.NeedsEmail || len(got.Flags) != 1 || got.Flags[0].ID != "spot" {
		t.Errorf("before a fight: %+v", got)
	}
	game.fought[id] = true
	if !profile().NeedsEmail {
		t.Error("after the first fight the email is not asked for")
	}

	got, err := service.SetEmail(t.Context(), id, model.EmailRequest{Email: "ana@example.com", Consent: true})
	if err != nil {
		t.Fatal(err)
	}
	if got.NeedsEmail || got.EmailStatus != model.EmailUnverified {
		t.Errorf("after the email: %+v", got)
	}
}

func TestSetEmailPassesOnRefusals(t *testing.T) {
	service, _ := newService(&fakeGame{})
	id := register(t, service, "Ana").Profile.ID

	_, err := service.SetEmail(t.Context(), id, model.EmailRequest{Email: "ana@example.com"})
	wantCode(t, err, model.ErrConsentRequired)
	_, err = service.SetEmail(t.Context(), id, model.EmailRequest{Email: "ana", Consent: true})
	wantCode(t, err, model.ErrInvalidEmail)
}

func TestProfileOfAnUnknownPlayer(t *testing.T) {
	service, _ := newService(&fakeGame{})

	_, err := service.Profile("nobody")

	wantCode(t, err, model.ErrUnauthorized)
}

// The game names flag holders by asking the registry, so it must not be asked
// while the registry is locked.
func TestGameMayAskTheRegistry(t *testing.T) {
	game := &fakeGame{}
	service, players := newService(game)
	game.asked = func(player model.PlayerID) {
		// Taking the write lock would hang if any lock were held.
		players.Remove("nobody")
		players.Username(player)
	}

	register(t, service, "Ana")
}

func TestRegisterWithoutACodeNeedsAnEmailAndStartsNoFight(t *testing.T) {
	service, _ := newService(&fakeGame{})

	response, err := service.Register(t.Context(), model.RegisterRequest{Username: "Ana", Email: "ana@example.com", Consent: true})
	if err != nil {
		t.Fatal(err)
	}
	if response.Scan != nil || response.Token == "" || response.Profile.EmailStatus != model.EmailUnverified {
		t.Errorf("registration = %+v, want a player with an email and no fight", response)
	}

	for _, test := range []struct {
		name    string
		request model.RegisterRequest
		want    model.ErrorCode
	}{
		{"no email", model.RegisterRequest{Username: "Bo", Consent: true}, model.ErrInvalidEmail},
		{"no consent", model.RegisterRequest{Username: "Bo", Email: "bo@example.com"}, model.ErrConsentRequired},
	} {
		_, err := service.Register(t.Context(), test.request)
		wantCode(t, err, test.want)
	}
	// A refused registration leaves the name free.
	if _, err := service.Register(t.Context(), model.RegisterRequest{Username: "Bo", Email: "bo@example.com", Consent: true}); err != nil {
		t.Errorf("registering after a refusal: %v", err)
	}
}

func TestProfileStats(t *testing.T) {
	game := &fakeGame{stats: map[model.PlayerID]model.PlayerStats{}}
	service, _ := newService(game)
	id := register(t, service, "Ana").Profile.ID

	// A new player's stats reach the app as an empty object and list, not null.
	profile, err := service.Profile(id)
	if err != nil {
		t.Fatal(err)
	}
	body, err := json.Marshal(profile.Stats)
	if err != nil {
		t.Fatal(err)
	}
	if want := `{"bossWins":{},"bossesFought":[],"flagsCaptured":0,"flagsLost":0,"answersRight":0,"answersTotal":0,"bestStreak":0}`; string(body) != want {
		t.Errorf("stats = %s, want %s", body, want)
	}

	game.stats[id] = model.PlayerStats{BossWins: map[model.BossID]int{"clion": 1}, BossesFought: []model.BossID{"clion"}, FlagsCaptured: 1, AnswersRight: 9, AnswersTotal: 9, BestStreak: 9}
	if profile, _ := service.Profile(id); profile.Stats.BossWins["clion"] != 1 || profile.Stats.BestStreak != 9 {
		t.Errorf("stats = %+v, want the game's", profile.Stats)
	}
}

func newOnlineService(game *fakeGame) *Service {
	parts := game.parts()
	parts.Online = true
	return NewService(NewRegistry(nil), parts)
}

// In the online demo a visitor plays as a guest: a name is enough.
func TestOnlineRegistrationNeedsOnlyAName(t *testing.T) {
	game := &fakeGame{fought: map[model.PlayerID]bool{}}
	service := newOnlineService(game)

	response, err := service.Register(t.Context(), model.RegisterRequest{Username: "Ana"})
	if err != nil {
		t.Fatalf("Register with a name alone: %v", err)
	}
	if response.Scan != nil || response.Token == "" || response.Profile.EmailStatus != model.EmailNone {
		t.Errorf("registration = %+v, want a player without an email and no fight", response)
	}
	if len(game.joined) != 0 {
		t.Errorf("joined %v, want no fight", game.joined)
	}

	game.fought[response.Profile.ID] = true
	if profile, err := service.Profile(response.Profile.ID); err != nil || profile.NeedsEmail {
		t.Errorf("after a fight: %+v, %v, want no email asked for", profile, err)
	}
}

func TestOnlineRegistrationStillChecksAnEmailThatIsGiven(t *testing.T) {
	service := newOnlineService(&fakeGame{})

	_, err := service.Register(t.Context(), model.RegisterRequest{Username: "Ana", Email: "ana@example.com"})

	wantCode(t, err, model.ErrConsentRequired)
}
