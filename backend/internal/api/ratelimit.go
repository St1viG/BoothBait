package api

import (
	"net"
	"net/http"
	"sync"
	"time"

	"BoothBait/internal/model"
)

var errTooManyRequests = model.APIError{Code: model.ErrTooManyRequests, Message: "too many attempts; wait and retry"}

// rateLimiter allows each client address a number of failed attempts per window.
// It guards endpoints where a code or a password could be guessed. Behind a proxy
// all clients share one address, and so one limit.
type rateLimiter struct {
	limit  int
	window time.Duration
	now    func() time.Time

	mu     sync.Mutex
	counts map[string]int
	// resets is when the current window ends.
	resets time.Time
}

func newRateLimiter(limit int, window time.Duration) *rateLimiter {
	return &rateLimiter{limit: limit, window: window, now: time.Now, counts: map[string]int{}}
}

// attempt runs try if the client of the request has attempts left. One that
// succeeds does not count.
func (l *rateLimiter) attempt(r *http.Request, try func() error) error {
	client, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		client = r.RemoteAddr
	}
	// Counting before trying keeps concurrent guesses within the limit.
	if !l.take(client) {
		return errTooManyRequests
	}
	if err := try(); err != nil {
		return err
	}
	l.refund(client)
	return nil
}

func (l *rateLimiter) take(client string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if now := l.now(); !now.Before(l.resets) {
		clear(l.counts)
		l.resets = now.Add(l.window)
	}
	if l.counts[client] >= l.limit {
		return false
	}
	l.counts[client]++
	return true
}

func (l *rateLimiter) refund(client string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.counts[client] > 0 {
		l.counts[client]--
	}
}
