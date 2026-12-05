package model

import "time"

// Identifiers. Clients treat them as opaque strings.
type (
	PlayerID   string
	POIID      string
	RoundID    string
	EventID    string
	QuestionID string
)

// BossID names a boss and its question pool, for example "clion".
type BossID string

// UnixMs is an instant, in milliseconds since the Unix epoch.
type UnixMs int64

// ToUnixMs converts a time to UnixMs, dropping anything below a millisecond.
func ToUnixMs(t time.Time) UnixMs {
	return UnixMs(t.UnixMilli())
}

// Time returns the instant as a time.Time.
func (u UnixMs) Time() time.Time {
	return time.UnixMilli(int64(u))
}

// Millis is a length of time in milliseconds.
type Millis int64

// ToMillis converts a duration to Millis, dropping anything below a millisecond.
func ToMillis(d time.Duration) Millis {
	return Millis(d.Milliseconds())
}

// Duration returns the length of time as a time.Duration.
func (m Millis) Duration() time.Duration {
	return time.Duration(m) * time.Millisecond
}
