package game

import (
	"context"
	"slices"
	"strings"
	"testing"
	"testing/synctest"
	"time"

	"BoothBait/internal/model"
)

func (w *wire) Reset(kind model.ResetKind) { w.add("reset "+string(kind), nil) }
func (w *wire) RefreshTablets()            { w.add("refresh tablets", nil) }

// clockWorld is a world whose rounds a Clock governs.
type clockWorld struct {
	*world
	clock *Clock
}

// newClockWorld returns a world with the clock of a saved game. configure, if
// there is one, changes the settings the clock starts with.
func newClockWorld(t *testing.T, saved model.State, configure func(*model.Config)) clockWorld {
	t.Helper()
	w := newWorld(t)
	if configure != nil {
		configure(&w.settings.config)
	}
	clock := NewClock(w.rounds.deps, w.wire, saved)
	t.Cleanup(clock.Close)
	w.rounds = clock.Rounds()
	return clockWorld{w, clock}
}

// inClock runs a test with a new game and its clock, in a bubble.
func inClock(t *testing.T, configure func(*model.Config), test func(t *testing.T, w clockWorld)) {
	t.Helper()
	synctest.Test(t, func(t *testing.T) { test(t, newClockWorld(t, model.State{}, configure)) })
}

// at is the instant the given time from now, as clients are told it.
func at(d time.Duration) model.UnixMs {
	return model.ToUnixMs(time.Now().Add(d))
}

// peaces schedules times of peace, each given by when it starts and ends, counted
// from now.
func peaces(config *model.Config, startsAndEnds ...time.Duration) {
	config.Schedule.PeaceWindows = nil
	for pair := range slices.Chunk(startsAndEnds, 2) {
		config.Schedule.PeaceWindows = append(config.Schedule.PeaceWindows, model.PeaceWindow{StartAt: at(pair[0]), EndAt: at(pair[1])})
	}
}

func endsIn(config *model.Config, d time.Duration) {
	config.Schedule.GameEndAt = new(at(d))
}

// passUntil lets time go by until an instant.
func (w clockWorld) passUntil(instant time.Time) {
	w.t.Helper()
	if time.Until(instant) < 0 {
		w.t.Fatalf("%v has passed", instant)
	}
	w.pass(time.Until(instant))
}

func (w clockWorld) start() model.Game {
	w.t.Helper()
	game, err := w.clock.Start()
	if err != nil {
		w.t.Fatalf("Start() = %v", err)
	}
	return game
}

func (w clockWorld) mustPause() model.Game {
	w.t.Helper()
	game, err := w.clock.Pause()
	if err != nil {
		w.t.Fatalf("Pause() = %v", err)
	}
	return game
}

func (w clockWorld) mustResume() model.Game {
	w.t.Helper()
	game, err := w.clock.Resume()
	if err != nil {
		w.t.Fatalf("Resume() = %v", err)
	}
	return game
}

// capture has a player fight alone at a POI, and take its flag.
func (w clockWorld) capture(player model.PlayerID, poi model.POIID) {
	w.t.Helper()
	w.fight(poi, player)
	if result := w.kill(player); result.Capture == nil || *result.Capture != model.CaptureTaken {
		w.t.Fatalf("%s did not capture %s: %+v", player, poi, result)
	}
}

func (w clockWorld) holder(poi model.POIID) model.PlayerID {
	w.t.Helper()
	view, ok := w.rounds.POI(poi)
	if !ok {
		w.t.Fatalf("no POI %s", poi)
	}
	if view.Holder == nil {
		return ""
	}
	return view.Holder.PlayerID
}

// wantStatus checks the status of the game.
func (w clockWorld) wantStatus(status model.GameStatus) model.Game {
	w.t.Helper()
	game := w.clock.Game()
	if game.Status != status {
		w.t.Fatalf("game = %+v, want %s", game, status)
	}
	return game
}

// wantRefusal scans a POI and expects an outcome, with when to try again.
func (w clockWorld) wantRefusal(player model.PlayerID, poi model.POIID, outcome model.ScanOutcome, retryAt *model.UnixMs) {
	w.t.Helper()
	result := w.scan(player, poi)
	if result.Outcome != outcome || !same(result.RetryAt, retryAt) {
		w.t.Errorf("scan = %s, retry %s, want %s, retry %s", result.Outcome, show(result.RetryAt), outcome, show(retryAt))
	}
}

func same(a, b *model.UnixMs) bool {
	return (a == nil) == (b == nil) && (a == nil || *a == *b)
}

func show(at *model.UnixMs) string {
	if at == nil {
		return "never"
	}
	return at.Time().Format(time.TimeOnly)
}

// resets returns the resets that were announced.
func resets(messages []sent) []string {
	var found []string
	for _, message := range messages {
		if kind, ok := strings.CutPrefix(message.to, "reset "); ok {
			found = append(found, kind)
		}
	}
	return found
}

func (w clockWorld) answerQuietly(player model.PlayerID) {
	round, question, _ := w.rounds.Player(player)
	if round == nil || question == nil {
		return
	}
	choice := slices.Index(question.Choices, "right "+question.Prompt)
	// The round may be cancelled meanwhile.
	_, _ = w.rounds.Answer(context.Background(), player, round.ID, model.AnswerRequest{Seq: question.Seq, Choice: choice})
}
