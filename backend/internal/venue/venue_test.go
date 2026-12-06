package venue

import (
	"errors"
	"fmt"
	"maps"
	"math"
	"reflect"
	"strings"
	"sync"
	"testing"

	"BoothBait/internal/model"
)

// fakePools has a pool for each boss in names.
type fakePools struct {
	mu    sync.Mutex
	names map[model.BossID]string
}

func newPools() *fakePools {
	return &fakePools{names: map[model.BossID]string{
		"clion": "CLion", "pycharm": "PyCharm", "rustrover": "RustRover",
	}}
}

func (p *fakePools) Pool(boss model.BossID) (model.QuestionPool, bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	name, ok := p.names[boss]
	return model.QuestionPool{BossID: boss, BossName: name}, ok
}

func (p *fakePools) Summaries() []model.PoolSummary {
	p.mu.Lock()
	defer p.mu.Unlock()
	var out []model.PoolSummary
	for _, id := range []model.BossID{"clion", "intellij-idea", "pycharm", "rustrover"} {
		if name, ok := p.names[id]; ok {
			out = append(out, model.PoolSummary{BossID: id, BossName: name})
		}
	}
	return out
}

func (p *fakePools) set(boss model.BossID, name string) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if name == "" {
		delete(p.names, boss)
		return
	}
	p.names[boss] = name
}

type fakeBusy struct {
	mu   sync.Mutex
	busy map[model.POIID]bool
}

func (b *fakeBusy) Busy(poi model.POIID) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.busy[poi]
}

func (b *fakeBusy) set(poi model.POIID, busy bool) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.busy == nil {
		b.busy = map[model.POIID]bool{}
	}
	b.busy[poi] = busy
}

type fakeTablets struct {
	mu       sync.Mutex
	hashes   map[model.POIID][]byte
	unpaired []model.POIID
}

func (t *fakeTablets) Paired(poi model.POIID) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	return len(t.hashes[poi]) > 0
}

func (t *fakeTablets) TokenHash(poi model.POIID) []byte {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.hashes[poi]
}

func (t *fakeTablets) Unpair(poi model.POIID) {
	t.mu.Lock()
	defer t.mu.Unlock()
	delete(t.hashes, poi)
	t.unpaired = append(t.unpaired, poi)
}

func (t *fakeTablets) pair(poi model.POIID, hash string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.hashes == nil {
		t.hashes = map[model.POIID][]byte{}
	}
	t.hashes[poi] = []byte(hash)
}

type fakeBooth struct{}

func (fakeBooth) BoothURL(poi model.POIID) (string, bool) {
	if poi == BoothID {
		return "https://example.test/scan?code=booth", true
	}
	return "", false
}

func newVenue(t *testing.T, saved ...model.POIRecord) (*Venue, *fakePools) {
	t.Helper()
	pools := newPools()
	v, err := New(saved, pools)
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	return v, pools
}

func request(name string) model.POIRequest {
	return model.POIRequest{Name: name, Kind: model.POISpot, Capturable: true, MapX: 0.25, MapY: 0.75}
}

func withBoss(req model.POIRequest, boss model.BossID) model.POIRequest {
	req.BossID = &boss
	return req
}

func apiCode(t *testing.T, err error) (model.ErrorCode, string) {
	t.Helper()
	var apiErr model.APIError
	if !errors.As(err, &apiErr) {
		t.Fatalf("error = %v, want a model.APIError", err)
	}
	return apiErr.Code, apiErr.Message
}

func wantCode(t *testing.T, err error, code model.ErrorCode) string {
	t.Helper()
	got, message := apiCode(t, err)
	if got != code {
		t.Fatalf("error code = %q (%s), want %q", got, message, code)
	}
	return message
}

func TestNewVenueHasAPlayableBooth(t *testing.T) {
	v, _ := newVenue(t)
	poi, ok := v.POI(BoothID)
	if !ok {
		t.Fatal("no booth in a fresh venue")
	}
	if poi.Kind != model.POIBooth || !poi.Capturable || poi.Name == "" {
		t.Errorf("booth = %+v, want a capturable booth with a name", poi)
	}
	if poi.Boss == nil || poi.Boss.ID != "clion" || poi.Boss.Name != "CLion" {
		t.Errorf("booth boss = %+v, want the first boss with a pool", poi.Boss)
	}
	if poi.MapX < 0 || poi.MapX > 1 || poi.MapY < 0 || poi.MapY > 1 {
		t.Errorf("booth is off the map at %v, %v", poi.MapX, poi.MapY)
	}
	if poi.RoundStatus != model.POIIdle || poi.Holder != nil {
		t.Errorf("booth has live state: %+v", poi)
	}
	if got := v.POIs(); len(got) != 1 {
		t.Errorf("POIs() = %d, want only the booth", len(got))
	}
}

func TestNewVenueWithoutPoolsHasABoothWithoutBoss(t *testing.T) {
	v, err := New(nil, &fakePools{names: map[model.BossID]string{}})
	if err != nil {
		t.Fatal(err)
	}
	if poi, _ := v.POI(BoothID); poi.Boss != nil {
		t.Errorf("boss = %+v, want none", poi.Boss)
	}
}

func TestPOIOfUnknownID(t *testing.T) {
	v, _ := newVenue(t)
	if _, ok := v.POI("nowhere"); ok {
		t.Error("found a POI that does not exist")
	}
}

func TestPutCreatesAndReplaces(t *testing.T) {
	v, _ := newVenue(t)
	hall := withBoss(request("  Hall 2 "), "pycharm")
	hall.Hint = "  By the stairs  "
	created, err := v.Put("hall-2", hall)
	if err != nil {
		t.Fatalf("Put: %v", err)
	}
	want := model.AdminPOI{
		ID: "hall-2", Name: "Hall 2", Hint: "By the stairs", Kind: model.POISpot, BossID: new(model.BossID("pycharm")),
		Capturable: true, MapX: 0.25, MapY: 0.75,
	}
	if !reflect.DeepEqual(created, want) {
		t.Errorf("Put = %+v, want %+v", created, want)
	}
	poi, ok := v.POI("hall-2")
	if !ok || poi.Boss == nil || poi.Boss.Name != "PyCharm" || poi.Name != "Hall 2" || poi.Hint != "By the stairs" {
		t.Errorf("POI = %+v, %v", poi, ok)
	}

	// Replacing changes every field, and drops the boss when none is given.
	replaced, err := v.Put("hall-2", model.POIRequest{Name: "Lounge", Kind: model.POISpot, MapX: 1, MapY: 0})
	if err != nil {
		t.Fatalf("Put (replace): %v", err)
	}
	if replaced.Name != "Lounge" || replaced.BossID != nil || replaced.Capturable || replaced.MapX != 1 || replaced.MapY != 0 {
		t.Errorf("replaced = %+v", replaced)
	}
	if poi, _ := v.POI("hall-2"); poi.Boss != nil || poi.Capturable {
		t.Errorf("POI after replace = %+v", poi)
	}
	if got := len(v.POIs()); got != 2 {
		t.Errorf("%d POIs, want 2 (replaced, not added)", got)
	}
}

func TestPOIsKeepTheOrderTheyWereMade(t *testing.T) {
	v, _ := newVenue(t)
	for _, id := range []model.POIID{"zeta", "alpha", "mid"} {
		if _, err := v.Put(id, request(string(id))); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := v.Put("alpha", request("Alpha again")); err != nil {
		t.Fatal(err)
	}
	var ids []model.POIID
	for _, poi := range v.POIs() {
		ids = append(ids, poi.ID)
	}
	if want := []model.POIID{BoothID, "zeta", "alpha", "mid"}; !reflect.DeepEqual(ids, want) {
		t.Errorf("order = %v, want %v", ids, want)
	}
}

func TestPutInvalidPOI(t *testing.T) {
	tooLong := strings.Repeat("a", 41)
	tests := []struct {
		name string
		id   model.POIID
		req  model.POIRequest
		want []string
	}{
		{"upper case id", "Hall", request("Hall"), []string{"id"}},
		{"id with space", "hall 2", request("Hall"), []string{"id"}},
		{"id with underscore", "hall_2", request("Hall"), []string{"id"}},
		{"id with dot", "hall.2", request("Hall"), []string{"id"}},
		{"id with slash", "a/b", request("Hall"), []string{"id"}},
		{"empty id", "", request("Hall"), []string{"id"}},
		{"leading hyphen", "-hall", request("Hall"), []string{"id"}},
		{"double hyphen", "hall--2", request("Hall"), []string{"id"}},
		{"long id", model.POIID(tooLong), request("Hall"), []string{"id"}},
		{"non ascii id", "hälle", request("Hall"), []string{"id"}},
		{"empty name", "hall", request("   "), []string{"name must not be empty"}},
		{"long name", "hall", request(strings.Repeat("n", 61)), []string{"name must be at most"}},
		{"long hint", "hall", model.POIRequest{Name: "Hall", Kind: model.POISpot, Hint: strings.Repeat("é", 121)}, []string{"hint must be at most"}},
		{"bad kind", "hall", model.POIRequest{Name: "Hall", Kind: "castle"}, []string{"kind"}},
		{"no kind", "hall", model.POIRequest{Name: "Hall"}, []string{"kind"}},
		{"x negative", "hall", model.POIRequest{Name: "Hall", Kind: model.POISpot, MapX: -0.1}, []string{"mapX"}},
		{"x above one", "hall", model.POIRequest{Name: "Hall", Kind: model.POISpot, MapX: 1.1}, []string{"mapX"}},
		{"y negative", "hall", model.POIRequest{Name: "Hall", Kind: model.POISpot, MapY: -1}, []string{"mapY"}},
		{"y above one", "hall", model.POIRequest{Name: "Hall", Kind: model.POISpot, MapY: 2}, []string{"mapY"}},
		{"x NaN", "hall", model.POIRequest{Name: "Hall", Kind: model.POISpot, MapX: math.NaN()}, []string{"mapX"}},
		{"y infinite", "hall", model.POIRequest{Name: "Hall", Kind: model.POISpot, MapY: math.Inf(1)}, []string{"mapY"}},
		{"everything wrong", "Hall 2", model.POIRequest{Kind: "x", MapX: 3, MapY: -3},
			[]string{"id", "name", "kind", "mapX", "mapY"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			v, _ := newVenue(t)
			before := v.Records()
			_, err := v.Put(tt.id, tt.req)
			message := wantCode(t, err, model.ErrInvalidPOI)
			for _, want := range tt.want {
				if !strings.Contains(message, want) {
					t.Errorf("message %q does not name %q", message, want)
				}
			}
			if !reflect.DeepEqual(v.Records(), before) {
				t.Error("a refused Put changed the venue")
			}
		})
	}
}

func TestPutAcceptsTheEdgesOfTheMap(t *testing.T) {
	v, _ := newVenue(t)
	for _, x := range []float64{0, 1} {
		req := request("Edge")
		req.MapX, req.MapY = x, x
		if _, err := v.Put(model.POIID(fmt.Sprintf("edge-%v", x)), req); err != nil {
			t.Errorf("Put at %v: %v", x, err)
		}
	}
	if _, err := v.Put("a", request("A")); err != nil {
		t.Errorf("one character id: %v", err)
	}
	if _, err := v.Put(model.POIID(strings.Repeat("b", 40)), request("B")); err != nil {
		t.Errorf("40 character id: %v", err)
	}
}

func TestPutUnknownBoss(t *testing.T) {
	v, pools := newVenue(t)
	for _, boss := range []model.BossID{"goland", "", "CLion"} {
		_, err := v.Put("hall", withBoss(request("Hall"), boss))
		wantCode(t, err, model.ErrUnknownBoss)
	}
	if _, ok := v.POI("hall"); ok {
		t.Error("a POI with an unknown boss was made")
	}

	// A boss whose pool was removed no longer counts.
	pools.set("pycharm", "")
	_, err := v.Put("hall", withBoss(request("Hall"), "pycharm"))
	wantCode(t, err, model.ErrUnknownBoss)

	// A new pool does.
	pools.set("intellij-idea", "IntelliJ IDEA")
	if _, err := v.Put("hall", withBoss(request("Hall"), "intellij-idea")); err != nil {
		t.Errorf("boss with a new pool: %v", err)
	}
}

func TestPutBoothExists(t *testing.T) {
	v, _ := newVenue(t)
	req := request("Second booth")
	req.Kind = model.POIBooth
	message := wantCode(t, mustFail(v.Put("booth-2", req)), model.ErrBoothExists)
	if !strings.Contains(message, string(BoothID)) {
		t.Errorf("message %q does not name the booth", message)
	}

	// The booth may be replaced, and may move to another id once it is no booth.
	req.Name = "Renamed booth"
	if _, err := v.Put(BoothID, req); err != nil {
		t.Errorf("replacing the booth: %v", err)
	}
	if _, err := v.Put(BoothID, request("Spot now")); err != nil {
		t.Fatalf("turning the booth into a spot: %v", err)
	}
	if _, err := v.Put("booth-2", req); err != nil {
		t.Errorf("a new booth once there is none: %v", err)
	}
	if _, err := v.Put(BoothID, req); err == nil {
		t.Error("two booths")
	} else {
		wantCode(t, err, model.ErrBoothExists)
	}
}

func mustFail(_ model.AdminPOI, err error) error { return err }

func TestPutAndDeleteRefuseABusyPOI(t *testing.T) {
	v, _ := newVenue(t)
	busy := &fakeBusy{}
	v.Attach(Links{Busy: busy})
	if _, err := v.Put("hall", request("Hall")); err != nil {
		t.Fatal(err)
	}
	before := v.Records()

	busy.set("hall", true)
	wantCode(t, mustFail(v.Put("hall", request("Renamed"))), model.ErrPOIBusy)
	wantCode(t, v.Delete("hall"), model.ErrPOIBusy)
	if !reflect.DeepEqual(v.Records(), before) {
		t.Error("a refused change was applied")
	}

	// Another POI is not affected, and the busy one is free again afterwards.
	if _, err := v.Put("other", request("Other")); err != nil {
		t.Errorf("Put at an idle POI: %v", err)
	}
	busy.set("hall", false)
	if _, err := v.Put("hall", request("Renamed")); err != nil {
		t.Errorf("Put after the round: %v", err)
	}
	if err := v.Delete("hall"); err != nil {
		t.Errorf("Delete after the round: %v", err)
	}
}

func TestPutNewPOIIgnoresBusy(t *testing.T) {
	v, _ := newVenue(t)
	busy := &fakeBusy{}
	busy.set("new", true)
	v.Attach(Links{Busy: busy})
	if _, err := v.Put("new", request("New")); err != nil {
		t.Errorf("creating a POI that no round can be at: %v", err)
	}
}

func TestDelete(t *testing.T) {
	v, _ := newVenue(t)
	tablets := &fakeTablets{}
	v.Attach(Links{Tablets: tablets})
	if _, err := v.Put("hall", request("Hall")); err != nil {
		t.Fatal(err)
	}
	tablets.pair("hall", "hash")

	wantCode(t, v.Delete("nowhere"), model.ErrNotFound)
	if err := v.Delete("hall"); err != nil {
		t.Fatalf("Delete: %v", err)
	}
	if _, ok := v.POI("hall"); ok {
		t.Error("POI still there")
	}
	if !reflect.DeepEqual(tablets.unpaired, []model.POIID{"hall"}) {
		t.Errorf("unpaired = %v, want the deleted POI", tablets.unpaired)
	}
	wantCode(t, v.Delete("hall"), model.ErrNotFound)

	// The booth can go too; the list is then empty and not null.
	if err := v.Delete(BoothID); err != nil {
		t.Fatal(err)
	}
	if list := v.List(); list.POIs == nil || len(list.POIs) != 0 {
		t.Errorf("POIs = %#v, want an empty list", list.POIs)
	}
}

func TestListHasBossesWithPoolsAndLiveFields(t *testing.T) {
	v, _ := newVenue(t)
	tablets := &fakeTablets{}
	v.Attach(Links{Tablets: tablets, Booth: fakeBooth{}})
	if _, err := v.Put("hall", withBoss(request("Hall"), "rustrover")); err != nil {
		t.Fatal(err)
	}
	tablets.pair("hall", "hash")

	list := v.List()
	wantBosses := []model.Boss{{ID: "clion", Name: "CLion"}, {ID: "pycharm", Name: "PyCharm"}, {ID: "rustrover", Name: "RustRover"}}
	if !reflect.DeepEqual(list.Bosses, wantBosses) {
		t.Errorf("Bosses = %+v, want %+v", list.Bosses, wantBosses)
	}
	if len(list.POIs) != 2 {
		t.Fatalf("%d POIs, want 2", len(list.POIs))
	}
	booth, hall := list.POIs[0], list.POIs[1]
	if booth.ID != BoothID || booth.TabletPaired || booth.BoothURL == nil || *booth.BoothURL != "https://example.test/scan?code=booth" {
		t.Errorf("booth = %+v", booth)
	}
	if hall.ID != "hall" || !hall.TabletPaired || hall.BoothURL != nil || hall.BossID == nil || *hall.BossID != "rustrover" {
		t.Errorf("hall = %+v", hall)
	}
}

func TestListWithoutLinks(t *testing.T) {
	v, _ := newVenue(t)
	list := v.List()
	if list.POIs[0].TabletPaired || list.POIs[0].BoothURL != nil {
		t.Errorf("booth = %+v, want no tablet and no link", list.POIs[0])
	}
	v2, err := New(nil, &fakePools{})
	if err != nil {
		t.Fatal(err)
	}
	if list := v2.List(); list.Bosses == nil || len(list.Bosses) != 0 {
		t.Errorf("Bosses = %#v, want an empty list", list.Bosses)
	}
}

func TestBoothURLOnlyForTheBooth(t *testing.T) {
	// A links source that answers for any POI must still only show the booth's.
	v, _ := newVenue(t)
	v.Attach(Links{Booth: allBooth{}})
	if _, err := v.Put("hall", request("Hall")); err != nil {
		t.Fatal(err)
	}
	for _, poi := range v.List().POIs {
		if (poi.Kind == model.POIBooth) != (poi.BoothURL != nil) {
			t.Errorf("%s (%s) has boothUrl %v", poi.ID, poi.Kind, poi.BoothURL)
		}
	}
}

type allBooth struct{}

func (allBooth) BoothURL(poi model.POIID) (string, bool) { return "https://x/" + string(poi), true }

func TestRecordsRoundTrip(t *testing.T) {
	v, _ := newVenue(t)
	tablets := &fakeTablets{}
	v.Attach(Links{Tablets: tablets})
	if _, err := v.Put("hall", withBoss(request("Hall"), "pycharm")); err != nil {
		t.Fatal(err)
	}
	if _, err := v.Put("lounge", model.POIRequest{Name: "Lounge", Kind: model.POISpot, MapX: 0.1, MapY: 0.9}); err != nil {
		t.Fatal(err)
	}
	tablets.pair("hall", "hash-of-hall")

	records := v.Records()
	if len(records) != 3 {
		t.Fatalf("%d records, want 3", len(records))
	}
	if string(records[1].TabletTokenHash) != "hash-of-hall" || records[2].TabletTokenHash != nil {
		t.Errorf("tablet hashes = %q, %q", records[1].TabletTokenHash, records[2].TabletTokenHash)
	}

	restored, err := New(records, newPools())
	if err != nil {
		t.Fatalf("New from records: %v", err)
	}
	if got := restored.Records(); !reflect.DeepEqual(got, records) {
		t.Errorf("round trip:\n got %+v\nwant %+v", got, records)
	}
	if !reflect.DeepEqual(restored.POIs(), v.POIs()) {
		t.Errorf("POIs differ after the round trip:\n got %+v\nwant %+v", restored.POIs(), v.POIs())
	}
	// The saved tablet shows as paired before Tablets is attached.
	if list := restored.List(); !list.POIs[1].TabletPaired || list.POIs[2].TabletPaired {
		t.Errorf("paired flags = %v, %v", list.POIs[1].TabletPaired, list.POIs[2].TabletPaired)
	}
	// Records are copies.
	records[0].Name = "changed"
	if poi, _ := restored.POI(BoothID); poi.Name == "changed" {
		t.Error("restored venue shares memory with the records")
	}
}

func TestRestoredEmptyListGetsTheDefaultBooth(t *testing.T) {
	v, _ := newVenue(t, []model.POIRecord{}...)
	if _, ok := v.POI(BoothID); !ok {
		t.Error("no booth after restoring nothing")
	}
}

func TestRestoreDoesNotSeedWhenThereAreSavedPOIs(t *testing.T) {
	v, _ := newVenue(t, model.POIRecord{ID: "hall", Name: "Hall", Kind: model.POISpot})
	if _, ok := v.POI(BoothID); ok {
		t.Error("a booth was added to saved POIs")
	}
}

func TestRestoreKeepsAPOIWhosePoolIsGone(t *testing.T) {
	gone := model.BossID("goland")
	v, _ := newVenue(t, model.POIRecord{ID: "hall", Name: "Hall", Kind: model.POISpot, BossID: &gone})
	poi, ok := v.POI("hall")
	if !ok || poi.Boss != nil {
		t.Errorf("POI = %+v, %v; want it without a boss", poi, ok)
	}
	// The boss is kept for the next save, and for the admin to see.
	if got := v.Records()[0].BossID; got == nil || *got != gone {
		t.Errorf("saved boss = %v, want goland", got)
	}
	if got := v.List().POIs[0].BossID; got == nil || *got != gone {
		t.Errorf("listed boss = %v, want goland", got)
	}
}

func TestRestoreRefusesBadRecords(t *testing.T) {
	booth := func(id model.POIID) model.POIRecord {
		return model.POIRecord{ID: id, Name: "Booth", Kind: model.POIBooth}
	}
	tests := []struct {
		name    string
		records []model.POIRecord
	}{
		{"bad id", []model.POIRecord{{ID: "Bad ID", Name: "x", Kind: model.POISpot}}},
		{"no name", []model.POIRecord{{ID: "a", Kind: model.POISpot}}},
		{"bad kind", []model.POIRecord{{ID: "a", Name: "x", Kind: "castle"}}},
		{"off the map", []model.POIRecord{{ID: "a", Name: "x", Kind: model.POISpot, MapX: 2}}},
		{"twice", []model.POIRecord{
			{ID: "a", Name: "x", Kind: model.POISpot}, {ID: "a", Name: "y", Kind: model.POISpot},
		}},
		{"two booths", []model.POIRecord{booth("a"), booth("b")}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if _, err := New(tt.records, newPools()); err == nil {
				t.Error("New accepted the records")
			}
		})
	}
}

func TestPutKeepsTheSavedTabletUntilAttached(t *testing.T) {
	saved := model.POIRecord{ID: "hall", Name: "Hall", Kind: model.POISpot, TabletTokenHash: []byte("h")}
	v, _ := newVenue(t, saved)
	if _, err := v.Put("hall", request("Hall 2")); err != nil {
		t.Fatal(err)
	}
	if got := v.Records()[0].TabletTokenHash; string(got) != "h" {
		t.Errorf("tablet hash = %q, want it kept when the POI is replaced", got)
	}
}

func TestSyncBosses(t *testing.T) {
	v, pools := newVenue(t)
	if _, err := v.Put("hall", withBoss(request("Hall"), "pycharm")); err != nil {
		t.Fatal(err)
	}
	calls := 0
	v.Subscribe(func() { calls++ })

	v.SyncBosses()
	if calls != 0 {
		t.Errorf("%d notifications with nothing changed", calls)
	}

	pools.set("pycharm", "PyCharm Pro")
	v.SyncBosses()
	if poi, _ := v.POI("hall"); poi.Boss == nil || poi.Boss.Name != "PyCharm Pro" {
		t.Errorf("boss = %+v, want the new name", poi.Boss)
	}
	if calls != 1 {
		t.Errorf("%d notifications, want 1", calls)
	}

	pools.set("pycharm", "")
	v.SyncBosses()
	if poi, _ := v.POI("hall"); poi.Boss != nil {
		t.Errorf("boss = %+v, want none once the pool is gone", poi.Boss)
	}
	if got := v.Records()[1].BossID; got == nil || *got != "pycharm" {
		t.Errorf("saved boss = %v, want it kept", got)
	}

	pools.set("pycharm", "PyCharm")
	v.SyncBosses()
	if poi, _ := v.POI("hall"); poi.Boss == nil {
		t.Error("boss not back with its pool")
	}
	if calls != 3 {
		t.Errorf("%d notifications, want 3", calls)
	}
}

func TestVenueNotifiesTheHookThenListeners(t *testing.T) {
	v, _ := newVenue(t)
	var order []string
	v.SetChanged(func(records []model.POIRecord) {
		order = append(order, fmt.Sprintf("hook %d", len(records)))
	})
	cancel := v.Subscribe(func() { order = append(order, "a") })
	v.Subscribe(func() { order = append(order, "b") })

	if _, err := v.Put("hall", request("Hall")); err != nil {
		t.Fatal(err)
	}
	cancel()
	if err := v.Delete("hall"); err != nil {
		t.Fatal(err)
	}
	// Refused changes tell nobody.
	_, _ = v.Put("Bad", request("Bad"))
	_ = v.Delete("nowhere")

	want := []string{"hook 2", "a", "b", "hook 1", "b"}
	if !reflect.DeepEqual(order, want) {
		t.Errorf("calls = %v, want %v", order, want)
	}
}

func TestListenersMayReadTheVenue(t *testing.T) {
	v, _ := newVenue(t)
	seen := 0
	v.Subscribe(func() { seen = len(v.POIs()) + len(v.List().POIs) + len(v.Records()) })
	if _, err := v.Put("hall", request("Hall")); err != nil {
		t.Fatal(err)
	}
	if seen != 6 {
		t.Errorf("listener saw %d, want 6", seen)
	}
}

func TestResultsAreCopies(t *testing.T) {
	v, _ := newVenue(t)
	poi, _ := v.POI(BoothID)
	poi.Boss.Name = "changed"
	poi.Name = "changed"
	list := v.List()
	*list.POIs[0].BossID = "changed"
	records := v.Records()
	*records[0].BossID = "changed"

	again, _ := v.POI(BoothID)
	if again.Name == "changed" || again.Boss.Name == "changed" || *v.List().POIs[0].BossID == "changed" ||
		*v.Records()[0].BossID == "changed" {
		t.Error("the venue changed through a copy")
	}

	// And a request's boss pointer is not kept.
	boss := model.BossID("pycharm")
	if _, err := v.Put("hall", model.POIRequest{Name: "Hall", Kind: model.POISpot, BossID: &boss}); err != nil {
		t.Fatal(err)
	}
	boss = "changed"
	if got := v.Records()[1].BossID; *got != "pycharm" {
		t.Errorf("boss = %q, want pycharm", *got)
	}
}

// slowBusy stands for the rounds: asked while they hold their lock, it reads the
// venue, as game.Rounds does.
type slowBusy struct{ v *Venue }

func (b slowBusy) Busy(poi model.POIID) bool {
	_, _ = b.v.POI(poi)
	return false
}

func TestVenueConcurrentUse(t *testing.T) {
	v, _ := newVenue(t)
	v.Attach(Links{Busy: slowBusy{v}, Tablets: &fakeTablets{}, Booth: fakeBooth{}})
	var changes sync.Mutex
	count := 0
	v.Subscribe(func() { changes.Lock(); count++; changes.Unlock() })

	var wg sync.WaitGroup
	for i := range 8 {
		id := model.POIID(fmt.Sprintf("poi-%d", i))
		wg.Go(func() {
			for j := range 50 {
				if _, err := v.Put(id, withBoss(request(fmt.Sprintf("POI %d/%d", i, j)), "clion")); err != nil {
					t.Errorf("Put: %v", err)
				}
				if j%10 == 9 {
					if err := v.Delete(id); err != nil {
						t.Errorf("Delete: %v", err)
					}
				}
				v.SyncBosses()
			}
		})
		wg.Go(func() {
			for range 200 {
				v.POI(id)
				v.POIs()
				v.List()
				v.Records()
			}
		})
	}
	wg.Wait()

	if got := len(v.POIs()); got != 1 {
		t.Errorf("%d POIs left, want only the booth", got)
	}
	changes.Lock()
	defer changes.Unlock()
	if count != 8*(50+5) {
		t.Errorf("%d notifications, want %d", count, 8*55)
	}
}

func TestHintsSurviveARestart(t *testing.T) {
	v, pools := newVenue(t)
	req := request("Hall")
	req.Hint = strings.Repeat("é", 120)
	if _, err := v.Put("hall", req); err != nil {
		t.Fatalf("a hint of 120 characters: %v", err)
	}
	restored, err := New(v.Records(), pools)
	if err != nil {
		t.Fatal(err)
	}
	if poi, _ := restored.POI("hall"); poi.Hint != req.Hint {
		t.Errorf("hint after a restart = %q", poi.Hint)
	}
}

func TestNewWithStonesSeedsFourSpotsOnANewServer(t *testing.T) {
	pools := newPools()
	pools.set("intellij-idea", "IntelliJ IDEA")
	pools.set("webstorm", "WebStorm")
	v, err := NewWithStones(nil, pools)
	if err != nil {
		t.Fatal(err)
	}
	want := map[model.POIID]model.BossID{
		"spot-1": "intellij-idea", "spot-2": "webstorm", "spot-3": "clion", "spot-4": "pycharm",
	}
	got := map[model.POIID]model.BossID{}
	for _, poi := range v.POIs() {
		if poi.Kind == model.POISpot && poi.Boss != nil {
			got[poi.ID] = poi.Boss.ID
		}
	}
	if !maps.Equal(got, want) {
		t.Errorf("spots = %v, want %v", got, want)
	}
	if _, ok := v.POI(BoothID); !ok {
		t.Error("the booth is gone")
	}
}

func TestNewWithStonesKeepsSavedPOIs(t *testing.T) {
	saved := []model.POIRecord{{ID: BoothID, Name: "Booth", Kind: model.POIBooth}}
	v, err := NewWithStones(saved, newPools())
	if err != nil {
		t.Fatal(err)
	}
	if got := len(v.POIs()); got != 1 {
		t.Errorf("%d POIs, want only the saved booth", got)
	}
}

func TestNewWithStonesSkipsABossWithoutAPool(t *testing.T) {
	v, err := NewWithStones(nil, newPools()) // no webstorm, no intellij-idea
	if err != nil {
		t.Fatal(err)
	}
	if _, ok := v.POI("spot-2"); ok {
		t.Error("spot-2 exists although webstorm has no pool")
	}
	if _, ok := v.POI("spot-3"); !ok {
		t.Error("spot-3 is missing")
	}
}
