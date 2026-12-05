package model

import "time"

// The WebSocket carries updates from the server only; players act through the
// HTTP API. The client's one message is a Hello.
const (
	// HelloTimeout is how long a client has to send its Hello.
	HelloTimeout = 5 * time.Second
	// PingInterval is how often the server sends a ping.
	PingInterval = 10 * time.Second
)

// Close codes of the WebSocket.
const (
	// CloseBadHello means the first message was missing or malformed.
	CloseBadHello = 4400
	// CloseUnauthorized means the token is not valid. The client drops it.
	CloseUnauthorized = 4401
)

// MessageType names a WebSocket message.
type MessageType string

const (
	MsgHello           MessageType = "hello"
	MsgPlayerSnapshot  MessageType = "player.snapshot"
	MsgTabletSnapshot  MessageType = "tablet.snapshot"
	MsgDisplaySnapshot MessageType = "display.snapshot"
	MsgRoundUpdated    MessageType = "round.updated"
	MsgQuestion        MessageType = "question"
	MsgAnswerResult    MessageType = "answer.result"
	MsgFightResult     MessageType = "fight.result"
	MsgFlagCaptured    MessageType = "flag.captured"
	MsgFeedEvent       MessageType = "feed.event"
	MsgGameUpdated     MessageType = "game.updated"
	MsgGameReset       MessageType = "game.reset"
	MsgPing            MessageType = "ping"
)

// Role is what a WebSocket client is.
type Role string

const (
	RolePlayer  Role = "player"
	RoleTablet  Role = "tablet"
	RoleDisplay Role = "display"
)

// Hello is the first message of a client.
type Hello struct {
	// Type is always hello.
	Type MessageType `json:"type"`
	Role Role        `json:"role"`
	// Token is the player or tablet token. The display sends null.
	Token *string `json:"token"`
}

// Payload is the data of a message the server sends. Its type fixes the type of
// the message.
type Payload interface {
	MessageType() MessageType
}

// Envelope wraps every message the server sends.
type Envelope struct {
	Type MessageType `json:"type"`
	// At is the server's time when it sent the message.
	At   UnixMs  `json:"at"`
	Data Payload `json:"data"`
}

// NewMessage wraps a payload in an envelope of the matching type.
func NewMessage(at UnixMs, data Payload) Envelope {
	return Envelope{Type: data.MessageType(), At: at, Data: data}
}

// ResetKind says why flags or cooldowns were just cleared.
type ResetKind string

const (
	ResetFlags  ResetKind = "flag_reset"
	ResetResume ResetKind = "resume"
	ResetMap    ResetKind = "reset_map"
	ResetWipe   ResetKind = "wipe"
)

// GameReset announces a fresh map. A new snapshot follows it.
type GameReset struct {
	Kind ResetKind `json:"kind"`
}

// Ping shows that the connection is alive.
type Ping struct{}

func (PlayerSnapshot) MessageType() MessageType  { return MsgPlayerSnapshot }
func (TabletSnapshot) MessageType() MessageType  { return MsgTabletSnapshot }
func (DisplaySnapshot) MessageType() MessageType { return MsgDisplaySnapshot }
func (Round) MessageType() MessageType           { return MsgRoundUpdated }
func (RoundQuestion) MessageType() MessageType   { return MsgQuestion }
func (AnswerResult) MessageType() MessageType    { return MsgAnswerResult }
func (FightResult) MessageType() MessageType     { return MsgFightResult }
func (POI) MessageType() MessageType             { return MsgFlagCaptured }
func (FeedEvent) MessageType() MessageType       { return MsgFeedEvent }
func (Game) MessageType() MessageType            { return MsgGameUpdated }
func (GameReset) MessageType() MessageType       { return MsgGameReset }
func (Ping) MessageType() MessageType            { return MsgPing }

// serverPayloads holds one value of every payload.
var serverPayloads = []Payload{
	PlayerSnapshot{},
	TabletSnapshot{},
	DisplaySnapshot{},
	Round{},
	RoundQuestion{},
	AnswerResult{},
	FightResult{},
	POI{},
	FeedEvent{},
	Game{},
	GameReset{},
	Ping{},
}
