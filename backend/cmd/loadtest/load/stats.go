// Package load drives a BoothBait server like a crowd: phones that register,
// scan, fight and poll, tablets, displays and an admin. Its steps are used by the
// loadtest command and by tests of the server.
package load

import (
	"fmt"
	"slices"
	"sort"
	"sync"
	"time"
)

// Recorder collects durations and counters from many goroutines.
type Recorder struct {
	mu       sync.Mutex
	samples  map[string][]time.Duration
	counters map[string]int
}

// NewRecorder returns an empty recorder.
func NewRecorder() *Recorder {
	return &Recorder{samples: map[string][]time.Duration{}, counters: map[string]int{}}
}

// Observe records one duration under a name.
func (r *Recorder) Observe(name string, d time.Duration) {
	r.mu.Lock()
	r.samples[name] = append(r.samples[name], d)
	r.mu.Unlock()
}

// Count adds one to a counter.
func (r *Recorder) Count(name string) { r.Add(name, 1) }

// Add adds n to a counter.
func (r *Recorder) Add(name string, n int) {
	r.mu.Lock()
	r.counters[name] += n
	r.mu.Unlock()
}

// Counter returns a counter.
func (r *Recorder) Counter(name string) int {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.counters[name]
}

// Counters returns a copy of every counter.
func (r *Recorder) Counters() map[string]int {
	r.mu.Lock()
	defer r.mu.Unlock()
	out := make(map[string]int, len(r.counters))
	for k, v := range r.counters {
		out[k] = v
	}
	return out
}

// Summary describes the durations recorded under one name.
type Summary struct {
	Name                    string
	Count                   int
	Min, P50, P90, P95, P99 time.Duration
	Max, Mean               time.Duration
}

// Summaries describes every name whose name starts with prefix, sorted by name.
func (r *Recorder) Summaries(prefix string) []Summary {
	r.mu.Lock()
	defer r.mu.Unlock()
	var out []Summary
	for name, samples := range r.samples {
		if len(name) >= len(prefix) && name[:len(prefix)] == prefix {
			out = append(out, summarize(name, samples))
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}

func summarize(name string, samples []time.Duration) Summary {
	sorted := slices.Clone(samples)
	slices.Sort(sorted)
	s := Summary{Name: name, Count: len(sorted)}
	if len(sorted) == 0 {
		return s
	}
	var total time.Duration
	for _, d := range sorted {
		total += d
	}
	s.Min, s.Max, s.Mean = sorted[0], sorted[len(sorted)-1], total/time.Duration(len(sorted))
	s.P50, s.P90 = percentile(sorted, 50), percentile(sorted, 90)
	s.P95, s.P99 = percentile(sorted, 95), percentile(sorted, 99)
	return s
}

// percentile is the nearest-rank percentile of sorted durations.
func percentile(sorted []time.Duration, p int) time.Duration {
	if len(sorted) == 0 {
		return 0
	}
	rank := (p*len(sorted) + 99) / 100
	return sorted[max(rank, 1)-1]
}

// String formats a duration for tables, in milliseconds.
func ms(d time.Duration) string {
	return fmt.Sprintf("%.1f", float64(d)/float64(time.Millisecond))
}
