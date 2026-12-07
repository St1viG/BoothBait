package player

import (
	"context"
	"strings"
	"testing"

	"BoothBait/internal/model"
)

// fakeGoogle vouches for credentials of the form "google:<sub>".
type fakeGoogle struct{}

func (fakeGoogle) Verify(_ context.Context, credential string) (string, error) {
	sub, ok := strings.CutPrefix(credential, "google:")
	if !ok || sub == "" {
		return "", errGoogleInvalid
	}
	return sub, nil
}

func authenticates(t *testing.T, players *Registry, token string, want model.PlayerID) {
	t.Helper()
	if got, err := players.Authenticate(context.Background(), token); err != nil || got != want {
		t.Errorf("Authenticate(%q) = %q, %v, want %q", token, got, err, want)
	}
}

func TestLinkGoogle(t *testing.T) {
	players := NewRegistry(nil)
	ana, _ := create(t, players, "ana")
	bo, _ := create(t, players, "bo")

	if err := players.LinkGoogle(ana.ID, "g-ana"); err != nil {
		t.Fatalf("linking: %v", err)
	}
	if err := players.LinkGoogle(ana.ID, "g-ana"); err != nil {
		t.Errorf("linking the same account again: %v, want nothing to change", err)
	}
	wantCode(t, players.LinkGoogle(bo.ID, "g-ana"), model.ErrGoogleTaken)
	wantCode(t, players.LinkGoogle(ana.ID, "g-other"), model.ErrAlreadySaved)
	wantCode(t, players.LinkGoogle("nobody", "g-x"), model.ErrUnauthorized)

	subs := map[string]string{}
	for _, record := range players.Records() {
		subs[record.Username] = record.GoogleSub
	}
	if subs["ana"] != "g-ana" || subs["bo"] != "" {
		t.Errorf("Google accounts = %v, want ana saved with g-ana and bo not saved", subs)
	}
}

func TestSignInGoogleAddsADevice(t *testing.T) {
	players := NewRegistry(nil)
	ana, first := create(t, players, "ana")

	_, _, err := players.SignInGoogle("g-ana")
	wantCode(t, err, model.ErrAccountNotFound)

	if err := players.LinkGoogle(ana.ID, "g-ana"); err != nil {
		t.Fatal(err)
	}
	record, second, err := players.SignInGoogle("g-ana")
	if err != nil {
		t.Fatalf("signing in: %v", err)
	}
	if record.ID != ana.ID || second == "" || second == first {
		t.Fatalf("signed in as %+v with token %q, want ana with a new token", record, second)
	}
	// Both devices stay signed in.
	authenticates(t, players, first, ana.ID)
	authenticates(t, players, second, ana.ID)
}

func TestSignInGoogleEndsTheOldestOfTooManyDevices(t *testing.T) {
	players := NewRegistry(nil)
	ana, first := create(t, players, "ana")
	if err := players.LinkGoogle(ana.ID, "g-ana"); err != nil {
		t.Fatal(err)
	}
	var tokens []string
	for range maxExtraTokens + 1 {
		_, token, err := players.SignInGoogle("g-ana")
		if err != nil {
			t.Fatal(err)
		}
		tokens = append(tokens, token)
	}

	_, err := players.Authenticate(context.Background(), tokens[0])
	wantCode(t, err, model.ErrUnauthorized)
	for _, token := range tokens[1:] {
		authenticates(t, players, token, ana.ID)
	}
	// The token of the registration is not one of the extra ones.
	authenticates(t, players, first, ana.ID)
	if got := len(players.Records()[0].ExtraTokenHashes); got != maxExtraTokens {
		t.Errorf("%d extra tokens kept, want %d", got, maxExtraTokens)
	}
}

func TestSavedDevicesAndGoogleSurviveARestart(t *testing.T) {
	players := NewRegistry(nil)
	ana, first := create(t, players, "ana")
	if err := players.LinkGoogle(ana.ID, "g-ana"); err != nil {
		t.Fatal(err)
	}
	_, second, err := players.SignInGoogle("g-ana")
	if err != nil {
		t.Fatal(err)
	}

	restarted := NewRegistry(players.Records())

	authenticates(t, restarted, first, ana.ID)
	authenticates(t, restarted, second, ana.ID)
	if record, _, err := restarted.SignInGoogle("g-ana"); err != nil || record.ID != ana.ID {
		t.Errorf("signing in after a restart: %+v, %v", record, err)
	}
}

func TestRemoveEndsEveryDeviceAndFreesTheGoogleAccount(t *testing.T) {
	players := NewRegistry(nil)
	ana, first := create(t, players, "ana")
	if err := players.LinkGoogle(ana.ID, "g-ana"); err != nil {
		t.Fatal(err)
	}
	_, second, _ := players.SignInGoogle("g-ana")

	players.Remove(ana.ID)

	for _, token := range []string{first, second} {
		_, err := players.Authenticate(context.Background(), token)
		wantCode(t, err, model.ErrUnauthorized)
	}
	bo, _ := create(t, players, "bo")
	if err := players.LinkGoogle(bo.ID, "g-ana"); err != nil {
		t.Errorf("the Google account of a removed player: %v, want it free", err)
	}
}

func TestServiceSavesAndSignsInWithGoogle(t *testing.T) {
	game := &fakeGame{}
	parts := game.parts()
	parts.Online, parts.Google = true, fakeGoogle{}
	service := NewService(NewRegistry(nil), parts)
	guest, err := service.Register(t.Context(), model.RegisterRequest{Username: "Visitor"})
	if err != nil {
		t.Fatal(err)
	}
	if guest.Profile.Saved {
		t.Error("a new guest is saved")
	}

	_, err = service.SaveWithGoogle(t.Context(), guest.Profile.ID, model.GoogleRequest{Credential: "forged"})
	wantCode(t, err, model.ErrGoogleInvalid)
	profile, err := service.SaveWithGoogle(t.Context(), guest.Profile.ID, model.GoogleRequest{Credential: "google:g-1"})
	if err != nil || !profile.Saved {
		t.Fatalf("saving: %+v, %v", profile, err)
	}

	signedIn, err := service.SignInWithGoogle(t.Context(), model.GoogleRequest{Credential: "google:g-1"})
	if err != nil {
		t.Fatalf("signing in: %v", err)
	}
	if signedIn.Token == "" || signedIn.Token == guest.Token || signedIn.Profile.ID != guest.Profile.ID ||
		signedIn.Profile.Username != "Visitor" || !signedIn.Profile.Saved || signedIn.Scan != nil {
		t.Errorf("signed in as %+v, want Visitor with a new token", signedIn)
	}
	_, err = service.SignInWithGoogle(t.Context(), model.GoogleRequest{Credential: "google:g-2"})
	wantCode(t, err, model.ErrAccountNotFound)
}

func TestServiceWithoutGoogle(t *testing.T) {
	service, _ := newService(&fakeGame{})
	id := register(t, service, "Ana").Profile.ID

	_, err := service.SaveWithGoogle(t.Context(), id, model.GoogleRequest{Credential: "google:g-1"})
	wantCode(t, err, model.ErrGoogleDisabled)
	_, err = service.SignInWithGoogle(t.Context(), model.GoogleRequest{Credential: "google:g-1"})
	wantCode(t, err, model.ErrGoogleDisabled)
}

// The real verifier refuses what is not a token before it asks Google for keys.
func TestGoogleVerifierRefusesWhatIsNotAToken(t *testing.T) {
	verifier := NewGoogleVerifier("client.apps.googleusercontent.com")
	for _, credential := range []string{"", "   ", "not-a-jwt", "a.b.c"} {
		_, err := verifier.Verify(t.Context(), credential)
		wantCode(t, err, model.ErrGoogleInvalid)
	}
}
