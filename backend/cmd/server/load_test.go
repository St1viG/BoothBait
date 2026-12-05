package main

import (
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"

	"BoothBait/cmd/loadtest/load"
)

// A small crowd runs against the wired server: registered phones, tablets, a
// display and full rounds at several POIs at once, with phones and a display that
// never read. Everything must work and nothing may be left behind, which the
// goroutine count shows (without the race detector, which needs CGO, this is the
// check for leaks of connections and timers).
func TestSmallCrowdThroughTheWiredServer(t *testing.T) {
	if testing.Short() {
		t.Skip("takes about ten seconds")
	}
	in := openInstance(t, filepath.Join(t.TempDir(), "data", "boothbait.db"))
	baseline := runtime.NumGoroutine()

	cfg := load.DefaultConfig()
	cfg.URL, cfg.Password = in.server.URL, "dev"
	cfg.Players, cfg.Spots, cfg.Displays = 24, 4, 1
	cfg.StuckPhones, cfg.StuckDisplays = 1, 1
	cfg.Waves, cfg.RoundsPerWave, cfg.Duration = 2, 3, time.Minute
	cfg.Timers = load.Timers{JoinWindow: time.Second, QuestionTime: 3 * time.Second, Cooldown: 200 * time.Millisecond, BossHealth: 100}
	cfg.Behavior = load.Behavior{ThinkMin: 80 * time.Millisecond, ThinkMax: 250 * time.Millisecond, CorrectRate: 0.75}
	cfg.Background = 200 * time.Millisecond
	cfg.Flood = 1500
	report, err := load.Run(t.Context(), cfg)
	if err != nil {
		t.Fatal(err)
	}
	var text strings.Builder
	report.Write(&text)
	t.Log("\n" + text.String())

	if report.Registered != cfg.Players {
		t.Errorf("%d of %d players registered", report.Registered, cfg.Players)
	}
	if report.RoundsBySize[5] == 0 {
		t.Errorf("no round had 5 fighters: %v", report.RoundsBySize)
	}
	if report.PeakRounds < 2 {
		t.Errorf("at most %d rounds ran at once", report.PeakRounds)
	}
	if n := report.Rec.Counter("fight never ended"); n > 0 {
		t.Errorf("%d fights never ended for a phone", n)
	}
	for name, n := range report.Rec.Counters() {
		switch {
		case strings.HasPrefix(name, "http fail"):
			// A beaten player answers a question of a round that is over.
			if !strings.HasSuffix(name, " 409 not_in_round") && !strings.HasSuffix(name, " 409 question_closed") {
				t.Errorf("%d x %s", n, name)
			}
		case name == "ws drop display 1013":
			// A display that falls 256 messages behind during the burst of
			// snapshots is sent away to reconnect, which the test allows.
		case strings.HasPrefix(name, "ws drop"), strings.HasPrefix(name, "ws dial"), strings.HasPrefix(name, "ws undecodable"):
			t.Errorf("%d x %s", n, name)
		}
	}
	// The phones that read are not slowed down by the connections that do not. Whether
	// the server drops those depends on the buffers of the system, so it is only
	// logged here; the load tool reports it.
	for _, stuck := range report.Stuck {
		t.Logf("a %s that never reads: dropped %v with code %d", stuck.Role, stuck.Dropped, stuck.Code)
	}
	for _, row := range report.Rec.Summaries("ws player round.updated") {
		if row.P99 > time.Second {
			t.Errorf("%s: p99 %s", row.Name, row.P99)
		}
	}

	// The server's goroutines come back to where they were once the connections end.
	eventually(t, "the goroutines of the connections to end", func() bool {
		return runtime.NumGoroutine() <= baseline+3
	})
}
