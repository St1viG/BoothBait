package api

import (
	"errors"
	"slices"
	"strings"
	"sync"

	"BoothBait/internal/model"
)

// callLog records what the fakes were asked, in order.
type callLog struct {
	mu    sync.Mutex
	calls []string
}

func (l *callLog) add(call string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.calls = append(l.calls, call)
}

func (l *callLog) all() []string {
	l.mu.Lock()
	defer l.mu.Unlock()
	return slices.Clone(l.calls)
}

func (l *callLog) String() string { return strings.Join(l.all(), ",") }

type fakeAdminSettings struct {
	log *callLog
	cfg model.Config
	err error
}

func (f *fakeAdminSettings) Config() model.Config { return f.cfg }

func (f *fakeAdminSettings) Set(cfg model.Config) error {
	f.log.add("settings.set")
	if f.err != nil {
		return f.err
	}
	f.cfg = cfg
	return nil
}

type fakeAdminVenue struct {
	log     *callLog
	list    model.AdminPOIList
	err     error
	put     []model.POIID
	request model.POIRequest
	deleted []model.POIID
}

func (f *fakeAdminVenue) List() model.AdminPOIList { return f.list }

func (f *fakeAdminVenue) Put(id model.POIID, request model.POIRequest) (model.AdminPOI, error) {
	f.log.add("venue.put")
	f.put = append(f.put, id)
	f.request = request
	if f.err != nil {
		return model.AdminPOI{}, f.err
	}
	return model.AdminPOI{ID: id, Name: request.Name, Kind: request.Kind, BossID: request.BossID}, nil
}

func (f *fakeAdminVenue) Delete(id model.POIID) error {
	f.log.add("venue.delete")
	f.deleted = append(f.deleted, id)
	return f.err
}

func (f *fakeAdminVenue) SyncBosses() { f.log.add("venue.sync") }

type fakeAdminClock struct {
	log  *callLog
	game model.Game
	err  error
}

func (f *fakeAdminClock) act(name string) (model.Game, error) {
	f.log.add("clock." + name)
	return f.game, f.err
}

func (f *fakeAdminClock) Start() (model.Game, error)  { return f.act("start") }
func (f *fakeAdminClock) Pause() (model.Game, error)  { return f.act("pause") }
func (f *fakeAdminClock) Resume() (model.Game, error) { return f.act("resume") }

func (f *fakeAdminClock) ResetMap() model.Game {
	game, _ := f.act("reset")
	return game
}

func (f *fakeAdminClock) ResetCooldowns() model.Game {
	game, _ := f.act("reset-cooldowns")
	return game
}

func (f *fakeAdminClock) Wipe() model.Game {
	game, _ := f.act("wipe")
	return game
}

func (f *fakeAdminClock) SettingsChanged() model.Game {
	game, _ := f.act("settings")
	return game
}

type fakeAdminTablets struct {
	response model.PairingCodeResponse
	asked    []model.POIID
}

func (f *fakeAdminTablets) NewPairingCode(poi model.POIID) (model.PairingCodeResponse, error) {
	f.asked = append(f.asked, poi)
	if poi == "nowhere" {
		return model.PairingCodeResponse{}, model.APIError{Code: model.ErrNotFound, Message: "there is no such POI"}
	}
	return f.response, nil
}

type fakeAdminPools struct {
	log   *callLog
	pools map[model.BossID]model.QuestionPool
}

func (f *fakeAdminPools) Summaries() []model.PoolSummary {
	var summaries []model.PoolSummary
	for _, pool := range f.pools {
		summaries = append(summaries, model.PoolSummary{BossID: pool.BossID, BossName: pool.BossName, Easy: len(pool.Questions)})
	}
	return summaries
}

func (f *fakeAdminPools) Pool(boss model.BossID) (model.QuestionPool, bool) {
	pool, ok := f.pools[boss]
	return pool, ok
}

func (f *fakeAdminPools) Put(pool model.QuestionPool) error {
	f.log.add("pools.put")
	if err := pool.Validate(); err != nil {
		return model.APIError{Code: model.ErrInvalidPool, Message: err.Error()}
	}
	f.pools[pool.BossID] = pool
	return nil
}

type fakeAdminBoard struct {
	log    *callLog
	prizes []model.Prize
	pois   []model.POIID
}

func (f *fakeAdminBoard) Prizes(prizes []model.Prize) model.PrizeList {
	f.prizes = prizes
	list := model.PrizeList{Places: []model.PrizePlace{}}
	for _, prize := range prizes {
		list.Places = append(list.Places, model.PrizePlace{Place: prize.Place, Name: prize.Name, WinnerIDs: []model.PlayerID{"p1"}})
	}
	return list
}

func (f *fakeAdminBoard) Stats(pois []model.POIID) model.Stats {
	f.pois = pois
	return model.Stats{Players: 3, ActiveRounds: 1, POIs: []model.POIStats{{POIID: "booth", Captures: 2}}}
}

func (f *fakeAdminBoard) Wipe() { f.log.add("board.wipe") }

type fakeAdminPlayers struct{ log *callLog }

func (f fakeAdminPlayers) Wipe() { f.log.add("players.wipe") }

var errSomethingElse = errors.New("the disk is on fire")
