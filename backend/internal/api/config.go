package api

import (
	"cmp"
	"errors"
	"fmt"
	"log"
	"net/url"
	"strings"
)

const (
	defaultAddr = ":8080"
	// defaultPublicURL is the frontend's dev server.
	defaultPublicURL = "http://localhost:5173"
	// minQRSecretLength keeps the secret out of reach of someone who tries every
	// short one against a printed code.
	minQRSecretLength = 16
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
}

// LoadConfig reads ADDR, PUBLIC_URL, ADMIN_PASSWORD and QR_SECRET through getenv.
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
	return Config{
		Addr:          cmp.Or(getenv("ADDR"), defaultAddr),
		PublicURL:     publicURL,
		AdminPassword: getenv("ADMIN_PASSWORD"),
		QRSecret:      qrSecret,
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
