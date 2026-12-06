package venue

import (
	"fmt"
	"math"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"unicode/utf8"

	"BoothBait/internal/model"
)

const (
	// BoothID is the id of the booth that a new server starts with.
	BoothID model.POIID = "booth"
	// boothName is the name of that booth.
	boothName = "JetBrains booth"

	maxIDLength   = 40
	maxNameLength = 60
	maxHintLength = 120
)

// Pools knows which bosses have a question pool. quiz.Library is one.
type Pools interface {
	// Pool returns the pool of a boss.
	Pool(boss model.BossID) (model.QuestionPool, bool)
	// Summaries lists the pools, ordered by boss id.
	Summaries() []model.PoolSummary
}

// Busy says whether a round is forming or running at a POI.
type Busy interface {
	Busy(poi model.POIID) bool
}

// RoundAt returns the round forming or running at a POI, or nil. game.Rounds is
// one.
type RoundAt interface {
	RoundAt(poi model.POIID) *model.Round
}

// BusyFromRounds makes a Busy of the rounds: a POI is busy while a round is
// forming or running there.
func BusyFromRounds(rounds RoundAt) Busy {
	return roundsBusy{rounds}
}

type roundsBusy struct{ rounds RoundAt }

func (b roundsBusy) Busy(poi model.POIID) bool { return b.rounds.RoundAt(poi) != nil }

// Tablets knows which POIs have a paired tablet. qr.Tablets is one.
type Tablets interface {
	Paired(poi model.POIID) bool
	// TokenHash returns the hash of a POI's tablet token, or nil.
	TokenHash(poi model.POIID) []byte
	// Unpair removes the tablet of a POI.
	Unpair(poi model.POIID)
}

// BoothLinks gives the link of the booth's code. qr.Codes is one.
type BoothLinks interface {
	// BoothURL returns the link to print for the booth, or false for another POI.
	BoothURL(poi model.POIID) (string, bool)
}

// Links are the parts of the game that Venue asks, which are made after it. Any
// may be nil: without Busy no POI is busy, without Tablets none is paired, and
// without Booth there is no link.
type Links struct {
	Busy    Busy
	Tablets Tablets
	Booth   BoothLinks
}

// entry is a POI as the admin set it up.
type entry struct {
	id         model.POIID
	name       string
	hint       string
	kind       model.POIKind
	bossID     *model.BossID
	boss       *model.Boss // nil when there is no boss, or its pool has gone
	capturable bool
	mapX, mapY float64
	// savedHash is the tablet hash that was restored, kept until Tablets answers.
	savedHash []byte
}

func (e entry) poi() model.POI {
	poi := model.POI{
		ID:          e.id,
		Name:        e.name,
		Hint:        e.hint,
		Kind:        e.kind,
		Capturable:  e.capturable,
		RoundStatus: model.POIIdle,
		MapX:        e.mapX,
		MapY:        e.mapY,
	}
	if e.boss != nil {
		poi.Boss = new(*e.boss)
	}
	return poi
}

// Venue holds the POIs. It is safe for concurrent use.
//
// The rounds call POI while they hold their own lock, so POI only takes the
// read lock, and no write holds that lock while it calls Busy.
type Venue struct {
	pools Pools
	links atomic.Pointer[Links]

	// writeMu makes writes one at a time and keeps hooks and listeners in order.
	// It is held while they are called, but never by a reader.
	writeMu   sync.Mutex
	changed   func([]model.POIRecord)
	listeners []*changeListener

	mu   sync.RWMutex
	pois []entry // in the order they were made
}

type changeListener struct{ fn func() }

// New returns the venue with the saved POIs, which may be nil. A venue with none
// starts with a booth, so that a new server can be played. A saved POI that
// breaks the rules is an error. One whose boss has no pool any more stays, with
// no boss, until the admin assigns one.
func New(saved []model.POIRecord, pools Pools) (*Venue, error) {
	v := &Venue{pools: pools}
	for _, record := range saved {
		e, err := v.restore(record)
		if err != nil {
			return nil, fmt.Errorf("saved POI %q: %w", record.ID, err)
		}
		if slices.ContainsFunc(v.pois, func(other entry) bool { return other.id == e.id }) {
			return nil, fmt.Errorf("saved POI %q is there twice", record.ID)
		}
		if err := checkBooth(e.id, e.kind, v.pois); err != nil {
			return nil, fmt.Errorf("saved POI %q: %w", record.ID, err)
		}
		v.pois = append(v.pois, e)
	}
	if len(v.pois) == 0 {
		v.pois = append(v.pois, v.defaultBooth())
	}
	return v, nil
}

// NewWithStones is New, and a server with no saved POIs also gets the four spots
// of the printed stones, whose codes the qr package accepts. A server with saved
// POIs keeps them as they are.
func NewWithStones(saved []model.POIRecord, pools Pools) (*Venue, error) {
	v, err := New(saved, pools)
	if err != nil {
		return nil, err
	}
	if len(saved) == 0 {
		v.pois = append(v.pois, v.stones()...)
	}
	return v, nil
}

// Attach gives the venue the parts that are made after it. Call it once, before
// the venue is used by others.
func (v *Venue) Attach(links Links) {
	v.links.Store(&links)
}

// boothBoss is the boss of a new server's booth when it has a pool: the twin
// dragons stand at our booth.
const boothBoss model.BossID = "intellij-idea"

// defaultBooth is the booth of a new server: it hosts the twin dragons, or the
// first boss that has a pool when they have none, and its flag can be captured. Our booth is where players register and
// have their first fight, and the contract leaves open whether it also has a
// flag; capturable is the choice that gives the booth a part in the game.
func (v *Venue) defaultBooth() entry {
	e := entry{
		id:         BoothID,
		name:       boothName,
		kind:       model.POIBooth,
		capturable: true,
		mapX:       0.5,
		mapY:       0.85,
	}
	summaries := v.pools.Summaries()
	if len(summaries) == 0 {
		return e
	}
	pick := summaries[0]
	for _, s := range summaries {
		if s.BossID == boothBoss {
			pick = s
		}
	}
	e.bossID = new(pick.BossID)
	e.boss = &model.Boss{ID: pick.BossID, Name: pick.BossName}
	return e
}

// stoneSeed describes a POI of the four printed stones, whose codes the qr package
// knows by id.
type stoneSeed struct {
	id         model.POIID
	name       string
	boss       model.BossID
	mapX, mapY float64
}

var stoneSeeds = []stoneSeed{
	{"spot-1", "Twin Dragons", "intellij-idea", 0.2, 0.3},
	{"spot-2", "Storm Wizard", "webstorm", 0.8, 0.3},
	{"spot-3", "CLion", "clion", 0.2, 0.6},
	{"spot-4", "PyCharm", "pycharm", 0.8, 0.6},
}

// stones are the spots of a new server that the printed stones open. A stone
// whose boss has no pool is left out.
func (v *Venue) stones() []entry {
	var spots []entry
	for _, seed := range stoneSeeds {
		boss := v.bossOf(seed.boss)
		if boss == nil {
			continue
		}
		spots = append(spots, entry{
			id: seed.id, name: seed.name, kind: model.POISpot, capturable: true,
			mapX: seed.mapX, mapY: seed.mapY, bossID: new(seed.boss), boss: boss,
		})
	}
	return spots
}

// POI returns a POI with its id, name, kind, boss, map position and whether it
// has a flag. The holder, the round and what a capture awards are left to
// game.Rounds.
func (v *Venue) POI(id model.POIID) (model.POI, bool) {
	v.mu.RLock()
	defer v.mu.RUnlock()
	if i := v.index(id); i >= 0 {
		return v.pois[i].poi(), true
	}
	return model.POI{}, false
}

// POIs returns every POI, in the order they were made.
func (v *Venue) POIs() []model.POI {
	v.mu.RLock()
	defer v.mu.RUnlock()
	pois := make([]model.POI, 0, len(v.pois))
	for _, e := range v.pois {
		pois = append(pois, e.poi())
	}
	return pois
}

// List returns the POIs as the admin edits them, and the bosses that can be
// assigned, which are those with a question pool.
func (v *Venue) List() model.AdminPOIList {
	v.mu.RLock()
	entries := slices.Clone(v.pois)
	v.mu.RUnlock()

	list := model.AdminPOIList{POIs: make([]model.AdminPOI, 0, len(entries)), Bosses: []model.Boss{}}
	for _, e := range entries {
		list.POIs = append(list.POIs, v.admin(e))
	}
	for _, summary := range v.pools.Summaries() {
		list.Bosses = append(list.Bosses, model.Boss{ID: summary.BossID, Name: summary.BossName})
	}
	return list
}

// Records returns the POIs as they are saved, in the order they were made, with
// the hash of each paired tablet's token.
func (v *Venue) Records() []model.POIRecord {
	v.mu.RLock()
	entries := slices.Clone(v.pois)
	v.mu.RUnlock()
	return v.records(entries)
}

func (v *Venue) records(entries []entry) []model.POIRecord {
	links := v.linkSet()
	records := make([]model.POIRecord, 0, len(entries))
	for _, e := range entries {
		hash := e.savedHash
		if links.Tablets != nil {
			hash = links.Tablets.TokenHash(e.id)
		}
		records = append(records, model.POIRecord{
			ID:              e.id,
			Name:            e.name,
			Hint:            e.hint,
			Kind:            e.kind,
			BossID:          copyBoss(e.bossID),
			Capturable:      e.capturable,
			MapX:            e.mapX,
			MapY:            e.mapY,
			TabletTokenHash: slices.Clone(hash),
		})
	}
	return records
}

// Put creates the POI, or replaces the one with that id, and returns it as the
// admin sees it. Every error is a model.APIError:
//
//   - invalid_poi: the id is not lower case letters, digits and hyphens, the name
//     is empty or too long, the hint is too long, the kind is not booth or spot,
//     or a map position is outside 0 to 1. The message names every one.
//   - unknown_boss: the boss has no question pool.
//   - booth_exists: another POI is already the booth.
//   - poi_busy: a round is forming or running at the POI.
//
// A replaced POI keeps its paired tablet. The busy check and the change are not
// one step, so a round can start in between; the round then plays on with the
// POI it was given.
func (v *Venue) Put(id model.POIID, req model.POIRequest) (model.AdminPOI, error) {
	v.writeMu.Lock()
	defer v.writeMu.Unlock()

	e, err := v.build(id, req)
	if err != nil {
		return model.AdminPOI{}, err
	}

	v.mu.RLock()
	i := v.index(id)
	err = checkBooth(id, e.kind, v.pois)
	v.mu.RUnlock()
	if err != nil {
		return model.AdminPOI{}, err
	}
	if i >= 0 {
		// Not under mu: the rounds hold their lock while they read the venue.
		if err := v.checkIdle(id); err != nil {
			return model.AdminPOI{}, err
		}
	}

	v.mu.Lock()
	if i = v.index(id); i >= 0 {
		e.savedHash = v.pois[i].savedHash
		v.pois[i] = e
	} else {
		v.pois = append(v.pois, e)
	}
	v.mu.Unlock()

	v.notify()
	return v.admin(e), nil
}

// Delete removes a POI and unpairs its tablet. An unknown POI is not_found, and
// a busy one poi_busy.
func (v *Venue) Delete(id model.POIID) error {
	v.writeMu.Lock()
	defer v.writeMu.Unlock()

	v.mu.RLock()
	known := v.index(id) >= 0
	v.mu.RUnlock()
	if !known {
		return model.APIError{Code: model.ErrNotFound, Message: fmt.Sprintf("no POI %q", id)}
	}
	if err := v.checkIdle(id); err != nil {
		return err
	}

	v.mu.Lock()
	if i := v.index(id); i >= 0 {
		v.pois = slices.Delete(v.pois, i, i+1)
	}
	v.mu.Unlock()

	if tablets := v.linkSet().Tablets; tablets != nil {
		tablets.Unpair(id)
	}
	v.notify()
	return nil
}

// SyncBosses reads the names of the bosses again from the pools. Call it after
// a pool is replaced: a POI keeps the name it was given, and loses its boss if
// the pool has gone. Listeners are told if anything changed.
func (v *Venue) SyncBosses() {
	v.writeMu.Lock()
	defer v.writeMu.Unlock()

	v.mu.Lock()
	changed := false
	for i := range v.pois {
		e := &v.pois[i]
		if e.bossID == nil {
			continue
		}
		boss := v.bossOf(*e.bossID)
		if (boss == nil) != (e.boss == nil) || (boss != nil && *boss != *e.boss) {
			e.boss = boss
			changed = true
		}
	}
	v.mu.Unlock()
	if changed {
		v.notify()
	}
}

// SetChanged sets the hook that sees every change before the listeners do, with
// the records to save. It must not call a write method. Pass nil to remove it.
func (v *Venue) SetChanged(fn func([]model.POIRecord)) {
	v.writeMu.Lock()
	defer v.writeMu.Unlock()
	v.changed = fn
}

// Subscribe has fn called after every change, in the order the changes were
// made, for the tablets and displays to follow. It must not call a write method.
// The returned function removes the listener.
func (v *Venue) Subscribe(fn func()) (cancel func()) {
	l := &changeListener{fn: fn}
	v.writeMu.Lock()
	defer v.writeMu.Unlock()
	v.listeners = append(v.listeners, l)
	return func() {
		v.writeMu.Lock()
		defer v.writeMu.Unlock()
		v.listeners = slices.DeleteFunc(v.listeners, func(other *changeListener) bool { return other == l })
	}
}

// notify calls the hook and the listeners. The caller holds writeMu.
func (v *Venue) notify() {
	if v.changed != nil {
		v.changed(v.Records())
	}
	for _, l := range v.listeners {
		l.fn()
	}
}

// build checks a request and makes the entry it describes.
func (v *Venue) build(id model.POIID, req model.POIRequest) (entry, error) {
	var problems []string
	add := func(ok bool, format string, args ...any) {
		if !ok {
			problems = append(problems, fmt.Sprintf(format, args...))
		}
	}
	name := strings.TrimSpace(req.Name)
	hint := strings.TrimSpace(req.Hint)

	add(idPattern.MatchString(string(id)) && len(id) <= maxIDLength,
		"id %q must be lower case letters, digits and single hyphens, at most %d characters", id, maxIDLength)
	add(name != "", "name must not be empty")
	add(utf8.RuneCountInString(name) <= maxNameLength, "name must be at most %d characters", maxNameLength)
	add(utf8.RuneCountInString(hint) <= maxHintLength, "hint must be at most %d characters", maxHintLength)
	add(req.Kind == model.POIBooth || req.Kind == model.POISpot, "kind must be %q or %q", model.POIBooth, model.POISpot)
	add(inUnit(req.MapX), "mapX must be from 0 to 1")
	add(inUnit(req.MapY), "mapY must be from 0 to 1")
	if len(problems) > 0 {
		return entry{}, model.APIError{Code: model.ErrInvalidPOI, Message: strings.Join(problems, "; ")}
	}

	e := entry{
		id:         id,
		name:       name,
		hint:       hint,
		kind:       req.Kind,
		capturable: req.Capturable,
		mapX:       req.MapX,
		mapY:       req.MapY,
	}
	if req.BossID != nil {
		boss := v.bossOf(*req.BossID)
		if boss == nil {
			return entry{}, model.APIError{
				Code:    model.ErrUnknownBoss,
				Message: fmt.Sprintf("boss %q has no question pool", *req.BossID),
			}
		}
		e.bossID = copyBoss(req.BossID)
		e.boss = boss
	}
	return e, nil
}

// restore checks a saved POI. It is as strict as Put about everything but the
// boss.
func (v *Venue) restore(record model.POIRecord) (entry, error) {
	req := model.POIRequest{
		Name: record.Name, Hint: record.Hint, Kind: record.Kind, Capturable: record.Capturable,
		MapX: record.MapX, MapY: record.MapY,
	}
	e, err := v.build(record.ID, req)
	if err != nil {
		return entry{}, err
	}
	if record.BossID != nil {
		e.bossID = copyBoss(record.BossID)
		e.boss = v.bossOf(*record.BossID)
	}
	e.savedHash = slices.Clone(record.TabletTokenHash)
	return e, nil
}

// checkBooth refuses a booth when another POI is already the booth.
func checkBooth(id model.POIID, kind model.POIKind, others []entry) error {
	if kind != model.POIBooth {
		return nil
	}
	for _, other := range others {
		if other.id != id && other.kind == model.POIBooth {
			return model.APIError{
				Code:    model.ErrBoothExists,
				Message: fmt.Sprintf("%q is already the booth; change its kind first", other.id),
			}
		}
	}
	return nil
}

// checkIdle refuses a POI where a round is forming or running.
func (v *Venue) checkIdle(id model.POIID) error {
	if busy := v.linkSet().Busy; busy != nil && busy.Busy(id) {
		return model.APIError{
			Code:    model.ErrPOIBusy,
			Message: fmt.Sprintf("a round is forming or running at %q; try again when it is over", id),
		}
	}
	return nil
}

// admin makes the admin's view of a POI.
func (v *Venue) admin(e entry) model.AdminPOI {
	links := v.linkSet()
	out := model.AdminPOI{
		ID:         e.id,
		Name:       e.name,
		Hint:       e.hint,
		Kind:       e.kind,
		BossID:     copyBoss(e.bossID),
		Capturable: e.capturable,
		MapX:       e.mapX,
		MapY:       e.mapY,
	}
	if links.Tablets != nil {
		out.TabletPaired = links.Tablets.Paired(e.id)
	} else {
		out.TabletPaired = len(e.savedHash) > 0
	}
	if links.Booth != nil {
		if link, ok := links.Booth.BoothURL(e.id); ok && e.kind == model.POIBooth {
			out.BoothURL = &link
		}
	}
	return out
}

// bossOf returns the boss with that id if it has a pool.
func (v *Venue) bossOf(id model.BossID) *model.Boss {
	pool, ok := v.pools.Pool(id)
	if !ok {
		return nil
	}
	return &model.Boss{ID: pool.BossID, Name: pool.BossName}
}

// index returns where a POI is in the list, or -1. The caller holds mu.
func (v *Venue) index(id model.POIID) int {
	return slices.IndexFunc(v.pois, func(e entry) bool { return e.id == id })
}

func (v *Venue) linkSet() Links {
	if links := v.links.Load(); links != nil {
		return *links
	}
	return Links{}
}

func inUnit(f float64) bool {
	return !math.IsNaN(f) && f >= 0 && f <= 1
}

func copyBoss(id *model.BossID) *model.BossID {
	if id == nil {
		return nil
	}
	return new(*id)
}
