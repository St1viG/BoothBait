package main

import (
	"net/url"
	"strings"
	"testing"
	"time"

	"BoothBait/internal/model"
	"BoothBait/internal/qr"
)

type spot struct{}

func (spot) POI(id model.POIID) (model.POI, bool) {
	return model.POI{ID: id, Kind: model.POISpot}, true
}

func env(values map[string]string) func(string) string {
	return func(name string) string { return values[name] }
}

func TestRunPrintsLinksTheServerAccepts(t *testing.T) {
	values := map[string]string{"PUBLIC_URL": "https://game.example", "QR_SECRET": "a secret for the tests"}
	var out strings.Builder
	if err := run([]string{"hall-a", "hall-b"}, env(values), &out); err != nil {
		t.Fatal(err)
	}
	lines := strings.Split(strings.TrimSpace(out.String()), "\n")
	if len(lines) != 2 {
		t.Fatalf("output = %q, want two lines", out.String())
	}

	public, err := url.Parse(values["PUBLIC_URL"])
	if err != nil {
		t.Fatal(err)
	}
	server := qr.NewCodes(qr.Key(values["QR_SECRET"]), public, spot{}, nil)
	server.FixSpotCodes()
	for i, want := range []model.POIID{"hall-a", "hall-b"} {
		_, link, _ := strings.Cut(lines[i], "\t")
		parsed, err := url.Parse(link)
		if err != nil {
			t.Fatal(err)
		}
		if got, err := server.POI(parsed.Query().Get("code"), time.Now()); err != nil || got != want {
			t.Errorf("line %q: POI = %q, %v, want %s", lines[i], got, err, want)
		}
	}
}

func TestRunNeedsSettingsAndPOIs(t *testing.T) {
	full := map[string]string{"PUBLIC_URL": "https://game.example", "QR_SECRET": "a secret for the tests"}
	for name, values := range map[string]map[string]string{
		"no secret": {"PUBLIC_URL": "https://game.example"},
		"no URL":    {"QR_SECRET": "a secret for the tests"},
	} {
		if err := run([]string{"hall-a"}, env(values), &strings.Builder{}); err == nil {
			t.Errorf("%s: no error", name)
		}
	}
	if err := run(nil, env(full), &strings.Builder{}); err == nil {
		t.Error("no POIs: no error")
	}
}
