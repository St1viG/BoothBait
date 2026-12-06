// The files clock*.go run the game as a whole: whether fights are offered, pauses
// and times of peace, the game end, the flag reset and passive points.
// docs/features/flags-and-scoring.md gives the rules.

package game

import (
	"sync"
	"time"

	"BoothBait/internal/model"
)

// payEvery is how often held flags pay their passive points while the game runs.
const payEvery = 10 * time.Second

// The errors of the admin's actions. Each is a model.APIError, so the API can
// send it as it is.
var (
	errStarted    = model.APIError{Code: model.ErrInvalidState, Message: "the game has already started"}
	errNotRunning = model.APIError{Code: model.ErrInvalidState, Message: "only a running game can be paused"}
	errNotPaused  = model.APIError{Code: model.ErrInvalidState, Message: "only a paused game can be resumed"}
	errEndPassed  = model.APIError{Code: model.ErrInvalidState, Message: "the scheduled end has passed; change it first"}
)

// ClockPublisher sends what happens in the game to the clients. The WebSocket hub
// of the API is one. No method may wait for a client, or call back into the Clock
// or its Rounds.
type ClockPublisher interface {
	Publisher
	// Reset tells every client that flags or cooldowns were cleared, and then
	// sends each a new snapshot.
	Reset(model.ResetKind)
	RefreshTablets()
}

// Clock is the state of the game over time. It starts, pauses, resumes and ends
// the game, by hand or by the schedule in the settings, resets the flags and pays
// their passive points. It is the Gate of its rounds, and safe for concurrent use.
//
//   - The flag reset counts a full interval again after a resume or "reset map".
//   - Resuming during a time of peace skips it, up to when it was to end.
//   - The game ends at its scheduled end only, and runs again, with scores and
//     flags kept, if the end is moved later or removed.
//   - Flags earn nothing while the game is paused or over, or the server is down.
//
// A timer applies what falls due, and every method applies it first.
type Clock struct {
	rounds    *Rounds
	settings  Settings
	publisher ClockPublisher

	// op is held while the game changes, which includes calls to the rounds.
	op     sync.Mutex
	timer  *time.Timer
	closed bool

	// mu guards state against Refusal, which the rounds call while holding their
	// own lock. Only the holder of op writes state, and holds mu just for that.
	mu    sync.RWMutex
	state clockState
}

// NewClock returns the clock of a saved game, with its rounds. The zero State is
// a new game. The Gate and Publisher of deps are not used: the clock is the one,
// and publisher the other.
//
// Of the saved state, it takes the game, the scores, flags, cooldowns and fights.
// The time since they were saved earns the flags nothing.
func NewClock(deps RoundDeps, publisher ClockPublisher, saved model.State) *Clock {
	now := time.Now()
	c := &Clock{
		settings:  deps.Settings,
		publisher: publisher,
		state:     restoreClock(saved.Game, readClockSettings(deps.Settings.Config()), now),
	}
	ledger := NewLedger(saved.Players, saved.Flags, saved.Cooldowns)
	ledger.skipPassive(model.ToUnixMs(now))
	deps.Gate, deps.Publisher = c, publisher
	c.rounds = NewRounds(deps, ledger, saved.Fights)
	// What fell due while the server was down happens now.
	c.act(nil)
	return c
}

// Rounds returns the fights of the game. Cancel and Wipe them through the clock.
func (c *Clock) Rounds() *Rounds { return c.rounds }

// Close stops the timers of the clock and its rounds, when the server shuts down.
func (c *Clock) Close() {
	c.op.Lock()
	defer c.op.Unlock()
	c.closed = true
	if c.timer != nil {
		c.timer.Stop()
	}
	c.rounds.Close()
}

// Game returns the state of the game that every client can see.
func (c *Clock) Game() model.Game {
	game, _ := c.act(nil)
	return game
}

// Record returns the state of the clock to save.
func (c *Clock) Record() (record model.GameRecord) {
	c.act(func(time.Time) error {
		record = c.state.record()
		return nil
	})
	return record
}

// Refusal reports whether nobody may start or join a fight at the instant at, as
// Gate asks. It does not wait for the timer: a time of peace, a cutoff or the end
// that has been reached refuses even before the clock has acted on it.
func (c *Clock) Refusal(at time.Time) (model.ScanOutcome, *model.UnixMs, bool) {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.state.refusal(at)
}

// Start starts a game that has not started. During a time of peace it is paused
// at once.
func (c *Clock) Start() (model.Game, error) {
	return c.act(func(now time.Time) error {
		state := c.state
		if state.status != model.GameNotStarted {
			return errStarted
		}
		if state.settings.over(now) {
			return errEndPassed
		}
		state.run(now)
		c.set(state)
		c.announce()
		return nil
	})
}

// Pause pauses a running game, which cancels its fights.
func (c *Clock) Pause() (model.Game, error) {
	return c.act(func(now time.Time) error {
		if c.state.status != model.GameRunning {
			return errNotRunning
		}
		c.pause(model.PauseManual, now)
		return nil
	})
}

// Resume runs a paused game again, with all flags and cooldowns cleared and the
// points kept. A time of peace that is on is skipped, up to when it was to end.
func (c *Clock) Resume() (model.Game, error) {
	return c.act(func(now time.Time) error {
		if c.state.status != model.GamePaused {
			return errNotPaused
		}
		state := c.state
		if peace, found := state.peace(); found && !peace.start.After(now) {
			state.skippedUntil = peace.end
			c.set(state)
		}
		c.resume(now)
		return nil
	})
}

// ResetMap removes all flags and cooldowns, keeping the points, and cancels
// running fights.
func (c *Clock) ResetMap() model.Game {
	game, _ := c.act(func(now time.Time) error {
		state := c.state
		running := state.status == model.GameRunning
		if running {
			state.nextReset = now.Add(state.settings.resetEvery)
			c.set(state)
		}
		c.clearMap(model.CancelMapReset, model.ResetMap, now, running)
		return nil
	})
	return game
}

// ResetCooldowns removes every cooldown, keeping the flags, the points and the
// fights that are on, so that players can fight the same boss again at once, for
// tests and demos. Each player who had a cooldown gets a new snapshot.
func (c *Clock) ResetCooldowns() model.Game {
	game, _ := c.act(func(now time.Time) error {
		var players []model.PlayerID
		c.rounds.WithLedger(func(ledger *Ledger) { players = ledger.ClearCooldowns(model.ToUnixMs(now)) })
		for _, player := range players {
			c.publisher.RefreshPlayer(player)
		}
		return nil
	})
	return game
}

// Wipe cancels all fights and forgets scores, flags, cooldowns and fights, and
// the game has not started. The players are for whoever keeps them to delete.
func (c *Clock) Wipe() model.Game {
	game, _ := c.act(func(now time.Time) error {
		c.set(clockState{status: model.GameNotStarted, seen: now, settings: c.state.settings})
		c.rounds.Wipe()
		c.announce()
		c.publisher.Reset(model.ResetWipe)
		return nil
	})
	return game
}

// SettingsChanged takes up changed settings: the schedule applies at once, and a
// changed flag reset interval counts from now. Call it after every change.
func (c *Clock) SettingsChanged() model.Game {
	game, _ := c.act(func(now time.Time) error {
		running := c.state.status == model.GameRunning
		if running {
			// What the flags have earned until now is paid at the old rates.
			c.payNow(now)
		}
		state := c.state
		every := state.settings.resetEvery
		state.settings = readClockSettings(c.settings.Config())
		if running && state.settings.resetEvery != every {
			state.nextReset = now.Add(state.settings.resetEvery)
		}
		c.set(state)
		c.advance(now)
		c.announce()
		return nil
	})
	return game
}

// act applies what is due, runs do, if there is one, and applies what that made
// due. It returns the game as it then is.
func (c *Clock) act(do func(now time.Time) error) (model.Game, error) {
	c.op.Lock()
	defer c.op.Unlock()
	now := time.Now()
	c.advance(now)
	var err error
	if do != nil {
		err = do(now)
		c.advance(now)
	}
	c.schedule()
	return c.state.view(), err
}
