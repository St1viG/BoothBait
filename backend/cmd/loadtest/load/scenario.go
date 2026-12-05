package load

import (
	"context"
	"fmt"
	"math/rand/v2"
	"os"
	"sync"
	"time"

	"BoothBait/internal/model"
)

// Config is what a load run does.
type Config struct {
	// URL and Password are the server and its admin password.
	URL, Password string
	// Players is how many phones register, each holding a WebSocket.
	Players int
	// Spots is how many POIs, each with a tablet, the phones fight at.
	Spots int
	// Displays is how many venue displays are connected.
	Displays int
	// StuckPhones and StuckDisplays are connections that never read, to test slow
	// consumers.
	StuckPhones, StuckDisplays int
	// Waves is how many waves of full rounds to run, and RoundsPerWave how many
	// full rounds (of 5 players, at different POIs) each wave starts at once.
	Waves, RoundsPerWave int
	// Duration ends the run early, if the waves take longer.
	Duration time.Duration
	Timers   Timers
	Behavior Behavior
	// Background is how often a phone polls or scans a refused spot, on average.
	Background time.Duration
	// Flood is how many times the admin saves the settings in a row at the end,
	// each of which sends every display a new snapshot, to fill the queue of a
	// display that does not read.
	Flood int
	// ProbeBurst is how many correct logins and tablet pairings are sent at once
	// from the one address, to see whether the limits on failed attempts refuse
	// them. 0 skips it.
	ProbeBurst int
	// RegisterParallel is how many registrations run at once.
	RegisterParallel int

	// PID and DBPath, if known, are measured while the test runs.
	PID    int
	DBPath string
	// Logf reports progress. It may be nil.
	Logf func(format string, args ...any)
}

// DefaultConfig is the run the docs describe.
func DefaultConfig() Config {
	return Config{
		Players: 150, Spots: 10, Displays: 1, StuckPhones: 3, StuckDisplays: 2,
		Waves: 6, RoundsPerWave: 5, Duration: 5 * time.Minute,
		Timers: DefaultTimers, Behavior: DefaultBehavior,
		Background: 3 * time.Second, RegisterParallel: 50, Flood: 300, ProbeBurst: 20,
	}
}

// Sample is the state of the server at one moment.
type Sample struct {
	At           time.Duration
	RSS          uint64
	Handles      int
	DBBytes      int64
	WALBytes     int64
	Sockets      int
	ActiveRounds int
}

// Report is what a run found.
type Report struct {
	Config   Config
	Started  time.Time
	Duration time.Duration
	Rec      *Recorder
	Samples  []Sample
	// RoundsSeen counts the rounds the phones saw, by their number of fighters at
	// the fullest.
	RoundsSeen   int
	RoundsBySize [6]int
	PeakRounds   int
	// Waves is how long each wave took, and how many phones scanned in it.
	WaveTimes []time.Duration
	WaveScans []int
	// Stuck says what the server did to each connection that never read.
	Stuck []StuckResult
	// Players that registered.
	Registered int
	// Logins and Pairings are the bursts of correct requests from one address.
	Logins, Pairings ProbeResult
	// FloodTime is how long the burst of settings took.
	FloodTime time.Duration
	// Setup problems and other notes.
	Notes []string
}

// StuckResult is what happened to a connection that never read.
type StuckResult struct {
	Role model.Role
	// Dropped is true if the server closed the connection.
	Dropped bool
	Code    int
	// Messages and Bytes are what the connection still had waiting when the test
	// ended, which it read then.
	Messages, Bytes int
	LastError       string
}

func (c Config) logf(format string, args ...any) {
	if c.Logf != nil {
		c.Logf(format, args...)
	}
}

// Run runs the whole scenario against a server and returns what it found. The
// server must be new: its game not started and without players.
func Run(ctx context.Context, cfg Config) (*Report, error) {
	rec := NewRecorder()
	started := time.Now()
	report := &Report{Config: cfg, Started: started, Rec: rec}

	ctx, stop := context.WithCancel(ctx)
	defer stop()
	client := NewClient(cfg.URL, rec)
	defer client.HTTP.CloseIdleConnections()
	sockets := NewSockets(ctx, cfg.URL, rec)

	admin, err := client.Login(ctx, cfg.Password)
	if err != nil {
		return nil, err
	}
	if _, err := admin.SetTimers(ctx, cfg.Timers); err != nil {
		return nil, fmt.Errorf("setting the timers: %w", err)
	}
	if err := admin.Start(ctx); err != nil {
		return nil, fmt.Errorf("starting the game: %w", err)
	}
	pools, err := admin.Pools(ctx)
	if err != nil {
		return nil, fmt.Errorf("reading the pools: %w", err)
	}
	var bosses []model.BossID
	for _, pool := range pools {
		bosses = append(bosses, pool.BossID)
	}
	if len(bosses) == 0 {
		return nil, fmt.Errorf("the server has no question pools")
	}

	if cfg.ProbeBurst > 0 {
		if report.Logins, report.Pairings, err = admin.ProbeLimits(ctx, cfg.ProbeBurst); err != nil {
			return nil, fmt.Errorf("probing the limits: %w", err)
		}
		cfg.logf("burst of %d correct logins: %+v; of %d correct pairings: %+v", cfg.ProbeBurst, report.Logins, cfg.ProbeBurst, report.Pairings)
	}

	// The venue: POIs with paired tablets, and the display.
	var spots []*Spot
	for i := range cfg.Spots {
		spot, err := admin.AddSpot(ctx, fmt.Sprintf("load-%02d", i+1), bosses[i%len(bosses)],
			0.1+0.8*float64(i%5)/4, 0.2+0.6*float64(i/5)/2, sockets)
		if err != nil {
			return nil, err
		}
		spots = append(spots, spot)
	}
	var displays []*Socket
	for range cfg.Displays {
		displays = append(displays, sockets.Display(false))
	}
	for range cfg.StuckDisplays {
		displays = append(displays, sockets.Display(true))
	}
	cfg.logf("%d spots with tablets and %d displays connected", len(spots), len(displays))
	for _, spot := range spots {
		if err := waitFor(ctx, 10*time.Second, func() bool { return spot.Tablet.Code() != "" }); err != nil {
			return nil, fmt.Errorf("the tablet of %s shows no code: %w", spot.ID, err)
		}
	}
	list, err := admin.POIs(ctx)
	if err != nil {
		return nil, err
	}
	var boothCode string
	for _, poi := range list {
		if poi.BoothURL != nil {
			boothCode = codeOf(*poi.BoothURL)
		}
	}
	if boothCode == "" {
		return nil, fmt.Errorf("no booth code")
	}

	world := &World{
		Client: client, Sockets: sockets, Rec: rec, Oracle: NewOracle(pools),
		Behavior: cfg.Behavior, Cooldown: cfg.Timers.Cooldown,
	}

	// Measure the server while the rest runs.
	sampler := &sampler{cfg: cfg, admin: admin, sockets: sockets, start: started}
	var background sync.WaitGroup
	sampleCtx, stopSampling := context.WithCancel(ctx)
	defer stopSampling()
	background.Add(1)
	go func() { defer background.Done(); sampler.run(sampleCtx) }()

	// The registration rush at the booth.
	phones := make([]*Phone, cfg.Players)
	for i := range phones {
		phones[i] = NewPhone(world, fmt.Sprintf("load-%04d", i+1))
		phones[i].Stuck = i < cfg.StuckPhones
	}
	rushStart := time.Now()
	registerAll(ctx, phones, boothCode, max(cfg.RegisterParallel, 1))
	for _, p := range phones {
		if p.Token != "" {
			report.Registered++
		}
	}
	cfg.logf("%d of %d players registered in %s", report.Registered, cfg.Players, time.Since(rushStart).Round(time.Millisecond))
	if report.Registered == 0 {
		return nil, fmt.Errorf("no player could register")
	}

	// Phones that poll and scan refused spots all along, and the waves of fights.
	var loops sync.WaitGroup
	for _, p := range phones {
		if p.Token == "" || p.Stuck {
			continue
		}
		loops.Add(1)
		go func() { defer loops.Done(); backgroundLoop(ctx, p, spots, cfg.Background) }()
	}
	waveCtx, cancelWaves := context.WithTimeout(ctx, cfg.Duration)
	for wave := range cfg.Waves {
		if waveCtx.Err() != nil {
			break
		}
		elapsed, scans := runWave(waveCtx, world, phones, spots, wave, cfg)
		report.WaveTimes = append(report.WaveTimes, elapsed)
		report.WaveScans = append(report.WaveScans, scans)
		total, bySize := world.RoundsSeen()
		cfg.logf("wave %d: %d phones scanned, done in %s; %d rounds seen so far, %d with 5 fighters",
			wave+1, scans, elapsed.Round(time.Millisecond), total, bySize[5])
	}
	cancelWaves()
	// Let the last fights end before measuring and tearing down.
	_ = waitFor(ctx, 60*time.Second, func() bool {
		stats, err := admin.Stats(ctx)
		return err == nil && stats.ActiveRounds == 0
	})

	// A burst of display snapshots, which a display that never reads cannot take.
	sockets.Phase(" [flood]")
	floodStart := time.Now()
	for range cfg.Flood {
		if _, err := admin.SetTimers(ctx, cfg.Timers); err != nil {
			report.Notes = append(report.Notes, "flood: "+err.Error())
			break
		}
	}
	report.FloodTime = time.Since(floodStart)
	_ = sleep(ctx, 500*time.Millisecond)
	sockets.Phase("")

	// What did the server do to the connections that never read?
	report.Stuck = sockets.drainStuck()

	stopSampling()
	background.Wait()
	stop()
	loops.Wait()
	sockets.Wait()

	report.Duration = time.Since(started)
	report.Samples = sampler.samples
	report.PeakRounds = sampler.peakRounds
	report.RoundsSeen, report.RoundsBySize = world.RoundsSeen()
	return report, nil
}

// codeOf is the code of a scan link.
func codeOf(link string) string {
	for i := len(link) - 1; i >= 0; i-- {
		if link[i] == '=' {
			return link[i+1:]
		}
	}
	return ""
}

func waitFor(ctx context.Context, limit time.Duration, check func() bool) error {
	deadline := time.Now().Add(limit)
	for !check() {
		if time.Now().After(deadline) {
			return fmt.Errorf("timed out after %s", limit)
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(50 * time.Millisecond):
		}
	}
	return nil
}

// registerAll registers the phones, parallel at a time.
func registerAll(ctx context.Context, phones []*Phone, boothCode string, parallel int) {
	var wg sync.WaitGroup
	slots := make(chan struct{}, parallel)
	for _, p := range phones {
		slots <- struct{}{}
		wg.Add(1)
		go func() {
			defer wg.Done()
			defer func() { <-slots }()
			_ = p.Register(ctx, boothCode)
		}()
	}
	wg.Wait()
}

// backgroundLoop is a phone that is not in a fight: it opens its profile, looks at
// the leaderboard and scans spots that refuse it, because a round is running
// there, with the token or without it.
func backgroundLoop(ctx context.Context, p *Phone, spots []*Spot, every time.Duration) {
	// Start at a random time, so that the phones do not poll in step.
	if sleep(ctx, time.Duration(rand.Float64()*float64(every))) != nil {
		return
	}
	for {
		switch pick := rand.Float64(); {
		case pick < 0.30:
			_ = p.Me(ctx)
		case pick < 0.55:
			_ = p.Leaderboard(ctx)
		case pick < 0.90:
			spot := spots[rand.IntN(len(spots))]
			// A spot with a running round or one the phone holds refuses it.
			for _, candidate := range spots {
				if candidate.Tablet.RoundStatus() == model.RoundRunning || p.Holds(candidate.ID) {
					spot = candidate
					break
				}
			}
			if code := spot.Tablet.Code(); code != "" {
				_, _ = p.Scan(ctx, code)
			}
		default:
			if code := spots[rand.IntN(len(spots))].Tablet.Code(); code != "" {
				_ = p.ScanAnonymous(ctx, code)
			}
		}
		if sleep(ctx, time.Duration((0.5+rand.Float64())*float64(every))) != nil {
			return
		}
	}
}

func sleep(ctx context.Context, d time.Duration) error {
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-time.After(d):
		return nil
	}
}

// runWave starts RoundsPerWave rounds of 5 phones each at different spots at the
// same moment, and waits until every phone has its result. It returns how long
// that took and how many phones scanned.
func runWave(ctx context.Context, w *World, phones []*Phone, spots []*Spot, wave int, cfg Config) (time.Duration, int) {
	type assignment struct {
		phone *Phone
		spot  *Spot
	}
	var group []assignment
	taken := map[*Phone]bool{}
	for i := range min(cfg.RoundsPerWave, len(spots)) {
		spot := spots[(wave*cfg.RoundsPerWave+i)%len(spots)]
		// Wait until the spot is free: a round of the last wave may still be over.
		_ = waitFor(ctx, 30*time.Second, func() bool { return spot.Tablet.RoundStatus() == "" })
		count := 0
		for _, p := range phones {
			if count == 5 {
				break
			}
			if taken[p] || p.Stuck || !p.Ready() || p.Holds(spot.ID) {
				continue
			}
			taken[p] = true
			group = append(group, assignment{p, spot})
			count++
		}
	}
	// Everyone scans at the same moment.
	start := make(chan struct{})
	var wg sync.WaitGroup
	joined := make(chan *Phone, len(group))
	begin := time.Now()
	for _, a := range group {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			scan, err := a.phone.Scan(ctx, a.spot.Tablet.Code())
			if err == nil && (scan.Outcome == model.ScanJoined || scan.Outcome == model.ScanAlreadyFighting) {
				joined <- a.phone
			}
		}()
	}
	close(start)
	wg.Wait()
	close(joined)
	// A fight is over for a phone when its result arrives.
	limit, cancel := context.WithTimeout(ctx, cfg.Timers.JoinWindow+90*time.Second)
	defer cancel()
	var waiting sync.WaitGroup
	for p := range joined {
		waiting.Add(1)
		go func() {
			defer waiting.Done()
			if _, ok := p.WaitFight(limit); !ok {
				w.Rec.Count("fight never ended")
			}
		}()
	}
	waiting.Wait()
	return time.Since(begin), len(group)
}

// sampler measures the server's process, database and live counts every second.
type sampler struct {
	cfg        Config
	admin      *Admin
	sockets    *Sockets
	start      time.Time
	samples    []Sample
	peakRounds int
}

func (s *sampler) run(ctx context.Context) {
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	for {
		sample := Sample{At: time.Since(s.start), Sockets: s.sockets.Connected()}
		if s.cfg.PID != 0 {
			if stats, err := ReadProc(s.cfg.PID); err == nil {
				sample.RSS, sample.Handles = stats.RSS, stats.Handles
			}
		}
		if s.cfg.DBPath != "" {
			if info, err := os.Stat(s.cfg.DBPath); err == nil {
				sample.DBBytes = info.Size()
			}
			if info, err := os.Stat(s.cfg.DBPath + "-wal"); err == nil {
				sample.WALBytes = info.Size()
			}
		}
		if stats, err := s.admin.Stats(ctx); err == nil {
			sample.ActiveRounds = stats.ActiveRounds
			s.peakRounds = max(s.peakRounds, stats.ActiveRounds)
		}
		s.samples = append(s.samples, sample)
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
