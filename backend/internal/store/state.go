package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"

	"BoothBait/internal/model"
)

// tables lists every table of the state, in the order a save empties them.
var tables = []string{"game", "players", "pois", "flags", "cooldowns", "fights", "place_times", "feed", "pools"}

// Save replaces the saved state with state. It is atomic: if it fails, or the
// process dies half way, the previous state is still there. A canceled context
// fails the save the same way.
//
// Save writes token hashes as they are and never sees a plain token. It puts
// no email, and nothing else from the state, in the errors it returns.
func (s *Store) Save(ctx context.Context, state model.State) (err error) {
	config, err := json.Marshal(state.Config)
	if err != nil {
		return fmt.Errorf("store: encode the settings: %w", err)
	}
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("store: begin a save: %w", err)
	}
	defer func() {
		if err != nil {
			_ = tx.Rollback()
		}
	}()

	for _, table := range tables {
		if _, err = tx.ExecContext(ctx, "DELETE FROM "+table); err != nil {
			return fmt.Errorf("store: empty %s: %w", table, err)
		}
	}
	steps := []struct {
		name string
		run  func() error
	}{
		{"game", func() error { return saveGame(ctx, tx, state.Game, config) }},
		{"players", func() error { return saveRows(ctx, tx, insertPlayer, state.Players, playerArgs) }},
		{"pois", func() error { return saveRows(ctx, tx, insertPOI, state.POIs, poiArgs) }},
		{"flags", func() error { return saveRows(ctx, tx, insertFlag, state.Flags, flagArgs) }},
		{"cooldowns", func() error { return saveRows(ctx, tx, insertCooldown, state.Cooldowns, cooldownArgs) }},
		{"fights", func() error { return saveRows(ctx, tx, insertFight, state.Fights, fightArgs) }},
		{"place_times", func() error { return saveRows(ctx, tx, insertPlaceTime, state.PlaceTimes, placeTimeArgs) }},
		{"feed", func() error { return saveRows(ctx, tx, insertFeed, state.Feed, feedArgs) }},
		{"pools", func() error { return saveRows(ctx, tx, insertPool, state.Pools, poolArgs) }},
	}
	for _, step := range steps {
		if err = step.run(); err != nil {
			return fmt.Errorf("store: save %s: %w", step.name, err)
		}
		if s.failAfter != nil {
			if err = s.failAfter(step.name); err != nil {
				return err
			}
		}
	}
	if err = tx.Commit(); err != nil {
		return fmt.Errorf("store: commit a save: %w", err)
	}
	return nil
}

const (
	insertPlayer = `INSERT INTO players (pos, id, username, token_hash, email, email_consent_at, email_status, score, created_at, stats,
		google_sub, extra_token_hashes)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	insertPOI = `INSERT INTO pois (pos, id, name, hint, kind, boss_id, capturable, map_x, map_y, tablet_token_hash)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	insertFlag = `INSERT INTO flags (pos, poi_id, holder_id, time_ms, captured_at, passive_paid_until)
		VALUES (?, ?, ?, ?, ?, ?)`
	insertCooldown  = `INSERT INTO cooldowns (pos, player_id, poi_id, ends_at) VALUES (?, ?, ?, ?)`
	insertPlaceTime = `INSERT INTO place_times (pos, place, player_id, held_ms) VALUES (?, ?, ?, ?)`
	insertFight     = `INSERT INTO fights (pos, round_id, poi_id, boss_id, player_id, outcome, captured, time_ms, points_delta, ended_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	insertFeed = `INSERT INTO feed (pos, id, at, kind, message, poi_id, username) VALUES (?, ?, ?, ?, ?, ?, ?)`
	insertPool = `INSERT INTO pools (pos, boss_id, boss_name, questions) VALUES (?, ?, ?, ?)`
)

func saveGame(ctx context.Context, tx *sql.Tx, game model.GameRecord, config []byte) error {
	_, err := tx.ExecContext(ctx,
		"INSERT INTO game (id, status, pause_kind, next_flag_reset_at, config) VALUES (1, ?, ?, ?, ?)",
		string(game.Status), nullable(game.PauseKind), nullable(game.NextFlagResetAt), string(config))
	return err
}

// saveRows inserts one row per record, numbered in order.
func saveRows[T any](ctx context.Context, tx *sql.Tx, query string, records []T, args func(T) ([]any, error)) error {
	if len(records) == 0 {
		return nil
	}
	stmt, err := tx.PrepareContext(ctx, query)
	if err != nil {
		return err
	}
	defer stmt.Close()
	for pos, record := range records {
		values, err := args(record)
		if err != nil {
			return err
		}
		if _, err := stmt.ExecContext(ctx, append([]any{pos}, values...)...); err != nil {
			return err
		}
	}
	return nil
}

// nullable turns an optional value into a SQL value: NULL, or the value.
func nullable[T any](p *T) any {
	if p == nil {
		return nil
	}
	switch v := any(*p).(type) {
	case model.PauseKind:
		return string(v)
	case model.BossID:
		return string(v)
	case model.POIID:
		return string(v)
	case model.UnixMs:
		return int64(v)
	case model.Millis:
		return int64(v)
	case string:
		return v
	}
	panic(fmt.Sprintf("store: no SQL form for %T", *p))
}

func playerArgs(p model.PlayerRecord) ([]any, error) {
	stats, err := json.Marshal(p.Stats)
	if err != nil {
		return nil, err
	}
	// Most players have no extra token: their column stays empty rather than "null".
	extra := ""
	if len(p.ExtraTokenHashes) > 0 {
		data, err := json.Marshal(p.ExtraTokenHashes)
		if err != nil {
			return nil, err
		}
		extra = string(data)
	}
	return []any{string(p.ID), p.Username, p.TokenHash, nullable(p.Email), nullable(p.EmailConsentAt),
		string(p.EmailStatus), p.Score, int64(p.CreatedAt), string(stats), p.GoogleSub, extra}, nil
}

func poiArgs(p model.POIRecord) ([]any, error) {
	return []any{string(p.ID), p.Name, p.Hint, string(p.Kind), nullable(p.BossID), p.Capturable, p.MapX, p.MapY,
		p.TabletTokenHash}, nil
}

func flagArgs(f model.FlagRecord) ([]any, error) {
	return []any{string(f.POIID), string(f.HolderID), int64(f.TimeMs), int64(f.CapturedAt), int64(f.PassivePaidUntil)}, nil
}

func cooldownArgs(c model.CooldownRecord) ([]any, error) {
	return []any{string(c.PlayerID), string(c.POIID), int64(c.EndsAt)}, nil
}

func fightArgs(f model.FightRecord) ([]any, error) {
	return []any{string(f.RoundID), string(f.POIID), string(f.BossID), string(f.PlayerID), string(f.Outcome),
		f.Captured, nullable(f.TimeMs), f.PointsDelta, int64(f.EndedAt)}, nil
}

func placeTimeArgs(p model.PlaceTime) ([]any, error) {
	return []any{p.Place, string(p.PlayerID), int64(p.HeldMs)}, nil
}

func feedArgs(e model.FeedEvent) ([]any, error) {
	return []any{string(e.ID), int64(e.At), string(e.Kind), e.Message, nullable(e.POIID), nullable(e.Username)}, nil
}

func poolArgs(p model.QuestionPool) ([]any, error) {
	questions, err := json.Marshal(p.Questions)
	if err != nil {
		return nil, fmt.Errorf("encode the questions of %q: %w", p.BossID, err)
	}
	return []any{string(p.BossID), p.BossName, string(questions)}, nil
}

// Load returns the saved state. A database that was never saved to gives the
// zero State and no error, which is how a new game starts. Slices that were
// saved empty come back nil.
func (s *Store) Load(ctx context.Context) (state model.State, err error) {
	tx, err := s.db.BeginTx(ctx, &sql.TxOptions{ReadOnly: true})
	if err != nil {
		return model.State{}, fmt.Errorf("store: begin a load: %w", err)
	}
	// The transaction only reads: committing or not makes no difference, and
	// Rollback releases the snapshot.
	defer func() { _ = tx.Rollback() }()

	var status, config string
	var pauseKind sql.NullString
	var nextReset sql.NullInt64
	err = tx.QueryRowContext(ctx, "SELECT status, pause_kind, next_flag_reset_at, config FROM game WHERE id = 1").
		Scan(&status, &pauseKind, &nextReset, &config)
	if errors.Is(err, sql.ErrNoRows) {
		return model.State{}, nil
	}
	if err != nil {
		return model.State{}, fmt.Errorf("store: load the game: %w", err)
	}
	state.Game = model.GameRecord{
		Status:          model.GameStatus(status),
		PauseKind:       optional[model.PauseKind](pauseKind),
		NextFlagResetAt: optionalInt[model.UnixMs](nextReset),
	}
	if err = json.Unmarshal([]byte(config), &state.Config); err != nil {
		return model.State{}, fmt.Errorf("store: decode the settings: %w", err)
	}

	loads := []struct {
		name string
		run  func() error
	}{
		{"players", func() (err error) { state.Players, err = loadRows(ctx, tx, selectPlayers, scanPlayer); return }},
		{"pois", func() (err error) { state.POIs, err = loadRows(ctx, tx, selectPOIs, scanPOI); return }},
		{"flags", func() (err error) { state.Flags, err = loadRows(ctx, tx, selectFlags, scanFlag); return }},
		{"cooldowns", func() (err error) { state.Cooldowns, err = loadRows(ctx, tx, selectCooldowns, scanCooldown); return }},
		{"fights", func() (err error) { state.Fights, err = loadRows(ctx, tx, selectFights, scanFight); return }},
		{"place_times", func() (err error) { state.PlaceTimes, err = loadRows(ctx, tx, selectPlaceTimes, scanPlaceTime); return }},
		{"feed", func() (err error) { state.Feed, err = loadRows(ctx, tx, selectFeed, scanFeed); return }},
		{"pools", func() (err error) { state.Pools, err = loadRows(ctx, tx, selectPools, scanPool); return }},
	}
	for _, load := range loads {
		if err = load.run(); err != nil {
			return model.State{}, fmt.Errorf("store: load %s: %w", load.name, err)
		}
	}
	return state, nil
}

const (
	selectPlayers = `SELECT id, username, token_hash, email, email_consent_at, email_status, score, created_at, stats,
		google_sub, extra_token_hashes
		FROM players ORDER BY pos`
	selectPOIs = `SELECT id, name, hint, kind, boss_id, capturable, map_x, map_y, tablet_token_hash
		FROM pois ORDER BY pos`
	selectFlags     = `SELECT poi_id, holder_id, time_ms, captured_at, passive_paid_until FROM flags ORDER BY pos`
	selectCooldowns = `SELECT player_id, poi_id, ends_at FROM cooldowns ORDER BY pos`
	selectFights    = `SELECT round_id, poi_id, boss_id, player_id, outcome, captured, time_ms, points_delta, ended_at
		FROM fights ORDER BY pos`
	selectPlaceTimes = `SELECT place, player_id, held_ms FROM place_times ORDER BY pos`
	selectFeed       = `SELECT id, at, kind, message, poi_id, username FROM feed ORDER BY pos`
	selectPools      = `SELECT boss_id, boss_name, questions FROM pools ORDER BY pos`
)

// loadRows reads every row of a query into records, or returns nil if there are
// none.
func loadRows[T any](ctx context.Context, tx *sql.Tx, query string, scan func(*sql.Rows) (T, error)) ([]T, error) {
	rows, err := tx.QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var records []T
	for rows.Next() {
		record, err := scan(rows)
		if err != nil {
			return nil, err
		}
		records = append(records, record)
	}
	return records, rows.Err()
}

// optional turns a nullable text column into a pointer.
func optional[T ~string](v sql.NullString) *T {
	if !v.Valid {
		return nil
	}
	return new(T(v.String))
}

// optionalInt turns a nullable integer column into a pointer.
func optionalInt[T ~int64](v sql.NullInt64) *T {
	if !v.Valid {
		return nil
	}
	return new(T(v.Int64))
}

func scanPlayer(rows *sql.Rows) (p model.PlayerRecord, err error) {
	var id, status string
	var email sql.NullString
	var consent sql.NullInt64
	var created int64
	var stats, extra string
	if err = rows.Scan(&id, &p.Username, &p.TokenHash, &email, &consent, &status, &p.Score, &created, &stats,
		&p.GoogleSub, &extra); err != nil {
		return p, err
	}
	if extra != "" {
		if err = json.Unmarshal([]byte(extra), &p.ExtraTokenHashes); err != nil {
			return p, err
		}
	}
	p.ID, p.EmailStatus, p.CreatedAt = model.PlayerID(id), model.EmailStatus(status), model.UnixMs(created)
	p.Email, p.EmailConsentAt = optional[string](email), optionalInt[model.UnixMs](consent)
	// A player saved before the stats existed has none.
	if stats != "" {
		err = json.Unmarshal([]byte(stats), &p.Stats)
	}
	return p, err
}

func scanPOI(rows *sql.Rows) (p model.POIRecord, err error) {
	var id, kind string
	var boss sql.NullString
	err = rows.Scan(&id, &p.Name, &p.Hint, &kind, &boss, &p.Capturable, &p.MapX, &p.MapY, &p.TabletTokenHash)
	p.ID, p.Kind, p.BossID = model.POIID(id), model.POIKind(kind), optional[model.BossID](boss)
	return p, err
}

func scanFlag(rows *sql.Rows) (f model.FlagRecord, err error) {
	var poi, holder string
	var timeMs, capturedAt, paidUntil int64
	err = rows.Scan(&poi, &holder, &timeMs, &capturedAt, &paidUntil)
	f = model.FlagRecord{POIID: model.POIID(poi), HolderID: model.PlayerID(holder), TimeMs: model.Millis(timeMs),
		CapturedAt: model.UnixMs(capturedAt), PassivePaidUntil: model.UnixMs(paidUntil)}
	return f, err
}

func scanCooldown(rows *sql.Rows) (c model.CooldownRecord, err error) {
	var player, poi string
	var endsAt int64
	err = rows.Scan(&player, &poi, &endsAt)
	return model.CooldownRecord{PlayerID: model.PlayerID(player), POIID: model.POIID(poi), EndsAt: model.UnixMs(endsAt)}, err
}

func scanFight(rows *sql.Rows) (f model.FightRecord, err error) {
	var round, poi, boss, player, outcome string
	var timeMs sql.NullInt64
	var endedAt int64
	err = rows.Scan(&round, &poi, &boss, &player, &outcome, &f.Captured, &timeMs, &f.PointsDelta, &endedAt)
	f.RoundID, f.POIID, f.BossID, f.PlayerID = model.RoundID(round), model.POIID(poi), model.BossID(boss), model.PlayerID(player)
	f.Outcome, f.TimeMs, f.EndedAt = model.FightOutcome(outcome), optionalInt[model.Millis](timeMs), model.UnixMs(endedAt)
	return f, err
}

func scanPlaceTime(rows *sql.Rows) (p model.PlaceTime, err error) {
	var player string
	var held int64
	err = rows.Scan(&p.Place, &player, &held)
	p.PlayerID, p.HeldMs = model.PlayerID(player), model.Millis(held)
	return p, err
}

func scanFeed(rows *sql.Rows) (e model.FeedEvent, err error) {
	var id, kind string
	var at int64
	var poi, username sql.NullString
	err = rows.Scan(&id, &at, &kind, &e.Message, &poi, &username)
	e.ID, e.At, e.Kind = model.EventID(id), model.UnixMs(at), model.FeedKind(kind)
	e.POIID, e.Username = optional[model.POIID](poi), optional[string](username)
	return e, err
}

func scanPool(rows *sql.Rows) (p model.QuestionPool, err error) {
	var boss, questions string
	if err = rows.Scan(&boss, &p.BossName, &questions); err != nil {
		return p, err
	}
	p.BossID = model.BossID(boss)
	if err = json.Unmarshal([]byte(questions), &p.Questions); err != nil {
		return p, fmt.Errorf("decode the questions of %q: %w", boss, err)
	}
	return p, nil
}
