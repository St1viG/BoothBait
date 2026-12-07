package api

import (
	"strings"
	"testing"
)

func env(values map[string]string) func(string) string {
	return func(name string) string { return values[name] }
}

func TestLoadConfigDefaults(t *testing.T) {
	config, err := LoadConfig(env(nil))
	if err != nil {
		t.Fatal(err)
	}
	if config.Addr != ":8080" {
		t.Errorf("Addr = %q, want :8080", config.Addr)
	}
	if got := config.PublicURL.String(); got != "http://localhost:5173" {
		t.Errorf("PublicURL = %q, want http://localhost:5173", got)
	}
	if config.AdminPassword != "" {
		t.Errorf("AdminPassword = %q, want none", config.AdminPassword)
	}
	if config.QRSecret != "" {
		t.Errorf("QRSecret = %q, want none", config.QRSecret)
	}
	if config.DBPath != "data/boothbait.db" || config.QuestionsDir != "data/questions" {
		t.Errorf("DBPath, QuestionsDir = %q, %q, want the defaults next to the shipped pools", config.DBPath, config.QuestionsDir)
	}
}

func TestLoadConfigQRSecret(t *testing.T) {
	secret := "sixteen or more!"
	config, err := LoadConfig(env(map[string]string{"QR_SECRET": secret}))
	if err != nil || config.QRSecret != secret {
		t.Errorf("QRSecret = %q, %v, want %q", config.QRSecret, err, secret)
	}

	_, err = LoadConfig(env(map[string]string{"QR_SECRET": "hunter2"}))
	if err == nil || !strings.HasPrefix(err.Error(), "QR_SECRET: ") || strings.Contains(err.Error(), "hunter2") {
		t.Errorf("a short secret: error = %v, want one that names QR_SECRET and not the secret", err)
	}
}

func TestLoadConfigStaticQR(t *testing.T) {
	for value, want := range map[string]bool{"": false, "0": false, "false": false, "1": true, "true": true} {
		config, err := LoadConfig(env(map[string]string{"STATIC_QR": value}))
		if err != nil || config.StaticQR != want {
			t.Errorf("STATIC_QR=%q: StaticQR = %t, %v, want %t", value, config.StaticQR, err, want)
		}
	}
	if _, err := LoadConfig(env(map[string]string{"STATIC_QR": "yes please"})); err == nil || !strings.HasPrefix(err.Error(), "STATIC_QR: ") {
		t.Errorf("error = %v, want one that names STATIC_QR", err)
	}
}

func TestLoadConfigFromEnvironment(t *testing.T) {
	config, err := LoadConfig(env(map[string]string{
		"ADDR":           "127.0.0.1:9000",
		"PUBLIC_URL":     "https://game.example/play/",
		"ADMIN_PASSWORD": "secret",
		"DB_PATH":        "/data/boothbait.db",
		"QUESTIONS_DIR":  "/data/questions",
	}))
	if err != nil {
		t.Fatal(err)
	}
	if config.Addr != "127.0.0.1:9000" {
		t.Errorf("Addr = %q", config.Addr)
	}
	if got := config.PublicURL.String(); got != "https://game.example/play" {
		t.Errorf("PublicURL = %q, want it without the trailing slash", got)
	}
	if config.AdminPassword != "secret" {
		t.Errorf("AdminPassword = %q", config.AdminPassword)
	}
	if config.DBPath != "/data/boothbait.db" || config.QuestionsDir != "/data/questions" {
		t.Errorf("DBPath, QuestionsDir = %q, %q", config.DBPath, config.QuestionsDir)
	}
}

func TestLoadConfigRejectsPublicURL(t *testing.T) {
	for _, raw := range []string{
		"localhost:5173",
		"game.example",
		"ftp://game.example",
		"https://",
		"https://:443",
		"https://user:hunter2@game.example",
		"https://game.example?x=1",
		"https://game.example?",
		"https://game.example#top",
		"https://bad host",
	} {
		t.Run(raw, func(t *testing.T) {
			_, err := LoadConfig(env(map[string]string{"PUBLIC_URL": raw}))
			if err == nil {
				t.Fatal("LoadConfig accepted it")
			}
			if !strings.HasPrefix(err.Error(), "PUBLIC_URL: ") {
				t.Errorf("error %q does not name PUBLIC_URL", err)
			}
			if strings.Contains(err.Error(), "hunter2") {
				t.Errorf("error %q shows the password", err)
			}
		})
	}
}

func TestLoadConfigGameMode(t *testing.T) {
	for value, want := range map[string]Mode{"": ModeVenue, "venue": ModeVenue, "online": ModeOnline} {
		config, err := LoadConfig(env(map[string]string{"GAME_MODE": value}))
		if err != nil || config.Mode != want {
			t.Errorf("GAME_MODE=%q: Mode = %q, %v, want %q", value, config.Mode, err, want)
		}
		if config.Online() != (want == ModeOnline) {
			t.Errorf("GAME_MODE=%q: Online() = %v", value, config.Online())
		}
	}

	_, err := LoadConfig(env(map[string]string{"GAME_MODE": "Online"}))
	if err == nil || !strings.HasPrefix(err.Error(), "GAME_MODE: ") {
		t.Errorf("an unknown mode: error = %v, want one that names GAME_MODE", err)
	}
}

func TestLoadConfigGoogleClientID(t *testing.T) {
	config, err := LoadConfig(env(map[string]string{"GOOGLE_CLIENT_ID": " client.apps.googleusercontent.com "}))
	if err != nil || config.GoogleClientID != "client.apps.googleusercontent.com" {
		t.Errorf("GoogleClientID = %q, %v", config.GoogleClientID, err)
	}
	if config, _ := LoadConfig(env(nil)); config.GoogleClientID != "" {
		t.Errorf("GoogleClientID = %q without the variable, want none", config.GoogleClientID)
	}
}
