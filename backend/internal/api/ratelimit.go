package api

import (
	"net"
	"net/http"
	"net/netip"
	"strings"
	"sync"
	"time"

	"BoothBait/internal/model"
)

var errTooManyRequests = model.APIError{Code: model.ErrTooManyRequests, Message: "too many attempts; wait and retry"}

// rateLimiter allows each client address a number of failed attempts per window.
// It guards endpoints where a code or a password could be guessed. Clients behind
// one public address, such as the venue's Wi-Fi or a tunnel, share one limit.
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
	client := clientAddress(r)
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

// clientAddress is the address a request comes from. A proxy in front of the
// server, such as Caddy, connects from a loopback or private address and puts the
// client it saw at the end of X-Forwarded-For. The header of a peer on a public
// address is ignored, so that nobody out there can choose their own address.
func clientAddress(r *http.Request) string {
	peer, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		peer = r.RemoteAddr
	}
	if address, err := netip.ParseAddr(peer); err != nil || !mayBeProxy(address) {
		return peer
	}
	headers := r.Header.Values("X-Forwarded-For")
	if len(headers) == 0 {
		return peer
	}
	// Only the last address is the proxy's word; the client may have sent others.
	hops := strings.Split(headers[len(headers)-1], ",")
	client, err := netip.ParseAddr(strings.TrimSpace(hops[len(hops)-1]))
	if err != nil {
		return peer
	}
	return client.Unmap().String()
}

func mayBeProxy(peer netip.Addr) bool {
	peer = peer.Unmap()
	return peer.IsLoopback() || peer.IsPrivate()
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
