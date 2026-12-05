package load

import (
	"bytes"
	"context"
	"encoding/json/v2"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"BoothBait/internal/model"
)

// Client talks to the server over HTTP and records how long each endpoint took.
type Client struct {
	// Base is the server's address, such as http://localhost:8080.
	Base string
	HTTP *http.Client
	Rec  *Recorder
}

// NewClient returns a client with room for a phone's connection each.
func NewClient(base string, rec *Recorder) *Client {
	transport := &http.Transport{
		MaxIdleConns:        1024,
		MaxIdleConnsPerHost: 1024,
		IdleConnTimeout:     90 * time.Second,
	}
	return &Client{
		Base: strings.TrimRight(base, "/"),
		HTTP: &http.Client{Transport: transport, Timeout: 30 * time.Second},
		Rec:  rec,
	}
}

// HTTPError is a request the server answered with an error status.
type HTTPError struct {
	Status  int
	Code    model.ErrorCode
	Message string
}

func (e *HTTPError) Error() string {
	return fmt.Sprintf("status %d (%s: %s)", e.Status, e.Code, e.Message)
}

// IsCode reports whether err is an HTTPError with the code.
func IsCode(err error, code model.ErrorCode) bool {
	httpErr, ok := errors.AsType[*HTTPError](err)
	return ok && httpErr.Code == code
}

// Do sends a request and decodes the answer into into, if given. The latency of
// every answer is recorded under "http <endpoint>", and every failure is counted
// under "http fail <endpoint> <status or error>"; endpoint is the route with
// placeholders, such as "POST /api/rounds/{id}/answer".
func (c *Client) Do(ctx context.Context, endpoint, path, token string, body, into any) error {
	method, _, _ := strings.Cut(endpoint, " ")
	var reader io.Reader
	if body != nil {
		data, err := json.Marshal(body)
		if err != nil {
			return err
		}
		reader = bytes.NewReader(data)
	}
	request, err := http.NewRequestWithContext(ctx, method, c.Base+path, reader)
	if err != nil {
		return err
	}
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	start := time.Now()
	response, err := c.HTTP.Do(request)
	if err != nil {
		if ctx.Err() == nil {
			c.Rec.Count("http fail " + endpoint + " transport")
		}
		return err
	}
	defer response.Body.Close()
	data, err := io.ReadAll(response.Body)
	c.Rec.Observe("http "+endpoint, time.Since(start))
	if err != nil {
		c.Rec.Count("http fail " + endpoint + " read")
		return err
	}
	if response.StatusCode/100 != 2 {
		var apiErr model.APIError
		_ = json.Unmarshal(data, &apiErr)
		c.Rec.Count(fmt.Sprintf("http fail %s %d %s", endpoint, response.StatusCode, apiErr.Code))
		return &HTTPError{Status: response.StatusCode, Code: apiErr.Code, Message: apiErr.Message}
	}
	if into != nil {
		if err := json.Unmarshal(data, into); err != nil {
			c.Rec.Count("http fail " + endpoint + " decode")
			return fmt.Errorf("decoding the answer of %s: %w", endpoint, err)
		}
	}
	return nil
}

// Admin is a logged in admin.
type Admin struct {
	*Client
	Token    string
	password string
}

// Login logs in as the admin.
func (c *Client) Login(ctx context.Context, password string) (*Admin, error) {
	var login model.LoginResponse
	if err := c.Do(ctx, "POST /api/admin/login", "/api/admin/login", "", model.LoginRequest{Password: password}, &login); err != nil {
		return nil, fmt.Errorf("admin login: %w", err)
	}
	return &Admin{Client: c, Token: login.Token, password: password}, nil
}

// Timers are the settings the load test changes: short timers, so that fights
// are over in seconds, and a boss that takes a few right answers to beat.
type Timers struct {
	JoinWindow, QuestionTime, Cooldown time.Duration
	BossHealth                         int
}

// DefaultTimers are what the tool uses without flags.
var DefaultTimers = Timers{
	JoinWindow:   2 * time.Second,
	QuestionTime: 6 * time.Second,
	Cooldown:     2 * time.Second,
	BossHealth:   60,
}

// SetTimers applies short timers to the game settings, keeping the rest.
func (a *Admin) SetTimers(ctx context.Context, t Timers) (model.Config, error) {
	var config model.Config
	if err := a.Do(ctx, "GET /api/admin/config", "/api/admin/config", a.Token, nil, &config); err != nil {
		return config, err
	}
	config.Rounds.JoinWindowMs = model.Millis(t.JoinWindow.Milliseconds())
	config.Rounds.QuestionTimeMs = model.Millis(t.QuestionTime.Milliseconds())
	config.Rounds.CooldownMs = model.Millis(t.Cooldown.Milliseconds())
	config.Rounds.FightCutoffMs = 0
	config.Combat.BossHealth = t.BossHealth
	var changed model.Config
	err := a.Do(ctx, "PUT /api/admin/config", "/api/admin/config", a.Token, config, &changed)
	return changed, err
}

// Start starts the game; a game that already runs is fine.
func (a *Admin) Start(ctx context.Context) error {
	err := a.Do(ctx, "POST /api/admin/game/start", "/api/admin/game/start", a.Token, nil, nil)
	if IsCode(err, model.ErrInvalidState) {
		return nil
	}
	return err
}

// Pools returns every question pool with its answers.
func (a *Admin) Pools(ctx context.Context) ([]model.QuestionPool, error) {
	var list model.PoolList
	if err := a.Do(ctx, "GET /api/admin/pools", "/api/admin/pools", a.Token, nil, &list); err != nil {
		return nil, err
	}
	var pools []model.QuestionPool
	for _, summary := range list.Pools {
		var pool model.QuestionPool
		if err := a.Do(ctx, "GET /api/admin/pools/{boss}", "/api/admin/pools/"+string(summary.BossID), a.Token, nil, &pool); err != nil {
			return nil, err
		}
		pools = append(pools, pool)
	}
	return pools, nil
}

// POIs lists the POIs.
func (a *Admin) POIs(ctx context.Context) ([]model.AdminPOI, error) {
	var list model.AdminPOIList
	err := a.Do(ctx, "GET /api/admin/pois", "/api/admin/pois", a.Token, nil, &list)
	return list.POIs, err
}

// Stats returns the live counts.
func (a *Admin) Stats(ctx context.Context) (model.Stats, error) {
	var stats model.Stats
	err := a.Do(ctx, "GET /api/admin/stats", "/api/admin/stats", a.Token, nil, &stats)
	return stats, err
}

// Spot is a POI the load test made, with the tablet that shows its code.
type Spot struct {
	ID     model.POIID
	Boss   model.BossID
	Tablet *Tablet
}

// AddSpot creates a POI with a boss, pairs a tablet to it and connects the
// tablet's WebSocket.
func (a *Admin) AddSpot(ctx context.Context, id string, boss model.BossID, x, y float64, sockets *Sockets) (*Spot, error) {
	request := model.POIRequest{Name: "Load " + id, Kind: model.POISpot, BossID: &boss, Capturable: true, MapX: x, MapY: y}
	if err := a.Do(ctx, "PUT /api/admin/pois/{id}", "/api/admin/pois/"+id, a.Token, request, nil); err != nil {
		return nil, fmt.Errorf("creating %s: %w", id, err)
	}
	tablet, err := a.PairTablet(ctx, id, sockets)
	if err != nil {
		return nil, err
	}
	return &Spot{ID: model.POIID(id), Boss: boss, Tablet: tablet}, nil
}

// PairTablet pairs a new tablet with a POI and connects its WebSocket.
func (a *Admin) PairTablet(ctx context.Context, id string, sockets *Sockets) (*Tablet, error) {
	var code model.PairingCodeResponse
	if err := a.Do(ctx, "POST /api/admin/pois/{id}/pairing-code", "/api/admin/pois/"+id+"/pairing-code", a.Token, nil, &code); err != nil {
		return nil, fmt.Errorf("pairing code of %s: %w", id, err)
	}
	var paired model.PairResponse
	if err := a.Do(ctx, "POST /api/tablet/pair", "/api/tablet/pair", "", model.PairRequest{PairingCode: code.PairingCode}, &paired); err != nil {
		return nil, fmt.Errorf("pairing the tablet of %s: %w", id, err)
	}
	return sockets.Tablet(ctx, a.Client, paired.Token), nil
}
