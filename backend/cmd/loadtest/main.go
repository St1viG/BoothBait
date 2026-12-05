// Command loadtest puts a BoothBait server under the load of a venue: many phones,
// full rounds at several POIs at once, tablets and displays. It prints a report
// in Markdown.
//
// Against a server that is already running (its game must be new):
//
//	go run ./cmd/loadtest -url http://localhost:8080 -password dev
//
// Or let it build and start its own server, which it also measures (memory,
// handles, database size) and stops at the end:
//
//	go run ./cmd/loadtest -start -players 150
package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"os"
	"os/signal"
	"path/filepath"

	"BoothBait/cmd/loadtest/load"
)

func main() {
	cfg := load.DefaultConfig()
	var (
		start        = flag.Bool("start", false, "build and start a server of its own, on a free port, with a new database")
		binary       = flag.String("server-bin", "", "with -start: an already built server, instead of building one")
		backend      = flag.String("backend-dir", ".", "with -start: the backend folder, for the build and the question pools")
		out          = flag.String("out", "", "also write the report to this file")
		join         = flag.Duration("join-window", cfg.Timers.JoinWindow, "join window of a round")
		question     = flag.Duration("question-time", cfg.Timers.QuestionTime, "time to answer a question")
		cooldown     = flag.Duration("cooldown", cfg.Timers.Cooldown, "cooldown after a fight")
		thinkMin     = flag.Duration("think-min", cfg.Behavior.ThinkMin, "shortest time a player takes to answer")
		thinkMax     = flag.Duration("think-max", cfg.Behavior.ThinkMax, "longest time a player takes to answer")
		correct      = flag.Float64("correct", cfg.Behavior.CorrectRate, "share of answers that are right")
		bossHealth   = flag.Int("boss-health", cfg.Timers.BossHealth, "boss health")
		backgroundOn = flag.Duration("poll", cfg.Background, "how often a phone polls or scans a refused spot, on average")
	)
	flag.StringVar(&cfg.URL, "url", "http://localhost:8080", "the server")
	flag.StringVar(&cfg.Password, "password", "dev", "admin password")
	flag.IntVar(&cfg.Players, "players", cfg.Players, "phones, each with a WebSocket")
	flag.IntVar(&cfg.Spots, "spots", cfg.Spots, "POIs, each with a tablet")
	flag.IntVar(&cfg.Displays, "displays", cfg.Displays, "venue displays")
	flag.IntVar(&cfg.StuckPhones, "stuck-phones", cfg.StuckPhones, "phones whose WebSocket never reads")
	flag.IntVar(&cfg.StuckDisplays, "stuck-displays", cfg.StuckDisplays, "displays whose WebSocket never reads")
	flag.IntVar(&cfg.Waves, "waves", cfg.Waves, "waves of full rounds")
	flag.IntVar(&cfg.RoundsPerWave, "rounds", cfg.RoundsPerWave, "full rounds started at once in a wave")
	flag.DurationVar(&cfg.Duration, "duration", cfg.Duration, "longest time for the waves")
	flag.IntVar(&cfg.Flood, "flood", cfg.Flood, "settings saves in a row at the end, to flood the displays with snapshots")
	flag.IntVar(&cfg.ProbeBurst, "probe-burst", cfg.ProbeBurst, "correct logins and tablet pairings sent at once, to check the rate limits (0 to skip)")
	flag.IntVar(&cfg.RegisterParallel, "register-parallel", cfg.RegisterParallel, "registrations at once")
	flag.Parse()
	cfg.Timers = load.Timers{JoinWindow: *join, QuestionTime: *question, Cooldown: *cooldown, BossHealth: *bossHealth}
	cfg.Behavior = load.Behavior{ThinkMin: *thinkMin, ThinkMax: *thinkMax, CorrectRate: *correct}
	cfg.Background = *backgroundOn
	cfg.Logf = log.Printf

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()

	if *start {
		server, cleanup, err := startServer(ctx, *backend, *binary, cfg.Password)
		if err != nil {
			log.Fatal(err)
		}
		defer cleanup()
		cfg.URL, cfg.PID, cfg.DBPath = server.URL, server.PID, server.DBPath
		log.Printf("started a server at %s (pid %d)", server.URL, server.PID)
		defer func() {
			if logs := server.Logs(); logs != "" {
				fmt.Fprintf(os.Stderr, "--- server output ---\n%s\n", logs)
			}
		}()
	}

	report, err := load.Run(ctx, cfg)
	if err != nil {
		stop()
		log.Printf("the run failed: %v", err)
		os.Exit(1)
	}
	report.Write(os.Stdout)
	if *out != "" {
		file, err := os.Create(*out)
		if err != nil {
			log.Fatal(err)
		}
		report.Write(file)
		_ = file.Close()
	}
}

// startServer builds (unless given) and starts a server in a temporary folder,
// and returns how to stop it and remove the folder.
func startServer(ctx context.Context, backendDir, binary, password string) (*load.Server, func(), error) {
	dir, err := os.MkdirTemp("", "boothbait-load-*")
	if err != nil {
		return nil, nil, err
	}
	cleanup := func() { _ = os.RemoveAll(dir) }
	if binary == "" {
		if binary, err = load.BuildServer(ctx, backendDir, dir); err != nil {
			cleanup()
			return nil, nil, err
		}
	}
	server, err := load.StartServer(ctx, load.ServerOptions{
		Binary:       binary,
		QuestionsDir: filepath.Join(backendDir, "data", "questions"),
		DataDir:      filepath.Join(dir, "data"),
		Password:     password,
	})
	if err != nil {
		cleanup()
		return nil, nil, err
	}
	return server, func() { server.Stop(); cleanup() }, nil
}
