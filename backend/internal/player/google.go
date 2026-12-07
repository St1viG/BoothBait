package player

import (
	"context"
	"errors"
	"strings"

	"github.com/coreos/go-oidc/v3/oidc"

	"BoothBait/internal/model"
)

// GoogleVerifier checks a credential from Google's sign-in button and returns the
// Google account it is of. A credential that is not valid is a model.APIError with
// model.ErrGoogleInvalid.
type GoogleVerifier interface {
	Verify(ctx context.Context, credential string) (sub string, err error)
}

var errGoogleInvalid = model.APIError{Code: model.ErrGoogleInvalid, Message: "Google did not vouch for this sign-in; try again"}

// Google's keys, which sign its ID tokens, and the issuer the tokens name.
const (
	googleIssuer = "https://accounts.google.com"
	googleKeys   = "https://www.googleapis.com/oauth2/v3/certs"
)

// googleVerifier checks Google ID tokens with Google's published keys, which it
// fetches and keeps until they change.
type googleVerifier struct {
	verifier *oidc.IDTokenVerifier
}

// NewGoogleVerifier checks the ID tokens Google issues to the web client with
// this id: signed by Google, for this client, and not expired.
func NewGoogleVerifier(clientID string) GoogleVerifier {
	keys := oidc.NewRemoteKeySet(context.Background(), googleKeys)
	return &googleVerifier{verifier: oidc.NewVerifier(googleIssuer, keys, &oidc.Config{ClientID: clientID})}
}

func (g *googleVerifier) Verify(ctx context.Context, credential string) (string, error) {
	if strings.TrimSpace(credential) == "" {
		return "", errGoogleInvalid
	}
	token, err := g.verifier.Verify(ctx, credential)
	if err != nil {
		// Google's keys could not be fetched: the server's trouble, not the player's.
		if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
			return "", err
		}
		return "", errGoogleInvalid
	}
	if token.Subject == "" {
		return "", errGoogleInvalid
	}
	return token.Subject, nil
}
