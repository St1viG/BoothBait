package store

import (
	"bytes"
	"context"
	"database/sql"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"sync"
	"testing"

	"BoothBait/internal/model"
)

func ptr[T any](v T) *T { return &v }

// sampleState fills every field of every record, with optional ones both set and
// null, so that a round trip that drops or mixes up a column shows.
func sampleState() model.State {
	config := model.DefaultConfig()
	config.Combat.BossHealthByBoss = map[model.BossID]int{"clion": 150, "pycharm": 90}
	config.Schedule.GameEndAt = ptr(model.UnixMs(1_800_000_000_000))
	config.Schedule.PeaceWindows = []model.PeaceWindow{{StartAt: 1_000, EndAt: 2_000}, {StartAt: 3_000, EndAt: 4_000}}
	config.Prizes = []model.Prize{{Place: 1, Name: "Keyboard"}, {Place: 2, Name: "Mug \"deluxe\" é"}}

	return model.State{
		Game: model.GameRecord{
			Status:          model.GamePaused,
			PauseKind:       ptr(model.PauseManual),
			NextFlagResetAt: ptr(model.UnixMs(1_700_000_123_456)),
		},
		Config: config,
		Players: []model.PlayerRecord{
			{ID: "p2", Username: "zed", TokenHash: bytes.Repeat([]byte{0xAB}, 32), Email: ptr("zed@example.com"),
				EmailConsentAt: ptr(model.UnixMs(1_700_000_000_500)), EmailStatus: model.EmailUnverified, Score: -30, CreatedAt: 20},
			{ID: "p1", Username: "ana", TokenHash: bytes.Repeat([]byte{0x01}, 32), EmailStatus: model.EmailNone, Score: 250, CreatedAt: 10,
				GoogleSub: "google-123", ExtraTokenHashes: [][]byte{bytes.Repeat([]byte{0x02}, 32), bytes.Repeat([]byte{0x03}, 32)},
				Stats: model.PlayerStats{BossWins: map[model.BossID]int{"clion": 2}, BossesFought: []model.BossID{"clion", "pycharm"},
					FlagsCaptured: 2, FlagsLost: 1, AnswersRight: 9, AnswersTotal: 12, BestStreak: 5}},
		},
		POIs: []model.POIRecord{
			{ID: "booth", Name: "Booth", Kind: model.POIBooth, Capturable: false, MapX: 0.25, MapY: 0.75},
			{ID: "poi-clion", Name: "CLion", Hint: "Next to the café, 1st floor", Kind: model.POISpot, BossID: ptr(model.BossID("clion")), Capturable: true,
				MapX: 0.5, MapY: 0.125, TabletTokenHash: bytes.Repeat([]byte{0xCD}, 32)},
		},
		Flags: []model.FlagRecord{
			{POIID: "poi-clion", HolderID: "p1", TimeMs: 41_250, CapturedAt: 1_700_000_050_000, PassivePaidUntil: 1_700_000_100_000},
		},
		Cooldowns: []model.CooldownRecord{
			{PlayerID: "p2", POIID: "poi-clion", EndsAt: 1_700_000_900_000},
			{PlayerID: "p1", POIID: "booth", EndsAt: 1_700_000_800_000},
		},
		Fights: []model.FightRecord{
			{RoundID: "r1", POIID: "poi-clion", BossID: "clion", PlayerID: "p1", Outcome: model.FightOutcome("won"),
				Captured: true, TimeMs: ptr(model.Millis(41_250)), PointsDelta: 100, EndedAt: 1_700_000_050_000},
			{RoundID: "r1", POIID: "poi-clion", BossID: "clion", PlayerID: "p2", Outcome: model.FightOutcome("died"),
				PointsDelta: -50, EndedAt: 1_700_000_040_000},
		},
		PlaceTimes: []model.PlaceTime{{Place: 1, PlayerID: "p1", HeldMs: 90_000}, {Place: 2, PlayerID: "p2", HeldMs: 12_000}},
		Feed: []model.FeedEvent{
			{ID: "e2", At: 1_700_000_050_000, Kind: model.FeedKind("capture"), Message: "ana captured the CLion flag",
				POIID: ptr(model.POIID("poi-clion")), Username: ptr("ana")},
			{ID: "e1", At: 1_700_000_000_000, Kind: model.FeedKind("game"), Message: "The game started"},
		},
		Pools: []model.QuestionPool{{
			BossID: "clion", BossName: "CLion",
			Questions: []model.PoolQuestion{
				{ID: "q1", Difficulty: 1, Topic: ptr(model.TopicLanguage), Prompt: "What is `int *p`?",
					Code: ptr("int *p = &x;\n\tprintf(\"%d\", *p);"), Answer: "A pointer", Wrong: []string{"An array", "A struct"}},
				{ID: "q2", Difficulty: 3, Prompt: "Shortcut?", Answer: "Alt+Enter", Wrong: []string{"F5", "F6"}},
			},
		}},
	}
}

func openMemory(t *testing.T) *Store {
	t.Helper()
	s, err := OpenMemory()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })
	return s
}

func openFile(t *testing.T, path string) *Store {
	t.Helper()
	s, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })
	return s
}

func mustSave(t *testing.T, s *Store, state model.State) {
	t.Helper()
	if err := s.Save(context.Background(), state); err != nil {
		t.Fatal(err)
	}
}

func mustLoad(t *testing.T, s *Store) model.State {
	t.Helper()
	state, err := s.Load(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	return state
}

func assertEqual(t *testing.T, got, want model.State) {
	t.Helper()
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("state differs\n got: %+v\nwant: %+v", got, want)
	}
}

func TestEmptyDatabaseLoadsAsZeroState(t *testing.T) {
	assertEqual(t, mustLoad(t, openMemory(t)), model.State{})
}

func TestRoundTrip(t *testing.T) {
	s := openMemory(t)
	want := sampleState()
	mustSave(t, s, want)
	assertEqual(t, mustLoad(t, s), want)
}

func TestSaveReplacesTheWholeState(t *testing.T) {
	s := openMemory(t)
	mustSave(t, s, sampleState())

	next := sampleState()
	next.Players = next.Players[:1]
	next.Flags = nil
	next.Cooldowns = nil
	next.Fights = append(next.Fights, model.FightRecord{RoundID: "r2", POIID: "booth", BossID: "clion",
		PlayerID: "p1", Outcome: "left", EndedAt: 5})
	next.Pools = nil
	next.Game = model.GameRecord{Status: model.GameRunning}
	mustSave(t, s, next)

	assertEqual(t, mustLoad(t, s), next)
}

func TestOrderOfRecordsIsKept(t *testing.T) {
	s := openMemory(t)
	want := model.State{Config: model.DefaultConfig()}
	for _, id := range []string{"z", "m", "a", "k"} {
		want.Players = append(want.Players, model.PlayerRecord{ID: model.PlayerID(id), Username: id, EmailStatus: model.EmailNone})
		want.Feed = append(want.Feed, model.FeedEvent{ID: model.EventID(id), Message: id})
	}
	mustSave(t, s, want)
	assertEqual(t, mustLoad(t, s), want)
}

func TestEmptyAndNilSlicesComeBackNil(t *testing.T) {
	s := openMemory(t)
	state := model.State{Config: model.DefaultConfig(), Players: []model.PlayerRecord{}, Feed: []model.FeedEvent{}}
	mustSave(t, s, state)
	got := mustLoad(t, s)
	if got.Players != nil || got.Feed != nil {
		t.Fatalf("empty slices should load as nil, got %#v and %#v", got.Players, got.Feed)
	}
	// The settings keep their empty maps and slices, which the admin panel sends as [] and {}.
	if got.Config.Prizes == nil || got.Config.Combat.BossHealthByBoss == nil || got.Config.Schedule.PeaceWindows == nil {
		t.Fatalf("settings lost their empty collections: %+v", got.Config)
	}
}

func TestZeroStateRoundTrips(t *testing.T) {
	s := openMemory(t)
	mustSave(t, s, model.State{})
	assertEqual(t, mustLoad(t, s), model.State{})
}

func TestTokenHashesAreStoredAsTheyAre(t *testing.T) {
	path := filepath.Join(t.TempDir(), "game.db")
	s := openFile(t, path)
	state := sampleState()
	mustSave(t, s, state)

	var stored []byte
	if err := s.db.QueryRow("SELECT token_hash FROM players WHERE id = 'p2'").Scan(&stored); err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(stored, state.Players[0].TokenHash) {
		t.Fatalf("stored hash %x, want %x", stored, state.Players[0].TokenHash)
	}
}

// A repeated ID breaks a primary key half way through the save. The old state
// must still be there afterwards.
func TestFailedSaveLeavesThePreviousState(t *testing.T) {
	s := openMemory(t)
	old := sampleState()
	mustSave(t, s, old)

	bad := sampleState()
	bad.Players = append(bad.Players, bad.Players[0]) // the same ID twice
	bad.Game.Status = model.GameEnded
	err := s.Save(context.Background(), bad)
	if err == nil {
		t.Fatal("saving a repeated player ID should fail")
	}
	if strings.Contains(err.Error(), "zed@example.com") {
		t.Fatalf("the error leaks an email: %v", err)
	}
	assertEqual(t, mustLoad(t, s), old)
}

// Dying after any table was written is the same as the process dying before the
// commit: the previous state must survive each time.
func TestCrashAfterAnyStepLeavesThePreviousState(t *testing.T) {
	steps := []string{"game", "players", "pois", "flags", "cooldowns", "fights", "place_times", "feed", "pools"}
	for _, step := range steps {
		t.Run(step, func(t *testing.T) {
			s := openMemory(t)
			old := sampleState()
			mustSave(t, s, old)

			boom := errors.New("simulated crash")
			s.failAfter = func(name string) error {
				if name == step {
					return boom
				}
				return nil
			}
			next := model.State{Config: model.DefaultConfig(), Game: model.GameRecord{Status: model.GameEnded}}
			if err := s.Save(context.Background(), next); !errors.Is(err, boom) {
				t.Fatalf("Save returned %v, want the simulated crash", err)
			}
			s.failAfter = nil
			assertEqual(t, mustLoad(t, s), old)

			// The store still works afterwards.
			mustSave(t, s, next)
			assertEqual(t, mustLoad(t, s), next)
		})
	}
}

func TestCanceledContextFailsTheSaveWithoutChangingAnything(t *testing.T) {
	s := openMemory(t)
	old := sampleState()
	mustSave(t, s, old)

	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := s.Save(ctx, model.State{}); err == nil {
		t.Fatal("a canceled save should fail")
	}
	assertEqual(t, mustLoad(t, s), old)
}

func TestRestartLoadsWhatWasSaved(t *testing.T) {
	path := filepath.Join(t.TempDir(), "data", "game.db") // the folder does not exist yet
	want := sampleState()

	first, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	mustSave(t, first, want)
	if err := first.Close(); err != nil {
		t.Fatal(err)
	}
	if err := first.Close(); err != nil {
		t.Fatalf("a second Close should do nothing, got %v", err)
	}

	second := openFile(t, path)
	assertEqual(t, mustLoad(t, second), want)

	// Changes after the restart are kept by the next one.
	want.Players[0].Score = 999
	mustSave(t, second, want)
	if err := second.Close(); err != nil {
		t.Fatal(err)
	}
	third := openFile(t, path)
	assertEqual(t, mustLoad(t, third), want)
}

func TestPathWithSpecialCharacters(t *testing.T) {
	path := filepath.Join(t.TempDir(), "a b#c%d", "game.db")
	s := openFile(t, path)
	mustSave(t, s, sampleState())
	if _, err := os.Stat(path); err != nil {
		t.Fatalf("the database is not at the given path: %v", err)
	}
}

func TestOpenRejectsAnEmptyPath(t *testing.T) {
	if _, err := Open("  "); err == nil {
		t.Fatal("an empty path should be refused")
	}
}

func TestConcurrentSaveAndLoad(t *testing.T) {
	for name, s := range map[string]*Store{
		"memory": openMemory(t),
		"file":   openFile(t, filepath.Join(t.TempDir(), "game.db")),
	} {
		t.Run(name, func(t *testing.T) {
			// Every state has a score equal to the number of fights, so a load that
			// sees half of a save shows as a mismatch.
			stateFor := func(n int) model.State {
				state := sampleState()
				state.Players[0].Score = n
				state.Fights = nil
				for i := 0; i < n; i++ {
					state.Fights = append(state.Fights, model.FightRecord{RoundID: model.RoundID(fmt.Sprint("r", i)),
						POIID: "booth", BossID: "clion", PlayerID: "p1", Outcome: "won", EndedAt: model.UnixMs(i)})
				}
				return state
			}
			mustSave(t, s, stateFor(1))

			var wg sync.WaitGroup
			errs := make(chan error, 200)
			for w := 0; w < 4; w++ {
				wg.Add(2)
				go func() {
					defer wg.Done()
					for i := 1; i <= 15; i++ {
						if err := s.Save(context.Background(), stateFor(i)); err != nil {
							errs <- err
						}
					}
				}()
				go func() {
					defer wg.Done()
					for i := 0; i < 15; i++ {
						state, err := s.Load(context.Background())
						if err != nil {
							errs <- err
							continue
						}
						if state.Players[0].Score != len(state.Fights) {
							errs <- fmt.Errorf("torn state: score %d with %d fights", state.Players[0].Score, len(state.Fights))
						}
					}
				}()
			}
			wg.Wait()
			close(errs)
			for err := range errs {
				t.Error(err)
			}
		})
	}
}

func TestVersionAndFreshSchema(t *testing.T) {
	s := openMemory(t)
	version, err := s.Version(context.Background())
	if err != nil || version != SchemaVersion || version != len(migrations) {
		t.Fatalf("version %d, %v; want %d", version, err, SchemaVersion)
	}
}

func TestOpenRefusesANewerDatabase(t *testing.T) {
	path := filepath.Join(t.TempDir(), "game.db")
	s := openFile(t, path)
	mustSave(t, s, sampleState())
	if _, err := s.db.Exec(fmt.Sprintf("PRAGMA user_version = %d", SchemaVersion+1)); err != nil {
		t.Fatal(err)
	}
	s.Close()

	if _, err := Open(path); err == nil || !strings.Contains(err.Error(), "newer server") {
		t.Fatalf("Open returned %v, want a refusal that names a newer server", err)
	}
}

func TestMigrationUpgradesAnOldDatabaseAndKeepsItsData(t *testing.T) {
	path := filepath.Join(t.TempDir(), "game.db")
	dsn := "file:" + filepath.ToSlash(path) + "?" + pragmas("WAL")

	// A database as the current release leaves it.
	old, err := open(dsn, migrations)
	if err != nil {
		t.Fatal(err)
	}
	want := sampleState()
	mustSave(t, old, want)
	old.Close()

	// The next release adds a table and fills it from the old data.
	upgrade := func(ctx context.Context, tx *sql.Tx) error {
		_, err := tx.ExecContext(ctx, `
			CREATE TABLE player_notes (player_id TEXT PRIMARY KEY, note TEXT NOT NULL);
			INSERT INTO player_notes SELECT id, 'migrated' FROM players;`)
		return err
	}
	upgraded, err := open(dsn, append(slices.Clone(migrations), upgrade))
	if err != nil {
		t.Fatal(err)
	}
	defer upgraded.Close()
	if version, _ := upgraded.Version(context.Background()); version != SchemaVersion+1 {
		t.Fatalf("version %d after the upgrade, want %d", version, SchemaVersion+1)
	}
	assertEqual(t, mustLoad(t, upgraded), want)
	var notes int
	if err := upgraded.db.QueryRow("SELECT count(*) FROM player_notes").Scan(&notes); err != nil || notes != len(want.Players) {
		t.Fatalf("migration filled %d notes (%v), want %d", notes, err, len(want.Players))
	}
}

func TestFailedMigrationChangesNothing(t *testing.T) {
	path := filepath.Join(t.TempDir(), "game.db")
	dsn := "file:" + filepath.ToSlash(path) + "?" + pragmas("WAL")
	old, err := open(dsn, migrations)
	if err != nil {
		t.Fatal(err)
	}
	mustSave(t, old, sampleState())
	old.Close()

	broken := func(ctx context.Context, tx *sql.Tx) error {
		if _, err := tx.ExecContext(ctx, "CREATE TABLE half_done (x INTEGER)"); err != nil {
			return err
		}
		return errors.New("the migration fails")
	}
	if _, err := open(dsn, append(slices.Clone(migrations), broken)); err == nil {
		t.Fatal("a failing migration should fail Open")
	}

	again, err := open(dsn, migrations)
	if err != nil {
		t.Fatal(err)
	}
	defer again.Close()
	if version, _ := again.Version(context.Background()); version != SchemaVersion {
		t.Fatalf("version %d after a failed migration, want %d", version, SchemaVersion)
	}
	var tables int
	again.db.QueryRow("SELECT count(*) FROM sqlite_master WHERE name = 'half_done'").Scan(&tables)
	if tables != 0 {
		t.Fatal("the failed migration left a table behind")
	}
	assertEqual(t, mustLoad(t, again), sampleState())
}

func TestADatabaseFromBeforeHintsKeepsItsPOIs(t *testing.T) {
	path := filepath.Join(t.TempDir(), "game.db")
	dsn := "file:" + filepath.ToSlash(path) + "?" + pragmas("WAL")
	old, err := open(dsn, migrations[:1])
	if err != nil {
		t.Fatal(err)
	}
	if _, err := old.db.Exec(`
		INSERT INTO game (id, status, config) VALUES (1, 'running', '{}');
		INSERT INTO pois (pos, id, name, kind, capturable, map_x, map_y) VALUES (0, 'hall', 'Hall', 'spot', 1, 0.25, 0.5)`); err != nil {
		t.Fatal(err)
	}
	old.Close()

	s := openFile(t, path)
	var name, hint string
	if err := s.db.QueryRow("SELECT name, hint FROM pois WHERE id = 'hall'").Scan(&name, &hint); err != nil || name != "Hall" || hint != "" {
		t.Fatalf("POI after the upgrade: name %q, hint %q, %v", name, hint, err)
	}
}

func TestBackupRestores(t *testing.T) {
	dir := t.TempDir()
	s := openFile(t, filepath.Join(dir, "game.db"))
	want := sampleState()
	mustSave(t, s, want)

	backup := filepath.Join(dir, "backups", "copy.db")
	if err := s.Backup(context.Background(), backup); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(backup + ".tmp"); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("the temporary file is left behind: %v", err)
	}

	// The game goes on and changes after the backup.
	changed := sampleState()
	changed.Players[0].Score = 12345
	mustSave(t, s, changed)

	restored := openFile(t, backup)
	assertEqual(t, mustLoad(t, restored), want)
	restored.Close() // Windows does not replace a file that is open

	// A second backup replaces the first.
	if err := s.Backup(context.Background(), backup); err != nil {
		t.Fatal(err)
	}
	again := openFile(t, backup)
	assertEqual(t, mustLoad(t, again), changed)
}

func TestBackupOfAMemoryDatabase(t *testing.T) {
	s := openMemory(t)
	want := sampleState()
	mustSave(t, s, want)
	backup := filepath.Join(t.TempDir(), "copy.db")
	if err := s.Backup(context.Background(), backup); err != nil {
		t.Fatal(err)
	}
	assertEqual(t, mustLoad(t, openFile(t, backup)), want)
}

func TestBackupReplacesAStaleTemporaryFile(t *testing.T) {
	s := openMemory(t)
	mustSave(t, s, sampleState())
	backup := filepath.Join(t.TempDir(), "copy.db")
	if err := os.WriteFile(backup+".tmp", []byte("left by a crash"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := s.Backup(context.Background(), backup); err != nil {
		t.Fatal(err)
	}
	assertEqual(t, mustLoad(t, openFile(t, backup)), sampleState())
}

func TestBackupPassesIntegrityCheck(t *testing.T) {
	s := openMemory(t)
	mustSave(t, s, sampleState())
	backup := filepath.Join(t.TempDir(), "copy.db")
	if err := s.Backup(context.Background(), backup); err != nil {
		t.Fatal(err)
	}
	copyStore := openFile(t, backup)
	var result string
	if err := copyStore.db.QueryRow("PRAGMA integrity_check").Scan(&result); err != nil || result != "ok" {
		t.Fatalf("integrity_check: %q, %v", result, err)
	}
}

func TestADatabaseFromBeforeStatsLoadsEmptyStats(t *testing.T) {
	path := filepath.Join(t.TempDir(), "game.db")
	dsn := "file:" + filepath.ToSlash(path) + "?" + pragmas("WAL")
	old, err := open(dsn, migrations[:2])
	if err != nil {
		t.Fatal(err)
	}
	if _, err := old.db.Exec(`
		INSERT INTO game (id, status, config) VALUES (1, 'running', '{}');
		INSERT INTO players (pos, id, username, email_status, score, created_at) VALUES (0, 'p1', 'ana', 'none', 40, 10)`); err != nil {
		t.Fatal(err)
	}
	old.Close()

	s := openFile(t, path)
	state := mustLoad(t, s)
	if len(state.Players) != 1 || state.Players[0].Score != 40 {
		t.Fatalf("players after the upgrade: %+v", state.Players)
	}
	if stats := state.Players[0].Stats; stats.AnswersTotal != 0 || len(stats.BossWins) != 0 || len(stats.BossesFought) != 0 {
		t.Fatalf("stats of a player saved before them: %+v", stats)
	}
}

func TestADatabaseFromBeforeGoogleLoadsPlayersWithoutIt(t *testing.T) {
	path := filepath.Join(t.TempDir(), "game.db")
	dsn := "file:" + filepath.ToSlash(path) + "?" + pragmas("WAL")
	old, err := open(dsn, migrations[:3])
	if err != nil {
		t.Fatal(err)
	}
	if _, err := old.db.Exec(`
		INSERT INTO game (id, status, config) VALUES (1, 'running', '{}');
		INSERT INTO players (pos, id, username, token_hash, email_status, score, created_at)
			VALUES (0, 'p1', 'ana', x'0101010101010101010101010101010101010101010101010101010101010101', 'none', 40, 10)`); err != nil {
		t.Fatal(err)
	}
	old.Close()

	s := openFile(t, path)
	state := mustLoad(t, s)
	if len(state.Players) != 1 {
		t.Fatalf("players after the upgrade: %+v", state.Players)
	}
	if p := state.Players[0]; p.GoogleSub != "" || p.ExtraTokenHashes != nil || len(p.TokenHash) != 32 {
		t.Fatalf("a player from before the online demo: %+v", p)
	}
}
