package player

import (
	"fmt"
	"strings"
	"unicode"
	"unicode/utf8"

	"BoothBait/internal/model"
)

var errInvalidUsername = model.APIError{
	Code: model.ErrInvalidUsername,
	Message: fmt.Sprintf("a username has %d to %d characters, none of them invisible",
		model.MinUsernameLength, model.MaxUsernameLength),
}

// cleanUsername trims a username and checks it. Its length is counted in
// characters (code points), as the player app counts it. Names are shown on the
// venue display, so characters that cannot be seen, such as line breaks and
// direction marks, are refused.
func cleanUsername(raw string) (string, error) {
	name := strings.TrimSpace(raw)
	length := utf8.RuneCountInString(name)
	invisible := func(r rune) bool { return !unicode.IsPrint(r) }
	if !utf8.ValidString(name) ||
		length < model.MinUsernameLength || length > model.MaxUsernameLength ||
		strings.ContainsFunc(name, invisible) {
		return "", errInvalidUsername
	}
	return name, nil
}

// fold maps a username to what every name that differs from it only in case maps
// to, matching the way strings.EqualFold compares them.
func fold(name string) string {
	return strings.Map(func(r rune) rune {
		smallest := r
		for other := unicode.SimpleFold(r); other != r; other = unicode.SimpleFold(other) {
			smallest = min(smallest, other)
		}
		return smallest
	}, name)
}
