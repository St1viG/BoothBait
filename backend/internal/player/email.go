package player

import (
	"net/mail"
	"slices"
	"strings"

	"BoothBait/internal/model"
)

// maxEmailLength is the longest address a mail server accepts.
const maxEmailLength = 254

var (
	errInvalidEmail    = model.APIError{Code: model.ErrInvalidEmail, Message: "that is not an email address"}
	errConsentRequired = model.APIError{Code: model.ErrConsentRequired, Message: "the email is only stored with your consent"}
)

// cleanEmail trims an email address and checks that it looks like one: a bare
// address, without a name around it, at a domain with a dot.
func cleanEmail(raw string) (string, error) {
	email := strings.TrimSpace(raw)
	parsed, err := mail.ParseAddress(email)
	if err != nil || parsed.Address != email || len(email) > maxEmailLength {
		return "", errInvalidEmail
	}
	domain := email[strings.LastIndex(email, "@")+1:]
	labels := strings.Split(domain, ".")
	if len(labels) < 2 || slices.Contains(labels, "") {
		return "", errInvalidEmail
	}
	return email, nil
}
