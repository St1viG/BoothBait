// The files feed*.go keep the venue feed: the short messages the display shows,
// such as "Ana captured the PyCharm flag at Library". docs/features/display-and-admin.md
// describes the display.

package game

import (
	"fmt"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"BoothBait/internal/model"
)

// DefaultFeedSize is how many events a Feed keeps when its deps do not say. The
// display snapshot shows fewer (api.DisplayFeedLimit); the rest is for a restart.
const DefaultFeedSize = 100

// feedIDPrefix starts the id of every event the feed makes: e1, e2, ...
const feedIDPrefix = "e"

// startedKept is how many started rounds the feed remembers, to tell a player who
// left a running fight from one who left during the join window.
const startedKept = 256

// FeedDeps are what a Feed reads to write its messages. Venue and Names are
// optional: without them messages name a POI or boss by its id, and a player who
// died is not announced.
type FeedDeps struct {
	// Venue names POIs and their bosses. *venue.Venue is one.
	Venue Venue
	// Names knows the registered players. *player.Registry is one.
	Names Names
	// Status is the status of the game when the feed starts, which is the saved
	// game's, or "" for a new one. The feed announces the changes after it.
	Status model.GameStatus
	// Size is how many events the feed keeps. Zero means DefaultFeedSize.
	Size int
}

// displays is where a Feed sends each new event. The WebSocket hub is one.
type displays interface {
	ToDisplays(model.Payload)
}

// Feed keeps the latest events of the venue, newest last, in a ring of fixed
// size, and sends each new one to the displays as a feed.event message.
//
// Events come from the game in two ways. Wrap puts the feed between the game and
// its publisher, and turns what the game already announces into events:
//
//   - flag.captured (a POI with a new holder): flag_captured
//   - game.updated, when the status changed: game_started, game_paused,
//     game_resumed, game_ended
//   - game.reset: flags_reset for a flag reset and "reset map"; a wipe empties the
//     feed; a resume says nothing more, its game.updated has said it
//   - round.updated, when a round starts running: round_started
//   - the fight.result of a player who died or left a running fight: player_died,
//     player_left
//
// What the game does not announce is added by calling PlayerRegistered, or Add.
//
// A Feed is safe for concurrent use. Its methods call the hub and the change hook
// while holding its lock, so neither may call back into the Feed. It looks up
// POIs and players before taking the lock, and so may be called while the caller
// holds the lock of the rounds, as the publisher methods are.
type Feed struct {
	deps FeedDeps
	size int

	mu     sync.Mutex
	events []model.FeedEvent // oldest first
	next   int
	status model.GameStatus
	sink   displays
	// changed is told after every change, for saving.
	changed func()
	// started holds the rounds seen running, oldest first.
	started []model.RoundID
}

// NewFeed returns a feed that holds the saved events, oldest first, as Records
// returns them. A new game has none.
func NewFeed(deps FeedDeps, saved []model.FeedEvent) *Feed {
	size := deps.Size
	if size <= 0 {
		size = DefaultFeedSize
	}
	f := &Feed{deps: deps, size: size, status: deps.Status, next: 1}
	f.events = slices.Clone(saved[max(0, len(saved)-size):])
	for _, e := range f.events {
		if n, err := strconv.Atoi(strings.TrimPrefix(string(e.ID), feedIDPrefix)); err == nil && n >= f.next {
			f.next = n + 1
		}
	}
	return f
}

// SetChanged sets the function told after each new event or a clear, to save the
// feed. It may not call the Feed.
func (f *Feed) SetChanged(fn func()) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.changed = fn
}

// Add records an event, and sends it to the displays once Wrap has been called.
// The feed gives it an id, and the time now if it has none. It returns the event
// as kept.
func (f *Feed) Add(event model.FeedEvent) model.FeedEvent {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.add(event)
}

func (f *Feed) add(event model.FeedEvent) model.FeedEvent {
	if event.ID == "" {
		event.ID = model.EventID(feedIDPrefix + strconv.Itoa(f.next))
		f.next++
	}
	if event.At == 0 {
		event.At = model.ToUnixMs(time.Now())
	}
	f.events = append(f.events, event)
	if over := len(f.events) - f.size; over > 0 {
		f.events = slices.Delete(f.events, 0, over)
	}
	if f.sink != nil {
		f.sink.ToDisplays(event)
	}
	f.notify()
	return event
}

func (f *Feed) notify() {
	if f.changed != nil {
		f.changed()
	}
}

// Recent returns the latest n events, newest first. A zero or negative n returns
// all that are kept. The slice is the caller's.
func (f *Feed) Recent(n int) []model.FeedEvent {
	f.mu.Lock()
	defer f.mu.Unlock()
	count := len(f.events)
	if n > 0 {
		count = min(n, count)
	}
	recent := make([]model.FeedEvent, 0, count)
	for i := len(f.events) - 1; i >= len(f.events)-count; i-- {
		recent = append(recent, f.events[i])
	}
	return recent
}

// Records returns the events to save, oldest first, as model.State.Feed.
func (f *Feed) Records() []model.FeedEvent {
	f.mu.Lock()
	defer f.mu.Unlock()
	return slices.Clone(f.events)
}

// Clear forgets every event, for a wiped game. Ids go on counting.
func (f *Feed) Clear() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.clear()
}

func (f *Feed) clear() {
	f.events = nil
	f.started = nil
	f.notify()
}

// PlayerRegistered records that a player has registered. The game does not
// announce it, so whoever registers players calls this, after the registration.
func (f *Feed) PlayerRegistered(username string) {
	f.Add(model.FeedEvent{
		Kind:     model.FeedPlayerRegistered,
		Message:  username + " joined the game",
		Username: &username,
	})
}

// Wrap returns the publisher that the game, and its Clock, should use in place of
// inner: it passes everything on to inner, in order, and then records what it
// announces. The feed sends its own events through inner too.
func (f *Feed) Wrap(inner ClockPublisher) ClockPublisher {
	f.mu.Lock()
	f.sink = inner
	f.mu.Unlock()
	return &feedPublisher{ClockPublisher: inner, feed: f}
}

// feedPublisher is a ClockPublisher that feeds a Feed.
type feedPublisher struct {
	ClockPublisher
	feed *Feed
}

func (p *feedPublisher) ToAll(payload model.Payload) {
	p.ClockPublisher.ToAll(payload)
	switch message := payload.(type) {
	case model.POI:
		p.feed.captured(message)
	case model.Game:
		p.feed.gameUpdated(message)
	}
}

func (p *feedPublisher) ToDisplays(payload model.Payload) {
	p.ClockPublisher.ToDisplays(payload)
	if round, ok := payload.(model.Round); ok {
		p.feed.roundUpdated(round)
	}
}

func (p *feedPublisher) ToPlayer(player model.PlayerID, payload model.Payload) {
	p.ClockPublisher.ToPlayer(player, payload)
	if result, ok := payload.(model.FightResult); ok {
		p.feed.fightEnded(player, result)
	}
}

func (p *feedPublisher) Reset(kind model.ResetKind) {
	// The event goes first, so that the snapshot that follows the reset has it.
	p.feed.reset(kind)
	p.ClockPublisher.Reset(kind)
}

// captured records a flag that has changed hands. A POI is announced to everyone
// only for that.
func (f *Feed) captured(poi model.POI) {
	if poi.Holder == nil {
		return
	}
	// The message names the boss and the spot, so two spots with the same boss
	// do not read the same.
	message := fmt.Sprintf("%s captured the %s flag", poi.Holder.Username, poi.Name)
	if poi.Boss != nil && poi.Boss.Name != poi.Name {
		message = fmt.Sprintf("%s captured the %s flag at %s", poi.Holder.Username, poi.Boss.Name, poi.Name)
	}
	poiID, username := poi.ID, poi.Holder.Username
	f.Add(model.FeedEvent{
		Kind:     model.FeedFlagCaptured,
		Message:  message,
		POIID:    &poiID,
		Username: &username,
	})
}

// gameUpdated records a change of the status of the game. A change of the
// schedule alone is not news.
func (f *Feed) gameUpdated(game model.Game) {
	f.mu.Lock()
	defer f.mu.Unlock()
	before := f.status
	f.status = game.Status
	if before == game.Status {
		return
	}
	var kind model.FeedKind
	var message string
	switch game.Status {
	case model.GameRunning:
		if before == "" || before == model.GameNotStarted {
			kind, message = model.FeedGameStarted, "The game has started"
		} else {
			kind, message = model.FeedGameResumed, "The game is on again"
		}
	case model.GamePaused:
		kind, message = model.FeedGamePaused, "The game is paused"
		if game.PauseKind != nil && *game.PauseKind == model.PauseScheduled {
			message = "A time of peace has begun"
		}
	case model.GameEnded:
		kind, message = model.FeedGameEnded, "The game is over"
	default:
		return // a wiped game: reset says it
	}
	f.add(model.FeedEvent{Kind: kind, Message: message})
}

// reset records a reset of the map, and forgets everything on a wipe.
func (f *Feed) reset(kind model.ResetKind) {
	f.mu.Lock()
	defer f.mu.Unlock()
	switch kind {
	case model.ResetFlags:
		f.add(model.FeedEvent{Kind: model.FeedFlagsReset, Message: "All flags were reset"})
	case model.ResetMap:
		f.add(model.FeedEvent{Kind: model.FeedFlagsReset, Message: "The map was cleared by the staff"})
	case model.ResetWipe:
		f.clear()
	}
}

// roundUpdated records a round that has just started running. It remembers the
// round, and forgets it again only to keep a bounded list.
func (f *Feed) roundUpdated(round model.Round) {
	if round.Status != model.RoundRunning {
		return
	}
	f.mu.Lock()
	seen := slices.Contains(f.started, round.ID)
	if !seen {
		f.started = append(f.started, round.ID)
		if over := len(f.started) - startedKept; over > 0 {
			f.started = slices.Delete(f.started, 0, over)
		}
	}
	f.mu.Unlock()
	if seen {
		return
	}

	where, boss := f.where(round.POIID, round.BossID)
	names := make([]string, len(round.Fighters))
	for i, fighter := range round.Fighters {
		names[i] = fighter.Username
	}
	poiID := round.POIID
	event := model.FeedEvent{
		Kind:    model.FeedRoundStarted,
		Message: fmt.Sprintf("%s started a fight against %s at %s", joinNames(names), boss, where),
		POIID:   &poiID,
	}
	if len(names) == 1 {
		event.Username = &names[0]
	}
	f.Add(event)
}

// fightEnded records a player who died or left a fight that was running. Whoever
// left during the join window never fought.
func (f *Feed) fightEnded(player model.PlayerID, result model.FightResult) {
	if result.Outcome != model.OutcomeDied && result.Outcome != model.OutcomeLeft {
		return
	}
	if f.deps.Names == nil {
		return
	}
	name, ok := f.deps.Names.Username(player)
	if !ok {
		return
	}
	f.mu.Lock()
	ran := slices.Contains(f.started, result.RoundID)
	f.mu.Unlock()
	if !ran {
		return
	}

	where, boss := f.where(result.POIID, result.BossID)
	poiID := result.POIID
	event := model.FeedEvent{POIID: &poiID, Username: &name}
	if result.Outcome == model.OutcomeDied {
		event.Kind = model.FeedPlayerDied
		event.Message = fmt.Sprintf("%s was beaten by %s at %s", name, boss, where)
	} else {
		event.Kind = model.FeedPlayerLeft
		event.Message = fmt.Sprintf("%s left the fight at %s", name, where)
	}
	f.Add(event)
}

// where names a POI and its boss, or falls back to their ids.
func (f *Feed) where(id model.POIID, bossID model.BossID) (poi, boss string) {
	poi, boss = string(id), string(bossID)
	if f.deps.Venue == nil {
		return poi, boss
	}
	if found, ok := f.deps.Venue.POI(id); ok {
		poi = found.Name
		if found.Boss != nil {
			boss = found.Boss.Name
		}
	}
	return poi, boss
}

// joinNames writes "Ana", "Ana and Bo" or "Ana, Bo and Cy".
func joinNames(names []string) string {
	switch len(names) {
	case 0:
		return "Nobody"
	case 1:
		return names[0]
	}
	return strings.Join(names[:len(names)-1], ", ") + " and " + names[len(names)-1]
}
