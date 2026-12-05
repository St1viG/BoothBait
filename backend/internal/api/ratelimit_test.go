package api

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// Many tablets, or admin tabs, started together behind one address are not guesses:
// none may be refused, however many run at the same time.
func TestRateLimiterDoesNotRefuseCorrectRequestsMadeAtOnce(t *testing.T) {
	limiter := newRateLimiter(3, time.Minute)
	var refused atomic.Int32
	var wg sync.WaitGroup
	for range 30 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			request := httptest.NewRequest(http.MethodPost, "/", nil)
			request.RemoteAddr = "203.0.113.5:1000"
			err := limiter.attempt(request, func() error {
				time.Sleep(5 * time.Millisecond) // long enough for the others to arrive
				return nil
			})
			if err != nil {
				refused.Add(1)
			}
		}()
	}
	wg.Wait()
	if n := refused.Load(); n > 0 {
		t.Errorf("%d of 30 correct requests made at once were refused", n)
	}
}

// Guesses made at once still stay within the limit: only that many are tried.
func TestRateLimiterKeepsGuessesMadeAtOnceWithinTheLimit(t *testing.T) {
	limiter := newRateLimiter(3, time.Minute)
	var tried atomic.Int32
	var wg sync.WaitGroup
	for range 30 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			request := httptest.NewRequest(http.MethodPost, "/", nil)
			request.RemoteAddr = "203.0.113.5:1000"
			_ = limiter.attempt(request, func() error {
				tried.Add(1)
				return errors.New("wrong")
			})
		}()
	}
	wg.Wait()
	if n := tried.Load(); n != 3 {
		t.Errorf("%d guesses were tried, want 3", n)
	}
}
