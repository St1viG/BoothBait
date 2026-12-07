// Package store keeps the game's state in a SQLite file, so that a restart of the
// server loses nothing that docs/features/flags-and-scoring.md promises to keep.
//
// The saved shape is model.State. A save replaces the whole state in one
// transaction, so a crash during a save leaves the previous state, never half of
// the new one. Rounds that are forming or running are not part of the state.
//
// The driver is modernc.org/sqlite, which needs no CGO.
package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"

	_ "modernc.org/sqlite" // registers the "sqlite" driver
)

// SchemaVersion is the schema this build writes. A database with a higher
// version was made by a newer server, and Open refuses it.
const SchemaVersion = 4

// migration moves a database from the schema version equal to its index in the
// list to the next one. Version 0 is an empty file, and its migration builds
// the first schema. To change the schema, add a migration at the end, never edit
// an existing one, and raise SchemaVersion.
type migration func(ctx context.Context, tx *sql.Tx) error

var migrations = []migration{migrateTo1, migrateTo2, migrateTo3, migrateTo4}

// Store is an open database. It is safe for concurrent use.
type Store struct {
	db *sql.DB

	// failAfter is a test hook, called between the steps of a save. An error from
	// it aborts the save, as a crash would.
	failAfter func(step string) error

	closeOnce sync.Once
	closeErr  error
}

// pathEscaper makes a file path safe inside a SQLite URI.
var pathEscaper = strings.NewReplacer("%", "%25", "?", "%3f", "#", "%23")

// Open opens the database file at path, creating it, and its folder, if they do
// not exist, and brings its schema up to date.
func Open(path string) (*Store, error) {
	if strings.TrimSpace(path) == "" {
		return nil, errors.New("store: the database path is empty")
	}
	if dir := filepath.Dir(path); dir != "." {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return nil, fmt.Errorf("store: create the folder of the database: %w", err)
		}
	}
	// A file URI, so that characters of a path are not read as options.
	dsn := "file:" + pathEscaper.Replace(filepath.ToSlash(path)) + "?" + pragmas("WAL")
	return open(dsn, migrations)
}

// OpenMemory opens a database that lives in memory and vanishes on Close. It is
// for tests and for running the server without saving.
func OpenMemory() (*Store, error) {
	return open("file::memory:?"+pragmas("MEMORY"), migrations)
}

// pragmas returns the connection options. Each connection of the pool runs them.
func pragmas(journalMode string) string {
	q := url.Values{}
	q.Add("_pragma", "busy_timeout(10000)")
	q.Add("_pragma", "journal_mode("+journalMode+")")
	q.Add("_pragma", "synchronous(FULL)")
	q.Add("_pragma", "foreign_keys(ON)")
	return q.Encode()
}

func open(dsn string, steps []migration) (*Store, error) {
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("store: open: %w", err)
	}
	// One connection: an in-memory database is private to its connection, and the
	// game never saves from two places at once. Saves and loads take turns.
	db.SetMaxOpenConns(1)
	s := &Store{db: db}
	if err := s.migrate(context.Background(), steps); err != nil {
		_ = db.Close()
		return nil, err
	}
	return s, nil
}

// migrate runs every step the database has not seen, each in its own
// transaction, and records the new version in the same transaction.
func (s *Store) migrate(ctx context.Context, steps []migration) error {
	version, err := s.Version(ctx)
	if err != nil {
		return fmt.Errorf("store: read the schema version: %w", err)
	}
	if version > len(steps) {
		return fmt.Errorf("store: the database has schema version %d, and this server knows up to %d: it was made by a newer server", version, len(steps))
	}
	for ; version < len(steps); version++ {
		tx, err := s.db.BeginTx(ctx, nil)
		if err != nil {
			return fmt.Errorf("store: begin the migration to version %d: %w", version+1, err)
		}
		if err := steps[version](ctx, tx); err != nil {
			_ = tx.Rollback()
			return fmt.Errorf("store: migrate to version %d: %w", version+1, err)
		}
		// PRAGMA does not take parameters; the number is ours.
		if _, err := tx.ExecContext(ctx, fmt.Sprintf("PRAGMA user_version = %d", version+1)); err != nil {
			_ = tx.Rollback()
			return fmt.Errorf("store: record version %d: %w", version+1, err)
		}
		if err := tx.Commit(); err != nil {
			return fmt.Errorf("store: commit the migration to version %d: %w", version+1, err)
		}
	}
	return nil
}

// Version returns the schema version of the open database.
func (s *Store) Version(ctx context.Context) (int, error) {
	var version int
	err := s.db.QueryRowContext(ctx, "PRAGMA user_version").Scan(&version)
	return version, err
}

// Close closes the database. It is safe to call more than once.
func (s *Store) Close() error {
	s.closeOnce.Do(func() { s.closeErr = s.db.Close() })
	return s.closeErr
}

// Backup writes a consistent copy of the database to destPath while the game
// keeps running. The copy is written next to destPath and renamed into place,
// so destPath is either the old file or a complete new one; an existing file is
// replaced. The copy holds no -wal file and opens like any other database.
func (s *Store) Backup(ctx context.Context, destPath string) error {
	if strings.TrimSpace(destPath) == "" {
		return errors.New("store: the backup path is empty")
	}
	if dir := filepath.Dir(destPath); dir != "." {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return fmt.Errorf("store: create the folder of the backup: %w", err)
		}
	}
	tmp := destPath + ".tmp"
	// VACUUM INTO refuses a file that exists, such as one left by a crash.
	if err := os.Remove(tmp); err != nil && !errors.Is(err, os.ErrNotExist) {
		return fmt.Errorf("store: clear the old temporary backup: %w", err)
	}
	if _, err := s.db.ExecContext(ctx, "VACUUM INTO ?", tmp); err != nil {
		_ = os.Remove(tmp)
		return fmt.Errorf("store: back up: %w", err)
	}
	if err := os.Rename(tmp, destPath); err != nil {
		_ = os.Remove(tmp)
		return fmt.Errorf("store: put the backup in place: %w", err)
	}
	return nil
}

// migrateTo4 adds what the online demo keeps of a player: the Google account they
// saved their account with, and the tokens of their later sign-ins, as JSON. A
// player saved before has neither.
func migrateTo4(ctx context.Context, tx *sql.Tx) error {
	for _, statement := range []string{
		"ALTER TABLE players ADD COLUMN google_sub TEXT NOT NULL DEFAULT ''",
		"ALTER TABLE players ADD COLUMN extra_token_hashes TEXT NOT NULL DEFAULT ''",
	} {
		if _, err := tx.ExecContext(ctx, statement); err != nil {
			return err
		}
	}
	return nil
}

// migrateTo3 adds each player's stats, as JSON. A player saved before has none
// yet, which loads as empty stats.
func migrateTo3(ctx context.Context, tx *sql.Tx) error {
	_, err := tx.ExecContext(ctx, "ALTER TABLE players ADD COLUMN stats TEXT NOT NULL DEFAULT ''")
	return err
}

// migrateTo2 adds the hint of each POI.
func migrateTo2(ctx context.Context, tx *sql.Tx) error {
	_, err := tx.ExecContext(ctx, "ALTER TABLE pois ADD COLUMN hint TEXT NOT NULL DEFAULT ''")
	return err
}

func migrateTo1(ctx context.Context, tx *sql.Tx) error {
	// pos keeps the order of a slice. Only what must be unique has a key: a
	// repeated ID is a bug that fails the save and leaves the old state.
	const schema = `
CREATE TABLE game (
	id                  INTEGER PRIMARY KEY CHECK (id = 1),
	status              TEXT    NOT NULL,
	pause_kind          TEXT,
	next_flag_reset_at  INTEGER,
	config              TEXT    NOT NULL
);
CREATE TABLE players (
	pos               INTEGER NOT NULL,
	id                TEXT    PRIMARY KEY,
	username          TEXT    NOT NULL,
	token_hash        BLOB,
	email             TEXT,
	email_consent_at  INTEGER,
	email_status      TEXT    NOT NULL,
	score             INTEGER NOT NULL,
	created_at        INTEGER NOT NULL
);
CREATE TABLE pois (
	pos                INTEGER NOT NULL,
	id                 TEXT    PRIMARY KEY,
	name               TEXT    NOT NULL,
	kind               TEXT    NOT NULL,
	boss_id            TEXT,
	capturable         INTEGER NOT NULL,
	map_x              REAL    NOT NULL,
	map_y              REAL    NOT NULL,
	tablet_token_hash  BLOB
);
CREATE TABLE flags (
	pos                 INTEGER NOT NULL,
	poi_id              TEXT    PRIMARY KEY,
	holder_id           TEXT    NOT NULL,
	time_ms             INTEGER NOT NULL,
	captured_at         INTEGER NOT NULL,
	passive_paid_until  INTEGER NOT NULL
);
CREATE TABLE cooldowns (
	pos        INTEGER NOT NULL,
	player_id  TEXT    NOT NULL,
	poi_id     TEXT    NOT NULL,
	ends_at    INTEGER NOT NULL,
	PRIMARY KEY (player_id, poi_id)
);
CREATE TABLE fights (
	pos          INTEGER NOT NULL PRIMARY KEY,
	round_id     TEXT    NOT NULL,
	poi_id       TEXT    NOT NULL,
	boss_id      TEXT    NOT NULL,
	player_id    TEXT    NOT NULL,
	outcome      TEXT    NOT NULL,
	captured     INTEGER NOT NULL,
	time_ms      INTEGER,
	points_delta INTEGER NOT NULL,
	ended_at     INTEGER NOT NULL
);
CREATE TABLE place_times (
	pos        INTEGER NOT NULL PRIMARY KEY,
	place      INTEGER NOT NULL,
	player_id  TEXT    NOT NULL,
	held_ms    INTEGER NOT NULL
);
CREATE TABLE feed (
	pos       INTEGER NOT NULL PRIMARY KEY,
	id        TEXT    NOT NULL,
	at        INTEGER NOT NULL,
	kind      TEXT    NOT NULL,
	message   TEXT    NOT NULL,
	poi_id    TEXT,
	username  TEXT
);
CREATE TABLE pools (
	pos        INTEGER NOT NULL,
	boss_id    TEXT    PRIMARY KEY,
	boss_name  TEXT    NOT NULL,
	questions  TEXT    NOT NULL
);`
	_, err := tx.ExecContext(ctx, schema)
	return err
}
