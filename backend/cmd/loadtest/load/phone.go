package load

import (
	"context"
	"fmt"
	"math/rand/v2"
	"sync"
	"time"

	"BoothBait/internal/model"
)

// Behavior is how a simulated player answers.
type Behavior struct {
	// ThinkMin and ThinkMax bound the time a player takes to answer, picked evenly.
	ThinkMin, ThinkMax time.Duration
	// CorrectRate is the share of answers that are right.
	CorrectRate float64
}

// DefaultBehavior is a player who takes a second and knows most answers.
var DefaultBehavior = Behavior{ThinkMin: 400 * time.Millisecond, ThinkMax: 1800 * time.Millisecond, CorrectRate: 0.7}

// Oracle knows the answers, from the pools the admin can read.
type Oracle map[string]string

// NewOracle indexes the answers of the pools by prompt and code.
func NewOracle(pools []model.QuestionPool) Oracle {
	oracle := Oracle{}
	for _, pool := range pools {
		for _, q := range pool.Questions {
			oracle[oracleKey(q.Prompt, q.Code)] = q.Answer
		}
	}
	return oracle
}

func oracleKey(prompt string, code *string) string {
	if code == nil {
		return prompt
	}
	return prompt + "\x00" + *code
}

// Choice picks an index into the choices of q, the right one if right is true
// and the question is known.
func (o Oracle) Choice(q model.Question, right bool) int {
	correct := -1
	if answer, ok := o[oracleKey(q.Prompt, q.Code)]; ok {
		for i, choice := range q.Choices {
			if choice == answer {
				correct = i
			}
		}
	}
	if right && correct >= 0 {
		return correct
	}
	for range 8 {
		if i := rand.IntN(len(q.Choices)); i != correct {
			return i
		}
	}
	return 0
}

// World is what the phones of a test share.
type World struct {
	Client   *Client
	Sockets  *Sockets
	Rec      *Recorder
	Oracle   Oracle
	Behavior Behavior
	// Cooldown is the cooldown the admin set, to know when a phone may scan again.
	Cooldown time.Duration

	mu     sync.Mutex
	rounds map[model.RoundID]int
}

// RoundsSeen returns how many rounds the phones saw, and how many of them had
// 2, 3, 4 and 5 fighters at their fullest.
func (w *World) RoundsSeen() (total int, bySize [6]int) {
	w.mu.Lock()
	defer w.mu.Unlock()
	for _, size := range w.rounds {
		total++
		bySize[min(size, 5)]++
	}
	return total, bySize
}

func (w *World) sawRound(r model.Round) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.rounds == nil {
		w.rounds = map[model.RoundID]int{}
	}
	w.rounds[r.ID] = max(w.rounds[r.ID], len(r.Fighters))
}

// Phone is one simulated player: a token, a WebSocket and the answers it gives.
type Phone struct {
	World *World
	Name  string
	Token string
	ID    model.PlayerID

	mu       sync.Mutex
	round    *model.Round
	readyAt  time.Time
	answered map[string]bool
	flags    map[model.POIID]bool
	// results gets every fight result, for those who wait for a fight to end.
	results chan model.FightResult
	socket  *Socket
	// Stuck makes the phone's WebSocket never read.
	Stuck bool
}

// NewPhone returns a phone that has not registered.
func NewPhone(w *World, name string) *Phone {
	return &Phone{World: w, Name: name, answered: map[string]bool{}, flags: map[model.POIID]bool{}, results: make(chan model.FightResult, 16)}
}

// Register registers the player at the booth with the booth's code and connects
// its WebSocket. The scan of the booth that comes with it is counted.
func (p *Phone) Register(ctx context.Context, boothCode string) error {
	var registered model.RegisterResponse
	err := p.World.Client.Do(ctx, "POST /api/players", "/api/players", "",
		model.RegisterRequest{Username: p.Name, Code: boothCode}, &registered)
	if err != nil {
		return err
	}
	p.Token, p.ID = registered.Token, registered.Profile.ID
	if registered.Scan != nil {
		p.noteScan(*registered.Scan)
	}
	p.socket = p.World.Sockets.Connect(model.RolePlayer, p.Token, p.handle, SocketOptions{Stuck: p.Stuck})
	return nil
}

// Close drops the phone's WebSocket.
func (p *Phone) Close() {
	if p.socket != nil {
		p.socket.Close()
	}
}

// Ready says whether the phone is free to start a fight now.
func (p *Phone) Ready() bool {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.Token != "" && p.round == nil && !time.Now().Before(p.readyAt)
}

// InRound says whether the phone is in a forming or running round.
func (p *Phone) InRound() bool {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.round != nil
}

// Holds says whether the phone captured the flag of a POI.
func (p *Phone) Holds(poi model.POIID) bool {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.flags[poi]
}

func (p *Phone) noteScan(scan model.ScanResult) {
	p.World.Rec.Count("scan " + string(scan.Outcome))
	if scan.Round != nil && (scan.Outcome == model.ScanJoined || scan.Outcome == model.ScanAlreadyFighting) {
		p.mu.Lock()
		p.round = scan.Round
		p.mu.Unlock()
		p.World.sawRound(*scan.Round)
	}
}

// Scan scans a code as this player.
func (p *Phone) Scan(ctx context.Context, code string) (model.ScanResult, error) {
	var scan model.ScanResult
	err := p.World.Client.Do(ctx, "POST /api/scan", "/api/scan", p.Token, model.ScanRequest{Code: code}, &scan)
	if err == nil {
		p.noteScan(scan)
	}
	return scan, err
}

// ScanAnonymous scans a code without a token, like a stranger's phone.
func (p *Phone) ScanAnonymous(ctx context.Context, code string) error {
	var scan model.ScanResult
	err := p.World.Client.Do(ctx, "POST /api/scan", "/api/scan", "", model.ScanRequest{Code: code}, &scan)
	if err == nil {
		p.World.Rec.Count("scan " + string(scan.Outcome))
	}
	return err
}

// Me reads the player's snapshot, as the app does when it opens.
func (p *Phone) Me(ctx context.Context) error {
	return p.World.Client.Do(ctx, "GET /api/me", "/api/me", p.Token, nil, &model.PlayerSnapshot{})
}

// Leaderboard reads the display snapshot, which holds the leaderboard.
func (p *Phone) Leaderboard(ctx context.Context) error {
	return p.World.Client.Do(ctx, "GET /api/display", "/api/display", "", nil, &model.DisplaySnapshot{})
}

// WaitFight waits for the next fight result, or until ctx is done.
func (p *Phone) WaitFight(ctx context.Context) (model.FightResult, bool) {
	select {
	case result := <-p.results:
		return result, true
	case <-ctx.Done():
		return model.FightResult{}, false
	}
}

func (p *Phone) handle(m Message) {
	switch m.Type {
	case model.MsgPlayerSnapshot:
		var snapshot model.PlayerSnapshot
		if m.Decode(&snapshot) != nil {
			return
		}
		p.mu.Lock()
		p.round = snapshot.Round
		p.flags = map[model.POIID]bool{}
		for _, flag := range snapshot.Profile.Flags {
			p.flags[flag.ID] = true
		}
		p.mu.Unlock()
		if snapshot.Round != nil && snapshot.Question != nil {
			p.answer(snapshot.Round.ID, *snapshot.Question)
		}
	case model.MsgRoundUpdated:
		var round model.Round
		if m.Decode(&round) != nil {
			return
		}
		p.World.sawRound(round)
		p.mu.Lock()
		if p.isFighterIn(round) {
			p.round = &round
		} else if p.round != nil && p.round.ID == round.ID {
			// Others in the round go on after this player is out, and the round
			// still ends with an update that must not keep the phone busy.
			p.round = nil
		}
		p.mu.Unlock()
	case model.MsgQuestion:
		var asked model.RoundQuestion
		if m.Decode(&asked) != nil || asked.PlayerID != p.ID {
			return
		}
		p.answer(asked.RoundID, asked.Question)
	case model.MsgFightResult:
		var result model.FightResult
		if m.Decode(&result) != nil {
			return
		}
		p.World.Rec.Count("fight " + string(result.Outcome))
		p.mu.Lock()
		p.round = nil
		p.readyAt = time.Now().Add(p.World.Cooldown + 300*time.Millisecond)
		if result.Capture != nil && *result.Capture == model.CaptureTaken {
			p.flags[result.POIID] = true
		}
		p.mu.Unlock()
		select {
		case p.results <- result:
		default:
		}
	case model.MsgFlagCaptured:
		var poi model.POI
		if m.Decode(&poi) != nil {
			return
		}
		p.mu.Lock()
		if poi.Holder == nil || poi.Holder.PlayerID != p.ID {
			delete(p.flags, poi.ID)
		}
		p.mu.Unlock()
	}
}

// isFighterIn says whether the round is open and this player is still in it.
func (p *Phone) isFighterIn(round model.Round) bool {
	if round.Status != model.RoundForming && round.Status != model.RoundRunning {
		return false
	}
	for _, fighter := range round.Fighters {
		if fighter.PlayerID == p.ID {
			return fighter.Status == model.FighterWaiting || fighter.Status == model.FighterFighting
		}
	}
	return false
}

// answer answers a question after the player's think time, once.
func (p *Phone) answer(round model.RoundID, q model.Question) {
	key := fmt.Sprintf("%s/%d", round, q.Seq)
	p.mu.Lock()
	if p.answered[key] {
		p.mu.Unlock()
		return
	}
	p.answered[key] = true
	p.mu.Unlock()

	behavior := p.World.Behavior
	think := behavior.ThinkMin + time.Duration(rand.Float64()*float64(behavior.ThinkMax-behavior.ThinkMin))
	go func() {
		time.Sleep(think)
		choice := p.World.Oracle.Choice(q, rand.Float64() < behavior.CorrectRate)
		var result model.AnswerResult
		ctx, cancel := context.WithTimeout(p.World.Sockets.ctx, 20*time.Second)
		defer cancel()
		err := p.World.Client.Do(ctx, "POST /api/rounds/{id}/answer", "/api/rounds/"+string(round)+"/answer", p.Token,
			model.AnswerRequest{Seq: q.Seq, Choice: choice}, &result)
		if err == nil {
			p.World.Rec.Count("answer " + string(result.Outcome))
		}
	}()
}
