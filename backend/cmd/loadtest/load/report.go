package load

import (
	"fmt"
	"io"
	"sort"
	"strings"
	"time"
)

// Write prints the report as Markdown.
func (r *Report) Write(w io.Writer) {
	cfg := r.Config
	fmt.Fprintf(w, "## Run\n\n")
	fmt.Fprintf(w, "- %d players registered of %d, %d spots with tablets, %d displays, %d stuck phones, %d stuck displays\n",
		r.Registered, cfg.Players, cfg.Spots, cfg.Displays, cfg.StuckPhones, cfg.StuckDisplays)
	fmt.Fprintf(w, "- timers: join window %s, question time %s, cooldown %s, boss health %d; players think %s to %s and are right %.0f%% of the time\n",
		cfg.Timers.JoinWindow, cfg.Timers.QuestionTime, cfg.Timers.Cooldown, cfg.Timers.BossHealth,
		cfg.Behavior.ThinkMin, cfg.Behavior.ThinkMax, cfg.Behavior.CorrectRate*100)
	fmt.Fprintf(w, "- %d waves of %d rounds of up to 5 players; whole run %s\n", len(r.WaveTimes), cfg.RoundsPerWave, r.Duration.Round(time.Second))

	fmt.Fprintf(w, "\n## Rounds\n\n")
	fmt.Fprintf(w, "- rounds seen by the phones: %d (with 1, 2, 3, 4, 5 fighters at their fullest: %d, %d, %d, %d, %d)\n",
		r.RoundsSeen, r.RoundsBySize[1], r.RoundsBySize[2], r.RoundsBySize[3], r.RoundsBySize[4], r.RoundsBySize[5])
	fmt.Fprintf(w, "- most rounds active at once (admin stats, once a second): %d\n", r.PeakRounds)
	for i, d := range r.WaveTimes {
		fmt.Fprintf(w, "- wave %d: %d phones scanned together, every fight over after %s\n", i+1, r.WaveScans[i], d.Round(100*time.Millisecond))
	}

	fmt.Fprintf(w, "\n## HTTP latency per endpoint (ms)\n\n")
	table(w, r.Rec.Summaries("http "), "http ")

	fmt.Fprintf(w, "\n## WebSocket delay, server send to client receive (ms)\n\n")
	table(w, r.Rec.Summaries("ws "), "ws ")

	for _, note := range r.Notes {
		fmt.Fprintf(w, "\n- note: %s\n", note)
	}
	counters := r.Rec.Counters()
	fmt.Fprintf(w, "\n## Counts\n\n")
	for _, prefix := range []string{"scan ", "fight ", "answer ", "http fail ", "ws drop ", "ws reconnect ", "ws dial", "ws undecodable"} {
		keys := keysWith(counters, prefix)
		if len(keys) == 0 {
			fmt.Fprintf(w, "- `%s...`: none\n", prefix)
			continue
		}
		for _, k := range keys {
			fmt.Fprintf(w, "- `%s`: %d\n", k, counters[k])
		}
	}
	if n := counters["fight never ended"]; n > 0 {
		fmt.Fprintf(w, "- fights that never ended for a phone: %d\n", n)
	}

	fmt.Fprintf(w, "\n## Server process\n\n")
	if len(r.Samples) > 0 {
		first, last := r.Samples[0], r.Samples[len(r.Samples)-1]
		var peakRSS uint64
		var peakHandles int
		var peakWAL, peakDB int64
		var peakSockets int
		for _, s := range r.Samples {
			peakRSS, peakHandles = max(peakRSS, s.RSS), max(peakHandles, s.Handles)
			peakWAL, peakDB = max(peakWAL, s.WALBytes), max(peakDB, s.DBBytes)
			peakSockets = max(peakSockets, s.Sockets)
		}
		fmt.Fprintf(w, "- memory (working set): %s at the start, %s at the end, %s at most\n", mib(first.RSS), mib(last.RSS), mib(peakRSS))
		fmt.Fprintf(w, "- handles (about one per connection): %d at the start, %d at the end, %d at most\n", first.Handles, last.Handles, peakHandles)
		fmt.Fprintf(w, "- database file: %s at the end (%s at most); write-ahead log %s at most\n", mib(uint64(last.DBBytes)), mib(uint64(peakDB)), mib(uint64(peakWAL)))
		fmt.Fprintf(w, "- WebSockets open from the load tool: %d at most\n", peakSockets)
	} else {
		fmt.Fprintf(w, "- not measured\n")
	}

	fmt.Fprintf(w, "\n## Connections that never read\n\n")
	if cfg.Flood > 0 {
		fmt.Fprintf(w, "- %d saves of the settings in a row took %s, each sending every display a snapshot (their delays are the rows marked [flood] above)\n", cfg.Flood, r.FloodTime.Round(time.Millisecond))
	}
	if len(r.Stuck) == 0 {
		fmt.Fprintf(w, "- none\n")
	}
	for _, s := range r.Stuck {
		state := "still open at the end"
		if s.Dropped {
			state = fmt.Sprintf("closed by the server, code %d", s.Code)
		}
		fmt.Fprintf(w, "- %s: %s; %d messages (%s) were waiting for it; last error: %s\n", s.Role, state, s.Messages, mib(uint64(s.Bytes)), s.LastError)
	}
}

func table(w io.Writer, rows []Summary, prefix string) {
	if len(rows) == 0 {
		fmt.Fprintf(w, "none\n")
		return
	}
	fmt.Fprintf(w, "| name | n | p50 | p90 | p95 | p99 | max |\n|---|---:|---:|---:|---:|---:|---:|\n")
	for _, row := range rows {
		fmt.Fprintf(w, "| %s | %d | %s | %s | %s | %s | %s |\n",
			strings.TrimPrefix(row.Name, prefix), row.Count, ms(row.P50), ms(row.P90), ms(row.P95), ms(row.P99), ms(row.Max))
	}
}

func keysWith(counters map[string]int, prefix string) []string {
	var keys []string
	for k := range counters {
		if strings.HasPrefix(k, prefix) {
			keys = append(keys, k)
		}
	}
	sort.Strings(keys)
	return keys
}

func mib(b uint64) string { return fmt.Sprintf("%.1f MiB", float64(b)/(1<<20)) }
