package api

import (
	"context"
	"encoding/json/v2"
	"log"
	"sync"
	"time"

	"BoothBait/internal/model"
)

// Standard WebSocket close codes the hub uses besides those of the contract.
const (
	closeGoingAway     = 1001
	closeTryAgainLater = 1013
)

// queueSize is how many messages can wait for one connection, far more than a
// working client ever falls behind.
const queueSize = 256

// Hub holds the WebSocket connections and sends them messages. The game publishes
// through it after applying a change, in the order of the changes. No method
// waits for a client or calls back into the caller, so publishing while holding a
// lock is safe.
type Hub struct {
	mu      sync.Mutex
	clients map[*client]struct{}
	closed  bool
	// open counts the connections that have not ended.
	open sync.WaitGroup
}

// NewHub returns a hub without connections.
func NewHub() *Hub {
	return &Hub{clients: map[*client]struct{}{}}
}

// ToPlayer sends a message to a player.
func (h *Hub) ToPlayer(player model.PlayerID, payload model.Payload) {
	h.publish(isPlayer(player), payload)
}

// ToTablet sends a message to the tablet of a POI.
func (h *Hub) ToTablet(poi model.POIID, payload model.Payload) {
	h.publish(isTablet(poi), payload)
}

// ToDisplays sends a message to every venue display.
func (h *Hub) ToDisplays(payload model.Payload) {
	h.publish(hasRole(model.RoleDisplay), payload)
}

// ToAll sends a message to every client.
func (h *Hub) ToAll(payload model.Payload) {
	h.publish(anyone, payload)
}

// RefreshPlayer sends a player a new snapshot.
func (h *Hub) RefreshPlayer(player model.PlayerID) {
	h.refresh(isPlayer(player))
}

// RefreshPlayers sends every player a new snapshot.
func (h *Hub) RefreshPlayers() {
	h.refresh(hasRole(model.RolePlayer))
}

// RefreshTablet sends the tablet of a POI a new snapshot, for example when its QR
// code changes.
func (h *Hub) RefreshTablet(poi model.POIID) {
	h.refresh(isTablet(poi))
}

// RefreshTablets sends every tablet a new snapshot.
func (h *Hub) RefreshTablets() {
	h.refresh(hasRole(model.RoleTablet))
}

// RefreshDisplays sends every venue display a new snapshot.
func (h *Hub) RefreshDisplays() {
	h.refresh(hasRole(model.RoleDisplay))
}

// Reset tells every client that flags or cooldowns were cleared, and then sends
// each a new snapshot.
func (h *Hub) Reset(kind model.ResetKind) {
	data, ok := encode(model.GameReset{Kind: kind})
	if !ok {
		return
	}
	h.each(anyone, func(c *client) {
		c.push(outgoing{data: data})
		c.push(outgoing{snapshot: true})
	})
}

// RevokePlayers disconnects every player, whose tokens are no longer valid after
// a wipe.
func (h *Hub) RevokePlayers() {
	h.revoke(hasRole(model.RolePlayer))
}

// RevokeTablet disconnects the tablets of a POI, whose token is no longer valid.
func (h *Hub) RevokeTablet(poi model.POIID) {
	h.revoke(isTablet(poi))
}

// Close disconnects every client, refuses new ones, and waits until the
// connections have ended or ctx is done.
func (h *Hub) Close(ctx context.Context) {
	h.mu.Lock()
	h.closed = true
	for c := range h.clients {
		c.close(closeGoingAway, "the server is shutting down")
	}
	h.mu.Unlock()

	ended := make(chan struct{})
	go func() {
		h.open.Wait()
		close(ended)
	}()
	select {
	case <-ended:
	case <-ctx.Done():
	}
}

// add registers a new connection, which gets no messages until it joins. It
// reports false once the hub is closed.
func (h *Hub) add() (*client, bool) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.closed {
		return nil, false
	}
	c := &client{queue: make(chan outgoing, queueSize), stopped: make(chan struct{})}
	h.clients[c] = struct{}{}
	h.open.Add(1)
	return c, true
}

// join says who a connection is. From now on it gets that client's messages.
func (h *Hub) join(c *client, role model.Role, id string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	c.role, c.id = role, id
}

// remove forgets a connection that has ended. It is called once for every client
// that add returned.
func (h *Hub) remove(c *client) {
	h.mu.Lock()
	delete(h.clients, c)
	h.mu.Unlock()
	h.open.Done()
}

// each calls do for every joined client that matches. It holds the lock, so do
// must not block.
func (h *Hub) each(match func(*client) bool, do func(*client)) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for c := range h.clients {
		if c.role != "" && match(c) {
			do(c)
		}
	}
}

func (h *Hub) publish(match func(*client) bool, payload model.Payload) {
	data, ok := encode(payload)
	if !ok {
		return
	}
	h.each(match, func(c *client) { c.push(outgoing{data: data}) })
}

func (h *Hub) refresh(match func(*client) bool) {
	h.each(match, func(c *client) { c.push(outgoing{snapshot: true}) })
}

func (h *Hub) revoke(match func(*client) bool) {
	h.each(match, func(c *client) { c.close(model.CloseUnauthorized, "the token is no longer valid") })
}

// encode wraps a payload in its envelope, stamped now. Messages are encoded when
// they are published, so that later changes to the value do not reach them.
func encode(payload model.Payload) ([]byte, bool) {
	data, err := json.Marshal(model.NewMessage(model.ToUnixMs(time.Now()), payload))
	if err != nil {
		log.Printf("encoding a %s message: %v", payload.MessageType(), err)
		return nil, false
	}
	return data, true
}

// client is one connection as the hub sees it.
type client struct {
	// role and id say who it is, once it has joined: id is the player or the POI,
	// and empty for a display. Hub.mu guards them.
	role model.Role
	id   string
	// queue holds what the connection still has to send, oldest first.
	queue chan outgoing

	// stopped is closed when the connection has to end. closeCode and closeReason
	// are set before that.
	stopped     chan struct{}
	stopOnce    sync.Once
	closeCode   int
	closeReason string
}

// outgoing is one entry of a client's queue.
type outgoing struct {
	data []byte
	// snapshot asks for a new snapshot, built when its turn comes, instead of data.
	snapshot bool
}

// push queues an entry. A client with a full queue is closed rather than waited
// for; it reconnects and gets a fresh snapshot.
func (c *client) push(entry outgoing) {
	select {
	case c.queue <- entry:
	default:
		c.close(closeTryAgainLater, "too far behind; reconnect")
	}
}

// close asks the connection to end. Only the first call counts.
func (c *client) close(code int, reason string) {
	c.stopOnce.Do(func() {
		c.closeCode, c.closeReason = code, reason
		close(c.stopped)
	})
}

func (c *client) isStopped() bool {
	select {
	case <-c.stopped:
		return true
	default:
		return false
	}
}

func anyone(*client) bool { return true }

func hasRole(role model.Role) func(*client) bool {
	return func(c *client) bool { return c.role == role }
}

func isPlayer(player model.PlayerID) func(*client) bool {
	return func(c *client) bool { return c.role == model.RolePlayer && c.id == string(player) }
}

func isTablet(poi model.POIID) func(*client) bool {
	return func(c *client) bool { return c.role == model.RoleTablet && c.id == string(poi) }
}
