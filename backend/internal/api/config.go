package api

import (
	"cmp"
	"errors"
	"fmt"
	"log"
	"net/url"
	"strconv"
	"strings"
)

const (
	defaultAddr = ":8080"
	// defaultPublicURL is the frontend's dev server.
	defaultPublicURL = "http://localhost:5173"
	// minQRSecretLength keeps the secret out of reach of someone who tries every
	// short one against a printed code.
	minQRSecretLength = 16
	// defaultDBPath and defaultQuestionsDir are relative to the working directory,
	// which is backend/ for `go run ./cmd/server`. The container sets both.
	defaultDBPath       = "data/boothbait.db"
	defaultQuestionsDir = "data/questions"
)

// Mode is how players reach a fight.
type Mode string

const (
	// ModeVenue is the game at an event: players scan the QR code of a spot.
	ModeVenue Mode = "venue"
	// ModeOnline is the demo on the internet: players tap a spot in the app,
	// register with a name alone, and the game is always on.
	ModeOnline Mode = "online"
)

// Config is how the server runs, read from its environment. The settings of the
// game are model.Config.
type Config struct {
	// Addr is the address to listen on.
	Addr string
	// PublicURL is where players reach the app, without a trailing slash. Tablets
	// show links under it.
	PublicURL *url.URL
	// AdminPassword protects the admin API, which is off without one.
	AdminPassword string
	// QRSecret signs the QR codes. Without it they only last until a restart.
	QRSecret string
	// StaticQR fixes the codes of all POIs, so that they can be printed. A photo
	// of a code then starts a fight from anywhere.
	StaticQR bool
	// DBPath is the SQLite file the game is saved in. The server creates it, and
	// its folder.
	DBPath string
	// QuestionsDir holds the question pools, one JSON file per boss. They seed a
	// new database; once the game is saved, its pools are the saved ones.
	QuestionsDir string
	// Mode is the venue game, the default, or the online demo.
	Mode Mode
	// GoogleClientID is the OAuth client of Google's sign-in button, with which an
	// online player saves their account. Empty turns that off.
	GoogleClientID string
}

// Online is true for the online demo.
func (c Config) Online() bool { return c.Mode == ModeOnline }

// LoadConfig reads ADDR, PUBLIC_URL, ADMIN_PASSWORD, QR_SECRET, STATIC_QR,
// DB_PATH, QUESTIONS_DIR, GAME_MODE and GOOGLE_CLIENT_ID through getenv.
func LoadConfig(getenv func(string) string) (Config, error) {
	rawURL := getenv("PUBLIC_URL")
	if rawURL == "" {
		rawURL = defaultPublicURL
		log.Printf("PUBLIC_URL is not set; using %s, which only works in development", rawURL)
	}
	publicURL, err := parsePublicURL(rawURL)
	if err != nil {
		return Config{}, fmt.Errorf("PUBLIC_URL: %w", err)
	}
	qrSecret := getenv("QR_SECRET")
	switch {
	case qrSecret == "":
		log.Print("QR_SECRET is not set; QR codes, the printed booth code included, stop working at a restart")
	case len(qrSecret) < minQRSecretLength:
		return Config{}, fmt.Errorf("QR_SECRET: must be at least %d characters", minQRSecretLength)
	}
	staticQR, err := strconv.ParseBool(cmp.Or(getenv("STATIC_QR"), "false"))
	if err != nil {
		return Config{}, errors.New("STATIC_QR: must be true or false")
	}
	mode := Mode(cmp.Or(getenv("GAME_MODE"), string(ModeVenue)))
	if mode != ModeVenue && mode != ModeOnline {
		return Config{}, fmt.Errorf("GAME_MODE: must be %s or %s", ModeVenue, ModeOnline)
	}
	return Config{
		Mode:           mode,
		GoogleClientID: strings.TrimSpace(getenv("GOOGLE_CLIENT_ID")),
		StaticQR:       staticQR,
		Addr:           cmp.Or(getenv("ADDR"), defaultAddr),
		PublicURL:      publicURL,
		AdminPassword:  getenv("ADMIN_PASSWORD"),
		QRSecret:       qrSecret,
		DBPath:         cmp.Or(getenv("DB_PATH"), defaultDBPath),
		QuestionsDir:   cmp.Or(getenv("QUESTIONS_DIR"), defaultQuestionsDir),
	}, nil
}

// parsePublicURL accepts a URL that paths can be added to. Its errors leave the
// value out, since a wrong one may hold a password.
func parsePublicURL(raw string) (*url.URL, error) {
	parsed, err := url.Parse(strings.TrimRight(raw, "/"))
	switch {
	case err != nil:
		return nil, errors.New("not a URL")
	case parsed.Scheme != "http" && parsed.Scheme != "https":
		return nil, errors.New("must start with http:// or https://")
	case parsed.Hostname() == "":
		return nil, errors.New("must name a host")
	case parsed.User != nil:
		return nil, errors.New("must not hold a user name or password")
	case parsed.RawQuery != "" || parsed.ForceQuery || parsed.Fragment != "":
		return nil, errors.New("must not have a query or a fragment")
	}
	return parsed, nil
}
