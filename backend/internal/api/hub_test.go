package api

import (
	"context"
	"encoding/json/jsontext"
	"encoding/json/v2"
	"slices"
	"testing"
	"time"

	"BoothBait/internal/model"
)

// message is an Envelope as a client reads it.
type message struct {
	Type model.MessageType `json:"type"`
	At   model.UnixMs      `json:"at"`
	Data jsontext.Value    `json:"data"`
}

// connect adds a client that has said who it is.
func connect(t *testing.T, hub *Hub, role model.Role, id string) *client {
	t.Helper()
	c, ok := hub.add()
	if !ok {
		t.Fatal("the hub refused a client")
	}
	hub.join(c, role, id)
	return c
}

// queued empties a client's queue and names its entries.
func queued(t *testing.T, c *client) (entries []string) {
	t.Helper()
	for {
		select {
		case entry := <-c.queue:
			if entry.snapshot {
				entries = append(entries, "snapshot")
				continue
			}
			var m message
			if err := json.Unmarshal(entry.data, &m); err != nil {
				t.Fatalf("decoding %s: %v", entry.data, err)
			}
			if m.At == 0 {
				t.Errorf("%s has no time", entry.data)
			}
			entries = append(entries, string(m.Type))
		default:
			return entries
		}
	}
}

// stopCode is the close code a client was stopped with, or 0.
func stopCode(c *client) int {
	select {
	case <-c.stopped:
		return c.closeCode
	default:
		return 0
	}
}

func TestHubTargets(t *testing.T) {
	hub := NewHub()
	clients := map[string]*client{
		"p1":      connect(t, hub, model.RolePlayer, "p1"),
		"p2":      connect(t, hub, model.RolePlayer, "p2"),
		"tablet":  connect(t, hub, model.RoleTablet, "p1"),
		"display": connect(t, hub, model.RoleDisplay, ""),
	}
	// A connection that has not said hello gets nothing.
	silent, _ := hub.add()
	clients["silent"] = silent
	everyone := []string{"display", "p1", "p2", "tablet"}

	tests := []struct {
		name string
		send func()
		to   []string
		want []string
	}{
		{"ToPlayer", func() { hub.ToPlayer("p1", model.FightResult{}) }, []string{"p1"}, []string{"fight.result"}},
		{"ToTablet", func() { hub.ToTablet("p1", model.TabletSnapshot{}) }, []string{"tablet"}, []string{"tablet.snapshot"}},
		{"ToDisplays", func() { hub.ToDisplays(model.FeedEvent{}) }, []string{"display"}, []string{"feed.event"}},
		{"ToAll", func() { hub.ToAll(model.Game{}) }, everyone, []string{"game.updated"}},
		{"RefreshPlayer", func() { hub.RefreshPlayer("p2") }, []string{"p2"}, []string{"snapshot"}},
		{"RefreshPlayers", hub.RefreshPlayers, []string{"p1", "p2"}, []string{"snapshot"}},
		{"RefreshTablet", func() { hub.RefreshTablet("p1") }, []string{"tablet"}, []string{"snapshot"}},
		{"RefreshTablets", hub.RefreshTablets, []string{"tablet"}, []string{"snapshot"}},
		{"RefreshDisplays", hub.RefreshDisplays, []string{"display"}, []string{"snapshot"}},
		{"Reset", func() { hub.Reset(model.ResetMap) }, everyone, []string{"game.reset", "snapshot"}},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			test.send()
			for name, c := range clients {
				var want []string
				if slices.Contains(test.to, name) {
					want = test.want
				}
				if got := queued(t, c); !slices.Equal(got, want) {
					t.Errorf("%s got %v, want %v", name, got, want)
				}
			}
		})
	}
}

func TestHubRevokes(t *testing.T) {
	hub := NewHub()
	player := connect(t, hub, model.RolePlayer, "p1")
	booth := connect(t, hub, model.RoleTablet, "booth")
	spot := connect(t, hub, model.RoleTablet, "spot")
	display := connect(t, hub, model.RoleDisplay, "")

	hub.RevokeTablet("booth")
	if stopCode(booth) != model.CloseUnauthorized || stopCode(spot) != 0 || stopCode(player) != 0 {
		t.Errorf("after RevokeTablet: booth %d, spot %d, player %d", stopCode(booth), stopCode(spot), stopCode(player))
	}
	hub.RevokePlayers()
	if stopCode(player) != model.CloseUnauthorized || stopCode(spot) != 0 || stopCode(display) != 0 {
		t.Errorf("after RevokePlayers: player %d, spot %d, display %d", stopCode(player), stopCode(spot), stopCode(display))
	}
}

func TestHubDropsSlowClientWithoutBlocking(t *testing.T) {
	hub := NewHub()
	slow := connect(t, hub, model.RolePlayer, "p1")

	for range queueSize {
		hub.ToPlayer("p1", model.Ping{})
	}
	if code := stopCode(slow); code != 0 {
		t.Fatalf("stopped with %d while its queue had room", code)
	}
	// Nothing reads the queue, so this would hang if publishing waited.
	hub.ToPlayer("p1", model.Ping{})

	if code := stopCode(slow); code != closeTryAgainLater {
		t.Errorf("stopped with %d, want %d", code, closeTryAgainLater)
	}
}

func TestHubClose(t *testing.T) {
	hub := NewHub()
	player := connect(t, hub, model.RolePlayer, "p1")
	silent, _ := hub.add()

	closed := make(chan struct{})
	go func() {
		hub.Close(t.Context())
		close(closed)
	}()
	for _, c := range []*client{player, silent} {
		<-c.stopped
		if c.closeCode != closeGoingAway {
			t.Errorf("stopped with %d, want %d", c.closeCode, closeGoingAway)
		}
	}
	select {
	case <-closed:
		t.Fatal("Close returned while connections were open")
	case <-time.After(20 * time.Millisecond):
	}
	hub.remove(player)
	hub.remove(silent)
	select {
	case <-closed:
	case <-time.After(5 * time.Second):
		t.Fatal("Close did not return")
	}

	if _, ok := hub.add(); ok {
		t.Error("a closed hub accepted a client")
	}
}

func TestHubCloseGivesUp(t *testing.T) {
	hub := NewHub()
	connect(t, hub, model.RolePlayer, "p1")
	ctx, cancel := context.WithCancel(t.Context())
	cancel()

	// The client never ends; Close must still return.
	hub.Close(ctx)
}
