package player

import (
	"bytes"
	"context"
	"crypto/sha256"
	"errors"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"BoothBait/internal/model"
)

// wantCode checks that err is the model.APIError of a code.
func wantCode(t *testing.T, err error, code model.ErrorCode) {
	t.Helper()
	apiError, ok := errors.AsType[model.APIError](err)
	if !ok || apiError.Code != code {
		t.Errorf("error = %v, want %s", err, code)
	}
}

func create(t *testing.T, players *Registry, username string) (model.PlayerRecord, string) {
	t.Helper()
	record, token, err := players.Create(username)
	if err != nil {
		t.Fatalf("Create(%q): %v", username, err)
	}
	return record, token
}

func TestCreate(t *testing.T) {
	players := NewRegistry(nil)
	now := time.Date(2026, 12, 5, 12, 0, 0, 0, time.UTC)
	players.now = func() time.Time { return now }

	record, token := create(t, players, "  Ana  ")

	if record.Username != "Ana" || record.ID == "" || record.CreatedAt != model.ToUnixMs(now) {
		t.Errorf("record = %+v, want Ana with an id, created now", record)
	}
	if record.EmailStatus != model.EmailNone || record.Email != nil {
		t.Errorf("a new player has email %v %q", record.Email, record.EmailStatus)
	}
	// 128 bits in base32 take 26 characters.
	if len(token) < 26 {
		t.Errorf("token %q is too short", token)
	}
	hash := sha256.Sum256([]byte(token))
	if !bytes.Equal(record.TokenHash, hash[:]) {
		t.Error("the record does not hold the hash of the token")
	}

	if got, err := players.Authenticate(t.Context(), token); err != nil || got != record.ID {
		t.Errorf("Authenticate = %q, %v, want %q", got, err, record.ID)
	}
	if name, ok := players.Username(record.ID); !ok || name != "Ana" {
		t.Errorf("Username = %q, %v, want Ana", name, ok)
	}

	other, otherToken := create(t, players, "Bo")
	if other.ID == record.ID || otherToken == token {
		t.Error("two players share an id or a token")
	}
}

func TestAuthenticateRejectsOtherTokens(t *testing.T) {
	players := NewRegistry(nil)
	record, token := create(t, players, "Ana")

	for _, wrong := range []string{"", "x", token + "x", strings.ToLower(token), string(record.ID), string(record.TokenHash)} {
		_, err := players.Authenticate(context.Background(), wrong)
		wantCode(t, err, model.ErrUnauthorized)
	}
}

func TestUsernames(t *testing.T) {
	valid := []string{
		"A",
		strings.Repeat("a", 20),
		strings.Repeat("ж", 20), // 40 bytes
		strings.Repeat("🚀", 20), // 80 bytes
		"Ana Marić",
		"日本語",
		"x<y> & 'z'!",
		"❤️",
	}
	for _, name := range valid {
		if got, err := cleanUsername(name); err != nil || got != name {
			t.Errorf("cleanUsername(%q) = %q, %v, want it accepted", name, got, err)
		}
	}

	invalid := []string{
		"",
		"   ",
		"\t\n",
		strings.Repeat("a", 21),
		strings.Repeat("ж", 21),
		"a\nb",
		"a\tb",
		"a\x00b",
		"a\u200bb",     // zero width space
		"a\u202eb",     // writes what follows from right to left
		"a\u00a0b",     // a space that is not the plain one
		"\u200b",       // nothing to see
		"bad \xff utf", // not UTF-8
	}
	for _, name := range invalid {
		_, err := cleanUsername(name)
		wantCode(t, err, model.ErrInvalidUsername)
	}
}

func TestUsernamesAreUniqueIgnoringCase(t *testing.T) {
	tests := [][2]string{
		{"Ana", "ANA"},
		{"Ana", "  ana "},
		{"Šime", "šIME"},
		{"ΟΔΟΣ", "οδος"},
		{"οδος", "οδοσ"},          // both forms of the Greek sigma
		{"Kelvin", "\u212aelvin"}, // the Kelvin sign
	}
	for _, names := range tests {
		players := NewRegistry(nil)
		create(t, players, names[0])

		_, _, err := players.Create(names[1])

		wantCode(t, err, model.ErrUsernameTaken)
		if got := len(players.Records()); got != 1 {
			t.Errorf("%q then %q: %d players, want 1", names[0], names[1], got)
		}
	}
}

func TestOnlyOnePlayerGetsAName(t *testing.T) {
	players := NewRegistry(nil)
	var wait sync.WaitGroup
	results := make(chan error, 20)
	for range cap(results) {
		wait.Go(func() {
			_, _, err := players.Create("Ana")
			results <- err
		})
	}
	wait.Wait()
	close(results)

	created := 0
	for err := range results {
		if err == nil {
			created++
		} else {
			wantCode(t, err, model.ErrUsernameTaken)
		}
	}
	if created != 1 {
		t.Errorf("%d players got the name, want 1", created)
	}
}

func TestSetEmail(t *testing.T) {
	players := NewRegistry(nil)
	record, _ := create(t, players, "Ana")
	now := time.Date(2026, 12, 5, 13, 0, 0, 0, time.UTC)
	players.now = func() time.Time { return now }
	stored := func() model.PlayerRecord { return players.Records()[0] }

	if err := players.SetEmail(record.ID, model.EmailRequest{Email: " ana@example.com ", Consent: true}); err != nil {
		t.Fatal(err)
	}

	got := stored()
	if got.Email == nil || *got.Email != "ana@example.com" {
		t.Errorf("email = %v, want ana@example.com", got.Email)
	}
	if got.EmailConsentAt == nil || *got.EmailConsentAt != model.ToUnixMs(now) {
		t.Errorf("consent at %v, want now", got.EmailConsentAt)
	}
	if got.EmailStatus != model.EmailUnverified {
		t.Errorf("status = %q, want unverified", got.EmailStatus)
	}

	// A player can correct a mistyped address.
	if err := players.SetEmail(record.ID, model.EmailRequest{Email: "ana@example.org", Consent: true}); err != nil {
		t.Fatal(err)
	}
	if got := stored(); *got.Email != "ana@example.org" {
		t.Errorf("email = %q after a change", *got.Email)
	}
}

func TestSetEmailRefusals(t *testing.T) {
	players := NewRegistry(nil)
	record, _ := create(t, players, "Ana")

	wantCode(t, players.SetEmail(record.ID, model.EmailRequest{Email: "ana@example.com"}), model.ErrConsentRequired)
	for _, email := range []string{
		"",
		"ana",
		"ana@",
		"@example.com",
		"ana@localhost",
		"ana@example.",
		"ana@.com",
		"ana@example..com",
		"ana @example.com",
		"ana@exa mple.com",
		"ana@example.com, bo@example.com",
		"Ana <ana@example.com>",
		"<ana@example.com>",
		"ana@example.com (Ana)",
		`"ana smith"@example.com`,
		"ana@example.com\nBcc: bo@example.com",
		strings.Repeat("a", 250) + "@example.com",
	} {
		wantCode(t, players.SetEmail(record.ID, model.EmailRequest{Email: email, Consent: true}), model.ErrInvalidEmail)
	}
	if got := players.Records()[0]; got.Email != nil || got.EmailStatus != model.EmailNone {
		t.Errorf("a refused email was stored: %v %q", got.Email, got.EmailStatus)
	}

	wantCode(t, players.SetEmail("nobody", model.EmailRequest{Email: "a@example.com", Consent: true}), model.ErrUnauthorized)
}

func TestOrdinaryEmailsAreAccepted(t *testing.T) {
	for _, email := range []string{"ana@example.com", "a.b+booth@mail.example.co.uk", "o'neil@example.ie", "ana@exämple.com"} {
		if got, err := cleanEmail(email); err != nil || got != email {
			t.Errorf("cleanEmail(%q) = %q, %v, want it accepted", email, got, err)
		}
	}
}

func TestRemoveAndWipe(t *testing.T) {
	players := NewRegistry(nil)
	ana, anaToken := create(t, players, "Ana")
	bo, boToken := create(t, players, "Bo")

	players.Remove(ana.ID)
	players.Remove("nobody")

	if _, ok := players.Username(ana.ID); ok {
		t.Error("a removed player still has a name")
	}
	_, err := players.Authenticate(t.Context(), anaToken)
	wantCode(t, err, model.ErrUnauthorized)
	create(t, players, "ana")
	if _, err := players.Authenticate(t.Context(), boToken); err != nil {
		t.Errorf("removing Ana ended Bo's token: %v", err)
	}

	players.Wipe()

	if got := len(players.Records()); got != 0 {
		t.Errorf("%d players after a wipe", got)
	}
	_, err = players.Authenticate(t.Context(), boToken)
	wantCode(t, err, model.ErrUnauthorized)
	if _, ok := players.Username(bo.ID); ok {
		t.Error("a wiped player still has a name")
	}
	create(t, players, "Bo")
}

func TestSaveAndRestore(t *testing.T) {
	saved := NewRegistry(nil)
	at := time.Date(2026, 12, 5, 12, 0, 0, 0, time.UTC)
	saved.now = func() time.Time { at = at.Add(time.Second); return at }
	ana, anaToken := create(t, saved, "Ana")
	create(t, saved, "Bo")
	create(t, saved, "Cy")
	if err := saved.SetEmail(ana.ID, model.EmailRequest{Email: "ana@example.com", Consent: true}); err != nil {
		t.Fatal(err)
	}
	records := saved.Records()
	names := make([]string, len(records))
	for i, record := range records {
		names[i] = record.Username
	}
	if !slices.Equal(names, []string{"Ana", "Bo", "Cy"}) {
		t.Errorf("saved %v, want the oldest first", names)
	}
	records[0].Score = 40 // as the saver fills it in from the ledger

	restored := NewRegistry(records)

	if got, err := restored.Authenticate(t.Context(), anaToken); err != nil || got != ana.ID {
		t.Errorf("Authenticate = %q, %v, want %q", got, err, ana.ID)
	}
	_, _, err := restored.Create("ana")
	wantCode(t, err, model.ErrUsernameTaken)
	got := restored.Records()[0]
	if got.Email == nil || *got.Email != "ana@example.com" || got.EmailStatus != model.EmailUnverified {
		t.Errorf("restored email %v %q", got.Email, got.EmailStatus)
	}
	if got.Score != 0 {
		t.Errorf("score = %d, want it left to the ledger", got.Score)
	}
}

func TestRecordsAreCopies(t *testing.T) {
	players := NewRegistry(nil)
	record, token := create(t, players, "Ana")
	if err := players.SetEmail(record.ID, model.EmailRequest{Email: "ana@example.com", Consent: true}); err != nil {
		t.Fatal(err)
	}

	given := players.Records()
	given[0].TokenHash[0]++
	*given[0].Email = "other@example.com"
	record.TokenHash[0]++
	restored := NewRegistry(given)
	*given[0].Email = "changed@example.com"

	if _, err := players.Authenticate(t.Context(), token); err != nil {
		t.Errorf("changing a copy ended the token: %v", err)
	}
	if got := *players.Records()[0].Email; got != "ana@example.com" {
		t.Errorf("changing a copy changed the email to %q", got)
	}
	if got := *restored.Records()[0].Email; got != "other@example.com" {
		t.Errorf("a restored registry shares the saved email: %q", got)
	}
}

func TestRestoreWithoutATokenHash(t *testing.T) {
	players := NewRegistry([]model.PlayerRecord{
		{ID: "p1", Username: "Ana"},
		{ID: "p2", Username: "Bo", TokenHash: []byte("short")},
	})

	if name, ok := players.Username("p2"); !ok || name != "Bo" {
		t.Errorf("Username = %q, %v", name, ok)
	}
	players.Remove("p1")
	_, err := players.Authenticate(t.Context(), "short")
	wantCode(t, err, model.ErrUnauthorized)
}
