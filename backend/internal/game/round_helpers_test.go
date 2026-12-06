package game

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"sync"
	"testing"
	"testing/synctest"
	"time"

	"BoothBait/internal/model"
	"BoothBait/internal/quiz"
)

// The rounds of these tests run on the fake clock of a synctest bubble, with the
// default settings: a 15 second join window, 8 seconds a question, 100 player and
// 130 boss health, 100 points for a capture and 50 off for dying.
const (
	joinWindow   = 15 * time.Second
	questionTime = 8 * time.Second
	cooldown     = 15 * time.Minute
	// pace is how long a player of kill and die thinks about each question.
	pace = 100 * time.Millisecond
)

// world is a running game around Rounds, with fakes for the parts it asks.
type world struct {
	t        *testing.T
	rounds   *Rounds
	venue    fakeVenue
	gate     *fakeGate
	names    *fakeNames
	settings *fakeSettings
	wire     *wire
}

// inWorld runs a test with a new world, in a bubble where time passes only when
// everything waits.
func inWorld(t *testing.T, test func(t *testing.T, w *world)) {
	t.Helper()
	synctest.Test(t, func(t *testing.T) { test(t, newWorld(t)) })
}

func newWorld(t *testing.T) *world {
	t.Helper()
	library, err := quiz.NewLibrary([]model.QuestionPool{roundPool("clion"), roundPool("pycharm")})
	if err != nil {
		t.Fatalf("NewLibrary() = %v", err)
	}
	clion := &model.Boss{ID: "clion", Name: "CLion"}
	pycharm := &model.Boss{ID: "pycharm", Name: "PyCharm"}
	w := &world{
		t: t,
		venue: fakeVenue{
			"booth": {ID: "booth", Name: "Our booth", Kind: model.POIBooth, Boss: clion},
			"lib":   {ID: "lib", Name: "Library", Kind: model.POISpot, Boss: clion, Capturable: true, MapX: 0.25, MapY: 0.75},
			"hall":  {ID: "hall", Name: "Hall", Kind: model.POISpot, Boss: pycharm, Capturable: true},
			"bare":  {ID: "bare", Name: "No boss", Kind: model.POISpot, Capturable: true},
			"mute":  {ID: "mute", Name: "No questions", Kind: model.POISpot, Boss: &model.Boss{ID: "webstorm", Name: "WebStorm"}},
		},
		gate:     &fakeGate{},
		names:    &fakeNames{names: map[model.PlayerID]string{}},
		settings: &fakeSettings{config: model.DefaultConfig()},
		wire:     &wire{},
	}
	for _, name := range []string{"Ana", "Bo", "Cy", "Dee", "Eve", "Fay"} {
		w.names.names[model.PlayerID(strings.ToLower(name))] = name
	}
	w.rounds = NewRounds(RoundDeps{
		Codes:     fakeCodes{},
		Venue:     w.venue,
		Names:     w.names,
		Gate:      w.gate,
		Settings:  w.settings,
		Questions: library,
		Publisher: w.wire,
	}, NewLedger(nil, nil, nil), nil)
	t.Cleanup(w.rounds.Close)
	return w
}

// roundPool is a pool whose questions show their right choice: the prompt is the
// id, and the right choice is "right " followed by it.
func roundPool(boss model.BossID) model.QuestionPool {
	pool := model.QuestionPool{BossID: boss, BossName: string(boss)}
	for difficulty := model.MinDifficulty; difficulty <= model.MaxDifficulty; difficulty++ {
		for number := range 5 {
			id := fmt.Sprintf("%s-%d-%d", boss, difficulty, number)
			pool.Questions = append(pool.Questions, model.PoolQuestion{
				ID:         model.QuestionID(id),
				Difficulty: difficulty,
				Prompt:     id,
				Answer:     "right " + id,
				Wrong:      []string{"first wrong " + id, "second wrong " + id},
			})
		}
	}
	return pool
}

// pass lets time go by and waits for what it set off.
func (w *world) pass(d time.Duration) {
	time.Sleep(d)
	synctest.Wait()
}

func (w *world) scan(player model.PlayerID, poi model.POIID) model.ScanResult {
	w.t.Helper()
	result, err := w.rounds.Scan(context.Background(), &player, "code:"+string(poi))
	if err != nil {
		w.t.Fatalf("%s scanning %s: %v", player, poi, err)
	}
	return result
}

// join scans a POI and expects to be let in.
func (w *world) join(player model.PlayerID, poi model.POIID) model.Round {
	w.t.Helper()
	result := w.scan(player, poi)
	if result.Outcome != model.ScanJoined || result.Round == nil {
		w.t.Fatalf("%s scanning %s: %s, want joined", player, poi, result.Outcome)
	}
	return *result.Round
}

// fight joins the players to a round at a POI and ends the join window.
func (w *world) fight(poi model.POIID, players ...model.PlayerID) model.Round {
	w.t.Helper()
	var round model.Round
	for _, player := range players {
		round = w.join(player, poi)
	}
	w.pass(joinWindow)
	return round
}

// current is the round a player is in and the question they have open.
func (w *world) current(player model.PlayerID) (model.Round, model.Question) {
	w.t.Helper()
	round, question, _ := w.rounds.Player(player)
	if round == nil || question == nil {
		w.t.Fatalf("%s has no open question", player)
	}
	return *round, *question
}

// choice is the index of a right or a wrong answer to a question.
func (w *world) choice(question model.Question, right bool) int {
	w.t.Helper()
	index := slices.Index(question.Choices, "right "+question.Prompt)
	if index < 0 {
		w.t.Fatalf("question %q has no right choice among %q", question.Prompt, question.Choices)
	}
	if !right {
		return (index + 1) % len(question.Choices)
	}
	return index
}

func (w *world) answer(player model.PlayerID, right bool) model.AnswerResult {
	w.t.Helper()
	round, question := w.current(player)
	request := model.AnswerRequest{Seq: question.Seq, Choice: w.choice(question, right)}
	result, err := w.rounds.Answer(context.Background(), player, round.ID, request)
	if err != nil {
		w.t.Fatalf("%s answering question %d: %v", player, question.Seq, err)
	}
	return result
}

// hit answers correctly the given number of times, at the usual pace.
func (w *world) hit(player model.PlayerID, times int) {
	w.t.Helper()
	for range times {
		w.pass(pace)
		w.answer(player, true)
	}
}

// killingChain is how many correct answers in a row kill a boss, when no damage
// has grown yet: 15, 15, 25, 25, 25 and a last blow of 25, a 35 cut short.
const killingChain = 6

// kill answers correctly until the player has won.
func (w *world) kill(player model.PlayerID) model.FightResult {
	w.t.Helper()
	w.hit(player, killingChain)
	return w.lastResult(player, model.OutcomeWon)
}

// die answers wrongly until the boss has killed the player: five times.
func (w *world) die(player model.PlayerID) model.FightResult {
	w.t.Helper()
	for range 5 {
		w.pass(pace)
		w.answer(player, false)
	}
	return w.lastResult(player, model.OutcomeDied)
}

func (w *world) leave(player model.PlayerID) model.FightResult {
	w.t.Helper()
	round, _, _ := w.rounds.Player(player)
	if round == nil {
		w.t.Fatalf("%s is in no round", player)
	}
	result, err := w.rounds.Leave(context.Background(), player, round.ID)
	if err != nil {
		w.t.Fatalf("%s leaving: %v", player, err)
	}
	return result
}

// lastResult is how a player's latest fight ended, which has to be as expected.
func (w *world) lastResult(player model.PlayerID, outcome model.FightOutcome) model.FightResult {
	w.t.Helper()
	_, _, last := w.rounds.Player(player)
	if last == nil || last.Outcome != outcome {
		w.t.Fatalf("latest fight of %s = %+v, want outcome %s", player, last, outcome)
	}
	return *last
}

func (w *world) score(player model.PlayerID) (score int) {
	w.rounds.WithLedger(func(l *Ledger) { score = l.Score(player) })
	return score
}

// wantCode checks that err is the API error with a code.
func wantCode(t *testing.T, what string, err error, code model.ErrorCode) {
	t.Helper()
	var apiError model.APIError
	if !errors.As(err, &apiError) || apiError.Code != code {
		t.Errorf("%s: error %v, want code %s", what, err, code)
	}
}

type fakeVenue map[model.POIID]model.POI

func (v fakeVenue) POI(id model.POIID) (model.POI, bool) {
	poi, ok := v[id]
	return poi, ok
}

// fakeCodes takes "code:<poi>" for the current code of a POI and "old:<poi>" for
// one that has changed since.
type fakeCodes struct{}

func (fakeCodes) POI(code string, _ time.Time) (model.POIID, error) {
	if poi, ok := strings.CutPrefix(code, "code:"); ok {
		return model.POIID(poi), nil
	}
	if strings.HasPrefix(code, "old:") {
		return "", model.APIError{Code: model.ErrCodeExpired, Message: "scan again"}
	}
	return "", model.APIError{Code: model.ErrInvalidCode, Message: "not a code"}
}

// fakeGate refuses every scan with outcome, unless that is empty.
type fakeGate struct {
	outcome model.ScanOutcome
	retryAt *model.UnixMs
}

func (g *fakeGate) Refusal(time.Time) (model.ScanOutcome, *model.UnixMs, bool) {
	return g.outcome, g.retryAt, g.outcome != ""
}

type fakeNames struct{ names map[model.PlayerID]string }

func (n *fakeNames) Username(id model.PlayerID) (string, bool) {
	name, ok := n.names[id]
	return name, ok
}

type fakeSettings struct{ config model.Config }

func (s *fakeSettings) Config() model.Config { return s.config }

// sent is one thing Rounds told the clients.
type sent struct {
	// to is "player:<id>", "displays", "all", or what is to be refreshed.
	to      string
	payload model.Payload
}

func (s sent) String() string {
	if s.payload == nil {
		return s.to
	}
	return s.to + " " + string(s.payload.MessageType())
}

// wire collects what Rounds publishes. The timer publishes from its own
// goroutine.
type wire struct {
	mu   sync.Mutex
	sent []sent
}

func (w *wire) add(to string, payload model.Payload) {
	w.mu.Lock()
	defer w.mu.Unlock()
	w.sent = append(w.sent, sent{to, payload})
}

func (w *wire) ToPlayer(player model.PlayerID, payload model.Payload) {
	w.add("player:"+string(player), payload)
}
func (w *wire) ToDisplays(payload model.Payload) { w.add("displays", payload) }
func (w *wire) ToAll(payload model.Payload)      { w.add("all", payload) }
func (w *wire) RefreshPlayer(player model.PlayerID) {
	w.add("refresh player:"+string(player), nil)
}
func (w *wire) RefreshTablet(poi model.POIID) { w.add("refresh tablet:"+string(poi), nil) }
func (w *wire) RefreshDisplays()              { w.add("refresh displays", nil) }

// take returns what was published since the last take.
func (w *wire) take() []sent {
	w.mu.Lock()
	defer w.mu.Unlock()
	taken := w.sent
	w.sent = nil
	return taken
}

// lines renders messages one a line, keeping those to the given receivers, or all
// without any.
func lines(messages []sent, receivers ...string) []string {
	var rendered []string
	for _, message := range messages {
		if len(receivers) == 0 || slices.Contains(receivers, message.to) {
			rendered = append(rendered, message.String())
		}
	}
	return rendered
}

// payloads returns the messages of one type that went to a receiver.
func payloads[T model.Payload](messages []sent, to string) []T {
	var found []T
	for _, message := range messages {
		if payload, ok := message.payload.(T); ok && message.to == to {
			found = append(found, payload)
		}
	}
	return found
}
