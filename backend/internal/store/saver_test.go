package store

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"BoothBait/internal/model"
)

// fakeClock runs timers when the test advances it, on the test's goroutine.
type fakeClock struct {
	mu     sync.Mutex
	now    time.Duration
	timers []*fakeTimer
}

type fakeTimer struct {
	at      time.Duration
	f       func()
	stopped bool
}

func (t *fakeTimer) Stop() bool {
	was := !t.stopped
	t.stopped = true
	return was
}

func (c *fakeClock) after(d time.Duration, f func()) stopper {
	c.mu.Lock()
	defer c.mu.Unlock()
	t := &fakeTimer{at: c.now + d, f: f}
	c.timers = append(c.timers, t)
	return t
}

// pending is the number of timers that are waiting.
func (c *fakeClock) pending() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	n := 0
	for _, t := range c.timers {
		if !t.stopped {
			n++
		}
	}
	return n
}

func (c *fakeClock) advance(d time.Duration) {
	c.mu.Lock()
	c.now += d
	var due []*fakeTimer
	for _, t := range c.timers {
		if !t.stopped && t.at <= c.now {
			t.stopped = true
			due = append(due, t)
		}
	}
	c.mu.Unlock()
	for _, t := range due {
		t.f()
	}
}

// recorder is a Writer that remembers each save.
type recorder struct {
	mu    sync.Mutex
	saved []model.State
	err   error
	// during runs inside Save, to change things while a save is going on.
	during func()
}

func (r *recorder) Save(_ context.Context, state model.State) error {
	if r.during != nil {
		r.during()
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.err != nil {
		return r.err
	}
	r.saved = append(r.saved, state)
	return nil
}

func (r *recorder) count() int {
	r.mu.Lock()
	defer r.mu.Unlock()
	return len(r.saved)
}

func (r *recorder) last() model.State {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.saved[len(r.saved)-1]
}

// counter is a game whose only state is a score.
type counter struct {
	mu    sync.Mutex
	score int
}

func (c *counter) bump() { c.mu.Lock(); c.score++; c.mu.Unlock() }

func (c *counter) snapshot() model.State {
	c.mu.Lock()
	defer c.mu.Unlock()
	return model.State{Players: []model.PlayerRecord{{ID: "p", Score: c.score}}}
}

func newTestSaver(w Writer, game *counter, delay time.Duration) (*Saver, *fakeClock) {
	clock := &fakeClock{}
	saver := NewSaver(w, game.snapshot, delay, slog.New(slog.NewTextHandler(io.Discard, nil)))
	saver.after = clock.after
	return saver, clock
}

func TestSaverCoalescesManyChangesIntoOneSave(t *testing.T) {
	rec, game := &recorder{}, &counter{}
	saver, clock := newTestSaver(rec, game, 500*time.Millisecond)

	for i := 0; i < 100; i++ {
		game.bump()
		saver.Changed()
	}
	if rec.count() != 0 {
		t.Fatal("a save ran before the delay")
	}
	clock.advance(499 * time.Millisecond)
	if rec.count() != 0 {
		t.Fatal("a save ran before the delay")
	}
	clock.advance(time.Millisecond)
	if rec.count() != 1 || rec.last().Players[0].Score != 100 {
		t.Fatalf("want one save holding all 100 changes, got %d saves", rec.count())
	}
	if clock.pending() != 0 {
		t.Fatal("a timer is waiting with nothing to save")
	}
}

func TestSaverSavesOncePerWindow(t *testing.T) {
	rec, game := &recorder{}, &counter{}
	saver, clock := newTestSaver(rec, game, time.Second)

	for window := 1; window <= 3; window++ {
		game.bump()
		saver.Changed()
		clock.advance(300 * time.Millisecond)
		game.bump()
		saver.Changed() // the window does not move
		clock.advance(700 * time.Millisecond)
		if rec.count() != window {
			t.Fatalf("after window %d: %d saves", window, rec.count())
		}
	}
	// Quiet windows cost nothing.
	clock.advance(10 * time.Second)
	if rec.count() != 3 {
		t.Fatalf("a quiet period saved: %d saves", rec.count())
	}
}

func TestSaverChangeDuringASaveStartsTheNextOne(t *testing.T) {
	rec, game := &recorder{}, &counter{}
	saver, clock := newTestSaver(rec, game, time.Second)
	changed := false
	rec.during = func() {
		if !changed {
			changed = true
			game.bump()
			saver.Changed() // arrives while the first save is being written
		}
	}

	game.bump()
	saver.Changed()
	clock.advance(time.Second)
	if rec.count() != 1 || clock.pending() != 1 {
		t.Fatalf("%d saves and %d waiting timers, want 1 and 1", rec.count(), clock.pending())
	}
	clock.advance(time.Second)
	if rec.count() != 2 || rec.last().Players[0].Score != 2 {
		t.Fatalf("the change made during the save was lost: %d saves", rec.count())
	}
}

// A save that takes longer than the delay must not have the next ones lining up
// behind it: they would run back to back, and a Flush would wait for them all.
func TestSaverArmsNoTimerWhileATimedSaveRuns(t *testing.T) {
	rec, game := &recorder{}, &counter{}
	saver, clock := newTestSaver(rec, game, time.Second)
	waiting := -1
	rec.during = func() {
		if waiting >= 0 {
			return
		}
		game.bump()
		saver.Changed()
		saver.Changed()
		waiting = clock.pending()
	}

	game.bump()
	saver.Changed()
	clock.advance(time.Second)
	if waiting != 0 {
		t.Fatalf("%d timers waiting while a save was running, want none", waiting)
	}
	// The change made during the save gets its own window, counted from the end.
	if clock.pending() != 1 {
		t.Fatalf("%d timers waiting after the save, want 1", clock.pending())
	}
	clock.advance(time.Second)
	if rec.count() != 2 || clock.pending() != 0 {
		t.Fatalf("%d saves and %d waiting timers, want 2 and 0", rec.count(), clock.pending())
	}
}

func TestSaverSavesOnceMoreOnClose(t *testing.T) {
	rec, game := &recorder{}, &counter{}
	saver, clock := newTestSaver(rec, game, time.Minute)

	game.bump()
	saver.Changed()
	if err := saver.Close(context.Background()); err != nil {
		t.Fatal(err)
	}
	if rec.count() != 1 || rec.last().Players[0].Score != 1 {
		t.Fatalf("Close should save the pending change, got %d saves", rec.count())
	}
	if clock.pending() != 0 {
		t.Fatal("Close left a timer")
	}

	// Nothing happens after Close.
	game.bump()
	saver.Changed()
	clock.advance(time.Hour)
	if err := saver.Close(context.Background()); err != nil {
		t.Fatal(err)
	}
	if rec.count() != 1 {
		t.Fatalf("saved after Close: %d saves", rec.count())
	}
}

func TestSaverCloseWithNothingChangedDoesNotSave(t *testing.T) {
	rec, game := &recorder{}, &counter{}
	saver, _ := newTestSaver(rec, game, time.Second)
	if err := saver.Close(context.Background()); err != nil {
		t.Fatal(err)
	}
	if rec.count() != 0 {
		t.Fatal("Close saved a state that did not change")
	}
}

func TestSaverRetriesAfterAFailure(t *testing.T) {
	rec, game := &recorder{err: errors.New("disk full")}, &counter{}
	saver, clock := newTestSaver(rec, game, time.Second)

	game.bump()
	saver.Changed()
	clock.advance(time.Second)
	if saver.Err() == nil {
		t.Fatal("the failure is not reported by Err")
	}
	if clock.pending() != 1 {
		t.Fatal("a failed save should be tried again")
	}

	rec.mu.Lock()
	rec.err = nil
	rec.mu.Unlock()
	clock.advance(time.Second)
	if rec.count() != 1 || saver.Err() != nil {
		t.Fatalf("%d saves, err %v; want the retry to work", rec.count(), saver.Err())
	}
}

func TestSaverCloseReturnsTheFinalSaveError(t *testing.T) {
	rec, game := &recorder{err: errors.New("disk full")}, &counter{}
	saver, _ := newTestSaver(rec, game, time.Second)
	game.bump()
	saver.Changed()
	if err := saver.Close(context.Background()); err == nil {
		t.Fatal("Close should return the error of the last save")
	}
}

func TestSaverFlush(t *testing.T) {
	rec, game := &recorder{}, &counter{}
	saver, clock := newTestSaver(rec, game, time.Hour)
	game.bump()
	saver.Changed()
	if err := saver.Flush(context.Background()); err != nil {
		t.Fatal(err)
	}
	if rec.count() != 1 {
		t.Fatal("Flush did not save")
	}
	clock.advance(time.Hour) // the timer that was waiting finds nothing to do
	if rec.count() != 1 {
		t.Fatalf("a second save for the same change: %d saves", rec.count())
	}
}

func TestSaverConcurrentChangedAndClose(t *testing.T) {
	rec, game := &recorder{}, &counter{}
	saver := NewSaver(rec, game.snapshot, time.Millisecond, slog.New(slog.NewTextHandler(io.Discard, nil)))

	var wg sync.WaitGroup
	for g := 0; g < 8; g++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := 0; i < 200; i++ {
				game.bump()
				saver.Changed()
			}
		}()
	}
	wg.Wait()
	if err := saver.Close(context.Background()); err != nil {
		t.Fatal(err)
	}
	if got := rec.last().Players[0].Score; got != 1600 {
		t.Fatalf("the last save holds score %d, want 1600", got)
	}
	if rec.count() >= 1600 {
		t.Fatalf("%d saves for 1600 changes: nothing was coalesced", rec.count())
	}
}

// The whole path the server uses: changes, a debounced save to a file, a stop,
// and a new start that loads the same state.
func TestSaverWithAStoreSurvivesARestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "game.db")
	first := openFile(t, path)
	want := sampleState()
	saver := NewSaver(first, func() model.State { return want }, time.Hour,
		slog.New(slog.NewTextHandler(io.Discard, nil)))
	saver.Changed()
	if err := saver.Close(context.Background()); err != nil {
		t.Fatal(err)
	}
	first.Close()

	assertEqual(t, mustLoad(t, openFile(t, path)), want)
}
