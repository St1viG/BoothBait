package store

import (
	"context"
	"errors"
	"log/slog"
	"sync"
	"time"

	"BoothBait/internal/model"
)

// Writer is what a Saver saves to. *Store is one.
type Writer interface {
	Save(ctx context.Context, state model.State) error
}

var _ Writer = (*Store)(nil)

// Saver turns many change notifications into few saves. Whoever changes the game
// calls Changed, which costs next to nothing; at most once per delay the Saver
// takes a snapshot and writes it. Close writes a last time if anything changed.
//
// A snapshot is asked for when the save starts, not when Changed is called, so
// it holds every change made up to then. A change that arrives during a save
// starts the next one, whose delay is counted from the end of that save: however
// long saves take, they never line up behind each other.
type Saver struct {
	write    Writer
	snapshot func() model.State
	delay    time.Duration
	log      *slog.Logger

	// after starts a timer. It is time.AfterFunc, replaced in tests.
	after func(d time.Duration, f func()) stopper

	mu      sync.Mutex
	dirty   bool    // something changed since the last snapshot
	timer   stopper // set while a save is waiting for its time, or the timer's save runs
	closed  bool
	lastErr error

	// saveMu lets one save run at a time, and Close wait for it.
	saveMu sync.Mutex
}

type stopper interface{ Stop() bool }

// NewSaver returns a Saver that writes snapshot() to w at most once per delay.
// snapshot must be safe to call from another goroutine, and is called without
// any lock of the Saver held. Failed saves are logged with log (the default
// logger if nil), kept pending, and tried again after the next delay.
func NewSaver(w Writer, snapshot func() model.State, delay time.Duration, log *slog.Logger) *Saver {
	if log == nil {
		log = slog.Default()
	}
	return &Saver{
		write:    w,
		snapshot: snapshot,
		delay:    delay,
		log:      log,
		after:    func(d time.Duration, f func()) stopper { return time.AfterFunc(d, f) },
	}
}

// Changed says that the state is different from what was saved. It never blocks
// on the disk, and does nothing once the Saver is closed.
func (s *Saver) Changed() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed {
		return
	}
	s.dirty = true
	s.arm()
}

// arm starts the timer of the next save, unless one is already waiting or
// running. The caller holds mu.
func (s *Saver) arm() {
	if s.timer != nil {
		return
	}
	s.timer = s.after(s.delay, s.fire)
}

// fire is the timer: it saves, and arms the timer again if a save failed or the
// state changed during it. The timer stays set until the save is over, so a
// change made meanwhile does not start a second one.
func (s *Saver) fire() {
	s.mu.Lock()
	closed := s.closed
	s.mu.Unlock()
	if closed {
		return // Close saves the last time
	}
	_ = s.flush(context.Background())
	s.mu.Lock()
	defer s.mu.Unlock()
	s.timer = nil
	if s.dirty && !s.closed {
		s.arm()
	}
}

// flush saves now if something changed. A failure leaves the state marked
// changed, so the next flush tries again.
func (s *Saver) flush(ctx context.Context) error {
	s.saveMu.Lock()
	defer s.saveMu.Unlock()

	s.mu.Lock()
	if !s.dirty {
		s.mu.Unlock()
		return nil
	}
	// Cleared before the snapshot, so a change made while saving is not lost.
	s.dirty = false
	s.mu.Unlock()

	err := s.write.Save(ctx, s.snapshot())

	s.mu.Lock()
	defer s.mu.Unlock()
	s.lastErr = err
	if err != nil {
		s.dirty = true
		// Only the error: the state holds emails and token hashes.
		s.log.Error("saving the game state failed", "err", err)
	}
	return err
}

// Flush saves now if something changed, and returns the error of that save. It
// is for the moments the game cannot wait, such as before a backup.
func (s *Saver) Flush(ctx context.Context) error {
	return s.flush(ctx)
}

// Err returns the error of the latest save, or nil if it worked.
func (s *Saver) Err() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.lastErr
}

// Close stops the timer, waits for a save that is running, and saves once more
// if anything changed since. Later calls to Changed are ignored. It does not
// close the Writer. It is safe to call more than once.
func (s *Saver) Close(ctx context.Context) error {
	s.mu.Lock()
	if s.closed {
		s.mu.Unlock()
		return nil
	}
	s.closed = true
	if s.timer != nil {
		s.timer.Stop()
		s.timer = nil
	}
	s.mu.Unlock()

	err := s.flush(ctx)
	if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
		s.log.Warn("the last save did not finish before the server stopped")
	}
	return err
}
