package model

import (
	"encoding/json/v2"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
)

// The frontend's dev server forwards only /api to the backend.
func TestRoutes(t *testing.T) {
	mux := http.NewServeMux()
	for _, route := range Routes {
		// HandleFunc panics on a malformed or conflicting pattern.
		mux.HandleFunc(route, func(http.ResponseWriter, *http.Request) {})
		if _, path, ok := strings.Cut(route, " "); !ok || !strings.HasPrefix(path, "/api/") {
			t.Errorf("route %q is not a method and a path under /api/", route)
		}
	}
	request := httptest.NewRequest(http.MethodPost, "/api/rounds/r1/answer", nil)
	if _, pattern := mux.Handler(request); pattern != RouteAnswer {
		t.Errorf("answering matched %q, want %q", pattern, RouteAnswer)
	}

	count := 0
	for name := range readModelSource(t).constants {
		if strings.HasPrefix(name, "Route") {
			count++
		}
	}
	if count != len(Routes) {
		t.Errorf("there are %d Route constants but %d Routes", count, len(Routes))
	}
}

func TestErrorCodeStatus(t *testing.T) {
	codes := readModelSource(t).enums["ErrorCode"]
	if len(codes) == 0 {
		t.Fatal("found no error codes")
	}
	for _, code := range codes {
		if _, ok := errorStatuses[ErrorCode(code)]; !ok {
			t.Errorf("error code %q has no status", code)
		}
		if status := ErrorCode(code).Status(); status < 400 {
			t.Errorf("error code %q has status %d, want an error status", code, status)
		}
	}
	if len(errorStatuses) != len(codes) {
		t.Errorf("there are %d statuses for %d error codes", len(errorStatuses), len(codes))
	}
	if got := ErrorCode("nonsense").Status(); got != http.StatusInternalServerError {
		t.Errorf("unknown code has status %d, want 500", got)
	}
}

func TestAPIError(t *testing.T) {
	var err error = APIError{Code: ErrUsernameTaken, Message: "pick another"}
	if got, want := err.Error(), "username_taken: pick another"; got != want {
		t.Errorf("Error() = %q, want %q", got, want)
	}
}

func TestEveryServerMessageHasOnePayload(t *testing.T) {
	var sent []string
	for _, payload := range serverPayloads {
		sent = append(sent, string(payload.MessageType()))
	}
	for _, message := range readModelSource(t).enums["MessageType"] {
		count := 0
		for _, other := range sent {
			if other == message {
				count++
			}
		}
		want := 1
		if message == string(MsgHello) {
			want = 0
		}
		if count != want {
			t.Errorf("message %q has %d payloads, want %d", message, count, want)
		}
	}
	slices.Sort(sent)
	if len(slices.Compact(sent)) != len(serverPayloads) {
		t.Error("two payloads share a message type")
	}
}

func TestNewMessage(t *testing.T) {
	tests := []struct {
		payload Payload
		want    string
	}{
		{Ping{}, `{"type":"ping","at":5,"data":{}}`},
		{GameReset{Kind: ResetMap}, `{"type":"game.reset","at":5,"data":{"kind":"reset_map"}}`},
		{
			RoundQuestion{RoundID: "r", PlayerID: "p", Question: Question{Seq: 1, Difficulty: 1, Prompt: "?", Choices: []string{"a", "b"}, AskedAt: 1, DeadlineAt: 2}},
			`{"type":"question","at":5,"data":{"roundId":"r","playerId":"p","question":{"seq":1,"difficulty":1,"prompt":"?","code":null,"choices":["a","b"],"askedAt":1,"deadlineAt":2}}}`,
		},
	}
	for _, test := range tests {
		data, err := json.Marshal(NewMessage(5, test.payload))
		if err != nil {
			t.Fatal(err)
		}
		if string(data) != test.want {
			t.Errorf("NewMessage(%T) = %s, want %s", test.payload, data, test.want)
		}
	}
}

// The TypeScript types promise that no field is ever left out.
func TestEmptyValuesAreSent(t *testing.T) {
	data, err := json.Marshal(Round{})
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{`"endedAt":null`, `"endReason":null`, `"cancelReason":null`, `"fighters":[]`} {
		if !strings.Contains(string(data), want) {
			t.Errorf("empty Round = %s, want it to contain %s", data, want)
		}
	}
}

// A question as players see it must not give the answer away.
func TestQuestionHasNoAnswer(t *testing.T) {
	data, err := json.Marshal(Question{})
	if err != nil {
		t.Fatal(err)
	}
	for _, secret := range []string{"answer", "correct", "wrong"} {
		if strings.Contains(strings.ToLower(string(data)), secret) {
			t.Errorf("Question = %s, which mentions %q", data, secret)
		}
	}
}
