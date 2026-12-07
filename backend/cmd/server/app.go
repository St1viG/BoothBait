package main

import (
	"cmp"
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"reflect"
	"sync"
	"time"

	"BoothBait/internal/api"
	"BoothBait/internal/game"
	"BoothBait/internal/model"
	"BoothBait/internal/player"
	"BoothBait/internal/qr"
	"BoothBait/internal/quiz"
	"BoothBait/internal/store"
	"BoothBait/internal/venue"
)

// Timings of the server, shortened by tests through options.
const (
	// defaultSaveDelay is how much of the game a crash can lose.
	defaultSaveDelay = time.Second
	// defaultObserveEvery is how often the leaderboard is told the scores, which is
	// how it counts the time each player holds a place.
	defaultObserveEvery = 5 * time.Second
)

type options struct {
	saveDelay    time.Duration
	observeEvery time.Duration
	logger       *slog.Logger
	// google, if set, checks Google sign-ins in place of Google's keys, for tests.
	google player.GoogleVerifier
}

func (o options) withDefaults() options {
	if o.saveDelay <= 0 {
		o.saveDelay = defaultSaveDelay
	}
	if o.observeEvery <= 0 {
		o.observeEvery = defaultObserveEvery
	}
	if o.logger == nil {
		o.logger = slog.Default()
	}
	return o
}

// app is the game with every part plugged into the API.
type app struct {
	hub     *api.Hub
	handler http.Handler
	clock   *game.Clock
	rounds  *game.Rounds
	board   *game.Leaderboard
	saver   *store.Saver

	stop   context.CancelFunc
	tasks  sync.WaitGroup
	cancel []func()
}

// newApp builds the game from what the store holds, or a new game if it is empty,
// and starts the goroutines that keep it going. Close stops them.
//
// The parts are built in the order they read each other: the settings, the venue
// and the question library first; then the codes, the players and the feed; then
// the clock with its rounds, which are the fights; and last the parts that read
// the rounds, which the venue is told about at the end.
func newApp(ctx context.Context, config api.Config, st *store.Store, opts options) (*app, error) {
	opts = opts.withDefaults()
	saved, err := st.Load(ctx)
	if err != nil {
		return nil, fmt.Errorf("loading the saved game: %w", err)
	}

	// An empty database is a new game, and a saved one must be valid: starting the
	// game with other settings than the admin chose would be a worse surprise.
	var savedConfig *model.Config
	if !reflect.DeepEqual(saved.Config, model.Config{}) {
		savedConfig = &saved.Config
	} else if config.Online() {
		// A new online demo starts from its own settings, which the admin can
		// still change.
		savedConfig = new(model.OnlineConfig())
	}
	settings, err := venue.NewSettings(savedConfig)
	if err != nil {
		return nil, fmt.Errorf("the saved settings: %w", err)
	}
	library, err := loadLibrary(config.QuestionsDir, saved.Pools, opts.logger)
	if err != nil {
		return nil, err
	}
	places, err := venue.NewWithStones(saved.POIs, library)
	if err != nil {
		return nil, fmt.Errorf("the saved POIs: %w", err)
	}
	codes := qr.NewCodes(qr.Key(config.QRSecret), config.PublicURL, places, settings)
	if config.StaticQR {
		codes.FixSpotCodes()
		opts.logger.Warn("STATIC_QR is on: spot codes never change, so a photo of one starts a fight from anywhere")
	}
	registry := player.NewRegistry(saved.Players)

	hub := api.NewHub()
	changes := &changeSink{}
	kick := make(chan struct{}, 1)
	feed := game.NewFeed(game.FeedDeps{Venue: places, Names: registry, Status: saved.Game.Status}, saved.Feed)
	publisher := feed.Wrap(&savingPublisher{ClockPublisher: hub, changed: changes.Changed, kick: kick})
	clock := game.NewClock(game.RoundDeps{
		Codes: codes, Venue: places, Names: registry, Settings: settings,
		Questions: library, Publisher: publisher,
	}, publisher, saved)
	rounds := clock.Rounds()

	tablets := qr.NewTablets(saved.POIs, places, rounds)
	service := player.NewService(registry, player.Parts{
		Codes: codes, Venue: places, Fights: rounds, Game: standings{rounds: rounds},
		Online: config.Online(),
		Google: cmp.Or(opts.google, googleVerifier(config, opts.logger)),
	})
	board := game.NewLeaderboard(game.LeaderboardDeps{Roster: registry, Game: clock, Fights: rounds}, saved.PlaceTimes)
	places.Attach(venue.Links{Busy: venue.BusyFromRounds(rounds), Tablets: tablets, Booth: codes})

	a := &app{hub: hub, clock: clock, rounds: rounds, board: board}
	snapshot := func() model.State {
		return buildState(clock, rounds, registry, places, settings, board, feed, tablets, library)
	}
	a.saver = store.NewSaver(st, snapshot, opts.saveDelay, opts.logger)
	changes.set(a.saver)

	// What changes in the settings and the venue is saved, and shown at once.
	settings.SetChanged(func(model.Config) { changes.Changed() })
	places.SetChanged(func([]model.POIRecord) { changes.Changed() })
	feed.SetChanged(changes.Changed)
	refresh := func() {
		hub.RefreshTablets()
		hub.RefreshDisplays()
	}
	a.cancel = append(a.cancel,
		settings.Subscribe(func(model.Config) { refresh() }),
		places.Subscribe(func() {
			refresh()
			hub.RefreshPlayers()
		}),
	)

	background, stop := context.WithCancel(ctx)
	a.stop = stop
	a.run(func() { codes.Rotate(background, hub.RefreshTablets) })
	a.run(func() { a.watchBoard(background, opts.observeEvery, kick, changes.Changed) })

	// The online demo is always on: nobody is there to press start.
	if config.Online() && clock.Game().Status == model.GameNotStarted {
		if _, err := clock.Start(); err != nil {
			opts.logger.Warn("the online game could not start", "err", err)
		} else {
			opts.logger.Info("GAME_MODE is online: the game started by itself")
			changes.Changed()
		}
	}

	players := &savedPlayers{
		Service: service, feed: feed, saver: a.saver, log: opts.logger,
	}
	a.handler = api.New(config, api.Deps{
		Hub:         hub,
		Players:     players,
		Rounds:      rounds,
		Tablets:     &savedTablets{Tablets: tablets, saver: a.saver, log: opts.logger},
		PlayerViews: &playerViews{service: service, clock: clock, rounds: rounds, venue: places},
		TabletViews: qr.NewViews(codes, rounds, clock),
		Admin: api.AdminDeps{
			Settings: settings,
			Venue:    places,
			Clock:    clock,
			Tablets:  tablets,
			Pools:    library,
			Board:    board,
			Players:  registry,
			Changed:  changes.Changed,
		},
		Display: api.DisplayDeps{Game: clock, Rounds: rounds, Venue: places, Board: board, Feed: feed},
	}).Handler()
	return a, nil
}

// Handler serves the API.
func (a *app) Handler() http.Handler { return a.handler }

// run starts a goroutine that Close waits for.
func (a *app) run(do func()) {
	a.tasks.Add(1)
	go func() {
		defer a.tasks.Done()
		do()
	}()
}

// Close stops the goroutines and the clock, then saves the game one last time.
// The HTTP server and the hub are stopped before it, and the store is closed
// after it.
func (a *app) Close(ctx context.Context) error {
	a.stop()
	a.tasks.Wait()
	for _, cancel := range a.cancel {
		cancel()
	}
	a.clock.Close()
	return a.saver.Close(ctx)
}

// watchBoard tells the leaderboard the scores every so often, and when the
// publisher says something changed (kick). It may not be done from the
// publisher, which must not call back into the clock.
func (a *app) watchBoard(ctx context.Context, every time.Duration, kick <-chan struct{}, changed func()) {
	ticker := time.NewTicker(every)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-kick:
		case <-ticker.C:
			// Time held at a place is saved too, but only moves while the game runs.
			if a.clock.Game().Status == model.GameRunning {
				changed()
			}
		}
		a.observe()
	}
}

// observe gives the leaderboard the scores of this moment.
func (a *app) observe() {
	var scores map[model.PlayerID]int
	a.rounds.WithLedger(func(ledger *game.Ledger) { scores = ledger.Scores() })
	a.board.Observe(model.ToUnixMs(time.Now()), scores)
}

// loadLibrary builds the question library. The pools in the files are the start; a
// pool of the saved game replaces the one of its boss, since the admin may have
// changed it and a restart must not undo that. A missing folder is fine once the
// saved game has pools.
func loadLibrary(dir string, saved []model.QuestionPool, log *slog.Logger) (*quiz.Library, error) {
	var pools []model.QuestionPool
	files, err := quiz.LoadPools(os.DirFS(dir))
	switch {
	case err == nil:
		pools = files
	case len(saved) == 0:
		return nil, fmt.Errorf("loading the question pools from %q: %w", dir, err)
	default:
		log.Warn("question files not loaded; using the saved pools", "dir", dir, "error", err)
	}
	for _, pool := range saved {
		replaced := false
		for i := range pools {
			if pools[i].BossID == pool.BossID {
				pools[i], replaced = pool, true
			}
		}
		if !replaced {
			pools = append(pools, pool)
		}
	}
	library, err := quiz.NewLibrary(pools)
	if err != nil {
		return nil, fmt.Errorf("building the question library: %w", err)
	}
	return library, nil
}

// buildState is everything the game keeps across a restart, as of one moment: the
// ledger is read under the rounds' own lock, and what the rounds, the clock and the
// registry hold is read just after.
func buildState(
	clock *game.Clock, rounds *game.Rounds, registry *player.Registry, places *venue.Venue,
	settings *venue.Settings, board *game.Leaderboard, feed *game.Feed, tablets *qr.Tablets, library *quiz.Library,
) model.State {
	state := model.State{Config: settings.Config()}
	var scores map[model.PlayerID]int
	var stats map[model.PlayerID]model.PlayerStats
	rounds.WithLedger(func(ledger *game.Ledger) {
		scores = ledger.Scores()
		stats = ledger.AllStats()
		state.Flags = ledger.Flags()
		state.Cooldowns = ledger.Cooldowns(model.ToUnixMs(time.Now()))
	})
	state.Game = clock.Record()
	state.Fights = rounds.History()
	state.Players = registry.Records()
	for i := range state.Players {
		state.Players[i].Score = scores[state.Players[i].ID]
		state.Players[i].Stats = stats[state.Players[i].ID]
	}
	state.POIs = places.Records()
	for i := range state.POIs {
		state.POIs[i].TabletTokenHash = tablets.TokenHash(state.POIs[i].ID)
	}
	state.PlaceTimes = board.Records()
	state.Feed = feed.Records()
	state.Pools = library.Pools()
	return state
}

// changeSink is told that something saved has changed before the saver exists.
type changeSink struct {
	mu    sync.Mutex
	saver *store.Saver
}

func (c *changeSink) set(saver *store.Saver) {
	c.mu.Lock()
	c.saver = saver
	c.mu.Unlock()
}

// Changed tells the saver.
func (c *changeSink) Changed() {
	c.mu.Lock()
	saver := c.saver
	c.mu.Unlock()
	if saver != nil {
		saver.Changed()
	}
}

// googleVerifier checks the Google sign-ins of the online demo, which has one when
// GOOGLE_CLIENT_ID is set. The venue game has none.
func googleVerifier(config api.Config, logger *slog.Logger) player.GoogleVerifier {
	if !config.Online() || config.GoogleClientID == "" {
		if config.Online() {
			logger.Info("GOOGLE_CLIENT_ID is not set: players cannot save their accounts with Google")
		}
		return nil
	}
	return player.NewGoogleVerifier(config.GoogleClientID)
}
