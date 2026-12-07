package main

import (
	"bytes"
	"context"
	"encoding/json/v2"
	"io"
	"maps"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/coder/websocket"

	"BoothBait/internal/api"
	"BoothBait/internal/model"
	"BoothBait/internal/player"
	"BoothBait/internal/quiz"
	"BoothBait/internal/store"
)

// instance is the real server on a database file: every part wired as in main.
type instance struct {
	t      *testing.T
	store  *store.Store
	app    *app
	server *httptest.Server
	admin  string
}

func openInstance(t *testing.T, dbPath string) *instance {
	t.Helper()
	return openInstanceWith(t, dbPath, nil, nil)
}

// openInstanceWith is openInstance with more environment, such as GAME_MODE, and
// a stand-in for Google's sign-in if google is not nil.
func openInstanceWith(t *testing.T, dbPath string, extra map[string]string, google player.GoogleVerifier) *instance {
	t.Helper()
	environment := map[string]string{
		"PUBLIC_URL":     "https://boothbait.test",
		"ADMIN_PASSWORD": "dev",
		"QR_SECRET":      "a secret of at least sixteen characters",
		"DB_PATH":        dbPath,
		"QUESTIONS_DIR":  "../../data/questions",
	}
	maps.Copy(environment, extra)
	config, err := api.LoadConfig(func(name string) string { return environment[name] })
	if err != nil {
		t.Fatal(err)
	}
	st, err := store.Open(config.DBPath)
	if err != nil {
		t.Fatal(err)
	}
	a, err := newApp(t.Context(), config, st, options{saveDelay: 20 * time.Millisecond, observeEvery: 50 * time.Millisecond, google: google})
	if err != nil {
		st.Close()
		t.Fatal(err)
	}
	in := &instance{t: t, store: st, app: a, server: httptest.NewServer(a.Handler())}
	t.Cleanup(in.close)
	return in
}

// close stops the server the way main does, and leaves the database file.
func (in *instance) close() {
	if in.server == nil {
		return
	}
	in.server.CloseClientConnections()
	in.server.Close()
	in.app.hub.Close(context.Background())
	if err := in.app.Close(context.Background()); err != nil {
		in.t.Errorf("closing the app: %v", err)
	}
	if err := in.store.Close(); err != nil {
		in.t.Errorf("closing the store: %v", err)
	}
	in.server = nil
}

// call sends a request and decodes the answer, which must have the status.
func (in *instance) call(method, path, token string, body any, status int, into any) {
	in.t.Helper()
	var reader io.Reader
	if body != nil {
		data, err := json.Marshal(body)
		if err != nil {
			in.t.Fatal(err)
		}
		reader = bytes.NewReader(data)
	}
	request, err := http.NewRequest(method, in.server.URL+path, reader)
	if err != nil {
		in.t.Fatal(err)
	}
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	response, err := http.DefaultClient.Do(request)
	if err != nil {
		in.t.Fatal(err)
	}
	defer response.Body.Close()
	data, _ := io.ReadAll(response.Body)
	if response.StatusCode != status {
		in.t.Fatalf("%s %s: status %d, want %d; body %s", method, path, response.StatusCode, status, data)
	}
	if into != nil {
		if err := json.Unmarshal(data, into); err != nil {
			in.t.Fatalf("%s %s: decoding %s: %v", method, path, data, err)
		}
	}
}

func (in *instance) login() {
	in.t.Helper()
	var login model.LoginResponse
	in.call("POST", "/api/admin/login", "", model.LoginRequest{Password: "dev"}, 200, &login)
	in.admin = login.Token
}

func (in *instance) display() model.DisplaySnapshot {
	in.t.Helper()
	var snapshot model.DisplaySnapshot
	in.call("GET", "/api/display", "", nil, 200, &snapshot)
	return snapshot
}

func (in *instance) me(token string) model.PlayerSnapshot {
	in.t.Helper()
	var snapshot model.PlayerSnapshot
	in.call("GET", "/api/me", token, nil, 200, &snapshot)
	return snapshot
}

// eventually polls until check is true.
func eventually(t *testing.T, what string, check func() bool) {
	t.Helper()
	for deadline := time.Now().Add(10 * time.Second); time.Now().Before(deadline); time.Sleep(20 * time.Millisecond) {
		if check() {
			return
		}
	}
	t.Fatalf("timed out waiting for %s", what)
}

func codeOf(t *testing.T, link string) string {
	t.Helper()
	parsed, err := url.Parse(link)
	if err != nil || parsed.Query().Get("code") == "" {
		t.Fatalf("%q holds no code (%v)", link, err)
	}
	return parsed.Query().Get("code")
}

// listen reads the messages of a WebSocket into a log, until the test ends.
type listener struct {
	mu    sync.Mutex
	types []model.MessageType
}

func (l *listener) saw(want model.MessageType) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	return slices.Contains(l.types, want)
}

func listen(t *testing.T, in *instance, role model.Role, token string) *listener {
	t.Helper()
	address := "ws" + strings.TrimPrefix(in.server.URL, "http") + "/api/ws"
	ctx, cancel := context.WithCancel(t.Context())
	conn, _, err := websocket.Dial(ctx, address, nil)
	if err != nil {
		cancel()
		t.Fatal(err)
	}
	hello := `{"type":"hello","role":"` + string(role) + `","token":null}`
	if token != "" {
		hello = `{"type":"hello","role":"` + string(role) + `","token":"` + token + `"}`
	}
	if err := conn.Write(ctx, websocket.MessageText, []byte(hello)); err != nil {
		cancel()
		t.Fatal(err)
	}
	log := &listener{}
	done := make(chan struct{})
	go func() {
		defer close(done)
		for {
			_, data, err := conn.Read(ctx)
			if err != nil {
				return
			}
			var envelope struct {
				Type model.MessageType `json:"type"`
			}
			if json.Unmarshal(data, &envelope) == nil {
				log.mu.Lock()
				log.types = append(log.types, envelope.Type)
				log.mu.Unlock()
			}
		}
	}()
	t.Cleanup(func() {
		cancel()
		conn.CloseNow()
		<-done
	})
	return log
}

// A player registers at the booth, fights and captures its flag over HTTP and
// WebSocket; then the server restarts on the same database, and the player, their
// points and flag, the tablet, the settings and a replaced question pool are all
// still there.
func TestWholeGameThroughTheServerAndARestart(t *testing.T) {
	dbPath := filepath.Join(t.TempDir(), "data", "boothbait.db")
	in := openInstance(t, dbPath)

	// Before the game starts: a new game with the booth and the four spots of the
	// printed stones, and no players.
	before := in.display()
	if before.Game.Status != model.GameNotStarted || len(before.POIs) != 5 || before.POIs[0].ID != "booth" {
		t.Fatalf("a new game: status %q, POIs %+v", before.Game.Status, before.POIs)
	}
	if len(before.Leaderboard) != 0 || len(before.Feed) != 0 {
		t.Fatalf("a new game has a leaderboard %v and a feed %v", before.Leaderboard, before.Feed)
	}
	display := listen(t, in, model.RoleDisplay, "")

	// The admin makes fights short: one correct answer kills the boss.
	in.login()
	var settings model.Config
	in.call("GET", "/api/admin/config", in.admin, nil, 200, &settings)
	settings.Rounds.JoinWindowMs = 1000
	settings.Rounds.QuestionTimeMs = 5000
	settings.Combat.BossHealth = 10
	var changed model.Config
	in.call("PUT", "/api/admin/config", in.admin, settings, 200, &changed)
	if changed.Rounds.JoinWindowMs != 1000 {
		t.Fatalf("PUT config answered %+v", changed.Rounds)
	}
	in.call("POST", "/api/admin/game/start", in.admin, nil, 200, nil)

	// A second POI with a paired tablet.
	boss := model.BossID("pycharm")
	in.call("PUT", "/api/admin/pois/hall-a", in.admin,
		model.POIRequest{Name: "Hall A", Kind: model.POISpot, BossID: &boss, Capturable: true, MapX: 0.2, MapY: 0.3}, 200, nil)
	var pairing model.PairingCodeResponse
	in.call("POST", "/api/admin/pois/hall-a/pairing-code", in.admin, nil, 200, &pairing)
	var tablet model.PairResponse
	in.call("POST", "/api/tablet/pair", "", model.PairRequest{PairingCode: pairing.PairingCode}, 200, &tablet)
	var shown model.TabletSnapshot
	in.call("GET", "/api/tablet", tablet.Token, nil, 200, &shown)
	if shown.QR == nil || !strings.HasPrefix(shown.QR.URL, "https://boothbait.test/scan?code=") {
		t.Fatalf("the tablet shows %+v", shown.QR)
	}

	// A question of a pool is replaced.
	var pool model.QuestionPool
	in.call("GET", "/api/admin/pools/pycharm", in.admin, nil, 200, &pool)
	pool.Questions[0].Prompt = "Replaced by the admin: " + pool.Questions[0].Prompt
	in.call("PUT", "/api/admin/pools/pycharm", in.admin, pool, 200, nil)

	// Registering at the booth, with the printed link.
	var list model.AdminPOIList
	in.call("GET", "/api/admin/pois", in.admin, nil, 200, &list)
	var booth model.AdminPOI
	for _, poi := range list.POIs {
		if poi.ID == "booth" {
			booth = poi
		}
	}
	if booth.BoothURL == nil || booth.BossID == nil {
		t.Fatalf("the booth is %+v", booth)
	}
	var registered model.RegisterResponse
	in.call("POST", "/api/players", "",
		model.RegisterRequest{Username: "Ana", Code: codeOf(t, *booth.BoothURL)}, 201, &registered)
	if registered.Scan.Outcome != model.ScanJoined || registered.Scan.Round == nil || registered.Token == "" {
		t.Fatalf("registering led to %+v", registered)
	}
	token := registered.Token
	player := listen(t, in, model.RolePlayer, token)

	// The join window ends and the first question opens. The answer comes from the
	// admin's copy of the pool, matched by its text, as the choices are shuffled.
	var bossPool model.QuestionPool
	in.call("GET", "/api/admin/pools/"+string(*booth.BossID), in.admin, nil, 200, &bossPool)
	eventually(t, "the first question", func() bool { return in.me(token).Question != nil })
	for in.me(token).LastResult == nil {
		snapshot := in.me(token)
		if snapshot.Question == nil {
			time.Sleep(10 * time.Millisecond)
			continue
		}
		question := snapshot.Question
		index := -1
		for _, candidate := range bossPool.Questions {
			if candidate.Prompt == question.Prompt && (candidate.Code == nil) == (question.Code == nil) &&
				(candidate.Code == nil || *candidate.Code == *question.Code) {
				index = slices.Index(question.Choices, candidate.Answer)
			}
		}
		if index < 0 {
			t.Fatalf("question %q is in no pool, or its answer is not among %v", question.Prompt, question.Choices)
		}
		var result model.AnswerResult
		in.call("POST", "/api/rounds/"+string(snapshot.Round.ID)+"/answer", token,
			model.AnswerRequest{Seq: question.Seq, Choice: index}, 200, &result)
		if result.Outcome != model.AnswerCorrect {
			t.Fatalf("the right choice was %q", result.Outcome)
		}
	}

	// The fight is won and the flag captured.
	last := in.me(token)
	if last.LastResult.Outcome != model.OutcomeWon || last.LastResult.Capture == nil || *last.LastResult.Capture != model.CaptureTaken {
		t.Fatalf("the fight ended as %+v", last.LastResult)
	}
	score := last.Profile.Score
	if score <= 0 || last.Profile.Rank != 1 || len(last.Profile.Flags) != 1 || last.Profile.Flags[0].ID != "booth" {
		t.Fatalf("the profile after the capture: %+v", last.Profile)
	}
	if !last.Profile.NeedsEmail {
		t.Error("the player is not asked for an email after their first fight")
	}
	in.call("PUT", "/api/me/email", token, model.EmailRequest{Email: "ana@example.com", Consent: true}, 200, nil)

	// Scanning a tablet's code: a stranger is sent to the booth, and a player joins
	// the fight there, which they may leave during the join window at no cost.
	in.call("GET", "/api/tablet", tablet.Token, nil, 200, &shown)
	hallCode := codeOf(t, shown.QR.URL)
	var scanned model.ScanResult
	in.call("POST", "/api/scan", "", model.ScanRequest{Code: hallCode}, 200, &scanned)
	if scanned.Outcome != model.ScanGoToBooth || scanned.POI.ID != "hall-a" {
		t.Errorf("a stranger's scan = %+v, want go_to_booth", scanned)
	}
	in.call("POST", "/api/scan", token, model.ScanRequest{Code: hallCode}, 200, &scanned)
	if scanned.Outcome != model.ScanJoined || scanned.Round == nil || scanned.Round.POIID != "hall-a" {
		t.Fatalf("a player's scan = %+v, want joined at hall-a", scanned)
	}
	var left model.FightResult
	in.call("POST", "/api/rounds/"+string(scanned.Round.ID)+"/leave", token, nil, 200, &left)
	if left.Outcome != model.OutcomeLeft || in.me(token).Profile.Score != score {
		t.Errorf("leaving during the join window: %q, score %d, want %d", left.Outcome, in.me(token).Profile.Score, score)
	}

	// The display shows it.
	eventually(t, "the leaderboard", func() bool {
		d := in.display()
		return len(d.Leaderboard) == 1 && d.Leaderboard[0].Username == "Ana" && d.Leaderboard[0].Score == score && d.Leaderboard[0].FlagsHeld == 1
	})
	feed := in.display().Feed
	kinds := map[model.FeedKind]bool{}
	for _, event := range feed {
		kinds[event.Kind] = true
	}
	for _, kind := range []model.FeedKind{model.FeedPlayerRegistered, model.FeedFlagCaptured, model.FeedGameStarted} {
		if !kinds[kind] {
			t.Errorf("the feed has no %s event: %+v", kind, feed)
		}
	}
	eventually(t, "the WebSocket messages", func() bool {
		return display.saw(model.MsgFeedEvent) && display.saw(model.MsgGameUpdated) && player.saw(model.MsgFightResult)
	})
	var stats model.Stats
	in.call("GET", "/api/admin/stats", in.admin, nil, 200, &stats)
	if stats.Players != 1 {
		t.Errorf("the admin stats count %d players", stats.Players)
	}

	// Restart: everything stops, and the same database is opened again.
	in.close()
	again := openInstance(t, dbPath)

	restored := again.me(token)
	if restored.Profile.Username != "Ana" || restored.Profile.Score != score || len(restored.Profile.Flags) != 1 {
		t.Errorf("after a restart the player is %+v, want Ana with %d points and the flag", restored.Profile, score)
	}
	if restored.Game.Status != model.GameRunning {
		t.Errorf("after a restart the game is %q", restored.Game.Status)
	}
	if restored.Profile.NeedsEmail || restored.Profile.EmailStatus != model.EmailUnverified {
		t.Errorf("the email was lost: %+v", restored.Profile)
	}
	after := again.display()
	if len(after.Leaderboard) != 1 || after.Leaderboard[0].Score != score || len(after.Feed) == 0 {
		t.Errorf("after a restart the display has %+v, feed %d", after.Leaderboard, len(after.Feed))
	}
	again.call("GET", "/api/tablet", tablet.Token, nil, 200, nil)
	again.login()
	var config model.Config
	again.call("GET", "/api/admin/config", again.admin, nil, 200, &config)
	if config.Rounds.JoinWindowMs != 1000 || config.Combat.BossHealth != 10 {
		t.Errorf("the settings did not survive: %+v", config.Rounds)
	}
	var kept model.QuestionPool
	again.call("GET", "/api/admin/pools/pycharm", again.admin, nil, 200, &kept)
	if !strings.HasPrefix(kept.Questions[0].Prompt, "Replaced by the admin: ") {
		t.Errorf("the replaced pool was undone by the restart: %q", kept.Questions[0].Prompt)
	}
	var places model.AdminPOIList
	again.call("GET", "/api/admin/pois", again.admin, nil, 200, &places)
	if len(places.POIs) != 6 {
		t.Errorf("after a restart there are %d POIs, want 6", len(places.POIs))
	}
	// The name is still taken, and a wrong token is still refused.
	again.call("GET", "/api/me", "not-a-token", nil, 401, nil)
	again.call("POST", "/api/players", "",
		model.RegisterRequest{Username: "ana", Code: codeOf(t, *booth.BoothURL)}, 409, nil)
}

// A missing question folder is an error only while the database holds no pools.
func TestStartupNeedsPoolsFromFilesOrTheDatabase(t *testing.T) {
	config, err := api.LoadConfig(func(name string) string {
		return map[string]string{"QUESTIONS_DIR": filepath.Join(t.TempDir(), "missing")}[name]
	})
	if err != nil {
		t.Fatal(err)
	}
	st, err := store.OpenMemory()
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	if _, err := newApp(t.Context(), config, st, options{}); err == nil {
		t.Fatal("a new game started without any question pool")
	}

	pools, err := quiz.LoadPools(os.DirFS("../../data/questions"))
	if err != nil {
		t.Fatal(err)
	}
	if err := st.Save(t.Context(), model.State{Pools: pools}); err != nil {
		t.Fatal(err)
	}
	started, err := newApp(t.Context(), config, st, options{})
	if err != nil {
		t.Fatalf("a game saved with its pools did not start without the files: %v", err)
	}
	if err := started.Close(t.Context()); err != nil {
		t.Fatal(err)
	}
}

// Settings that cannot be used stop the server instead of being replaced.
func TestStartupRefusesSavedSettingsThatAreInvalid(t *testing.T) {
	config, _ := api.LoadConfig(func(name string) string {
		return map[string]string{"QUESTIONS_DIR": "../../data/questions"}[name]
	})
	st, err := store.OpenMemory()
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	broken := model.DefaultConfig()
	broken.Rounds.JoinWindowMs = -1
	if err := st.Save(t.Context(), model.State{Config: broken}); err != nil {
		t.Fatal(err)
	}
	if _, err := newApp(t.Context(), config, st, options{}); err == nil {
		t.Fatal("the game started with invalid saved settings")
	}
}
