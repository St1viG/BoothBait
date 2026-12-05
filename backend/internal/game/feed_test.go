package game

import (
	"slices"
	"testing"
	"testing/synctest"
	"time"

	"BoothBait/internal/model"
)

// feedWorld is a world whose clock publishes through a feed.
type feedWorld struct {
	clockWorld
	feed *Feed
}

func newFeedWorldWith(t *testing.T, configure func(*model.Config)) feedWorld {
	t.Helper()
	w := newWorld(t)
	if configure != nil {
		configure(&w.settings.config)
	}
	feed := NewFeed(FeedDeps{Venue: w.venue, Names: w.names}, nil)
	clock := NewClock(w.rounds.deps, feed.Wrap(w.wire), model.State{})
	t.Cleanup(clock.Close)
	w.rounds = clock.Rounds()
	return feedWorld{clockWorld{w, clock}, feed}
}

func inFeed(t *testing.T, test func(t *testing.T, w feedWorld)) {
	t.Helper()
	synctest.Test(t, func(t *testing.T) { test(t, newFeedWorldWith(t, nil)) })
}

// messages are the texts of the feed, oldest first.
func (f *Feed) messages() []string {
	var texts []string
	for _, e := range slices.Backward(f.Recent(0)) {
		texts = append(texts, e.Message)
	}
	return texts
}

func (f *Feed) kinds() []model.FeedKind {
	var kinds []model.FeedKind
	for _, e := range slices.Backward(f.Recent(0)) {
		kinds = append(kinds, e.Kind)
	}
	return kinds
}

func wantTexts(t *testing.T, got []string, want ...string) {
	t.Helper()
	if !slices.Equal(got, want) {
		t.Errorf("feed =\n  %q\nwant\n  %q", got, want)
	}
}

func TestFeedKeepsTheLatestEventsNewestFirst(t *testing.T) {
	feed := NewFeed(FeedDeps{Size: 3}, nil)
	for _, text := range []string{"a", "b", "c", "d", "e"} {
		feed.Add(model.FeedEvent{Kind: model.FeedGameStarted, Message: text, At: 5})
	}
	var got []string
	for _, e := range feed.Recent(0) {
		got = append(got, e.Message)
	}
	wantTexts(t, got, "e", "d", "c")
	if got := feed.Recent(2); len(got) != 2 || got[0].Message != "e" || got[1].Message != "d" {
		t.Errorf("Recent(2) = %+v, want e, d", got)
	}
	if got := feed.Recent(10); len(got) != 3 {
		t.Errorf("Recent(10) holds %d events, want 3", len(got))
	}
	wantTexts(t, feed.messages(), "c", "d", "e")
	records := feed.Records()
	if len(records) != 3 || records[0].Message != "c" {
		t.Errorf("Records() = %+v, want c, d, e oldest first", records)
	}
}

func TestFeedGivesEventsIDsAndTimes(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		feed := NewFeed(FeedDeps{}, nil)
		first := feed.Add(model.FeedEvent{Kind: model.FeedGameStarted, Message: "x"})
		second := feed.Add(model.FeedEvent{Kind: model.FeedGameStarted, Message: "y", At: 7})
		if first.ID == "" || first.ID == second.ID {
			t.Errorf("ids %q and %q, want two different ones", first.ID, second.ID)
		}
		if first.At == 0 || second.At != 7 {
			t.Errorf("times %d and %d, want now and 7", first.At, second.At)
		}
	})
}

func TestFeedRecentIsACopy(t *testing.T) {
	feed := NewFeed(FeedDeps{}, nil)
	feed.Add(model.FeedEvent{Message: "a", At: 1})
	feed.Recent(0)[0].Message = "changed"
	feed.Records()[0].Message = "changed"
	wantTexts(t, feed.messages(), "a")
}

func TestFeedIsRestoredAndKeepsCounting(t *testing.T) {
	saved := []model.FeedEvent{
		{ID: "e4", At: 1, Message: "old"},
		{ID: "e9", At: 2, Message: "newer"},
	}
	feed := NewFeed(FeedDeps{Size: 2}, saved)
	wantTexts(t, feed.messages(), "old", "newer")
	next := feed.Add(model.FeedEvent{Message: "new", At: 3})
	if next.ID != "e10" {
		t.Errorf("next id = %q, want e10, after the highest saved", next.ID)
	}
	wantTexts(t, feed.messages(), "newer", "new")

	small := NewFeed(FeedDeps{Size: 1}, saved)
	wantTexts(t, small.messages(), "newer")
}

func TestFeedClearKeepsCounting(t *testing.T) {
	feed := NewFeed(FeedDeps{}, nil)
	first := feed.Add(model.FeedEvent{Message: "a", At: 1})
	feed.Clear()
	if got := feed.Recent(0); len(got) != 0 {
		t.Errorf("Recent() after Clear = %+v, want none", got)
	}
	if again := feed.Add(model.FeedEvent{Message: "b", At: 1}); again.ID == first.ID {
		t.Errorf("id %q was used twice", again.ID)
	}
}

func TestFeedTellsWhatChanged(t *testing.T) {
	feed := NewFeed(FeedDeps{}, nil)
	changes := 0
	feed.SetChanged(func() { changes++ })
	feed.Add(model.FeedEvent{Message: "a", At: 1})
	feed.Clear()
	if changes != 2 {
		t.Errorf("changed %d times, want 2", changes)
	}
}

func TestFeedSendsEventsToTheDisplaysOnly(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		feed := NewFeed(FeedDeps{}, nil)
		feed.Wrap(w.wire)
		added := feed.Add(model.FeedEvent{Kind: model.FeedPlayerRegistered, Message: "hi"})
		feed.PlayerRegistered("Ana")

		sentEvents := payloads[model.FeedEvent](w.wire.take(), "displays")
		if len(sentEvents) != 2 || sentEvents[0] != added {
			t.Fatalf("sent %+v, want the event Add returned and one for Ana", sentEvents)
		}
		if sentEvents[1].Kind != model.FeedPlayerRegistered || *sentEvents[1].Username != "Ana" || sentEvents[1].Message != "Ana joined the game" {
			t.Errorf("registration event = %+v", sentEvents[1])
		}
	})
}

func TestFeedWrapPassesEverythingOnInOrder(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		wrapped := newFeedWorldWith(t, nil)
		plain := newClockWorld(t, model.State{}, nil)
		for _, w := range []clockWorld{wrapped.clockWorld, plain} {
			w.start()
			w.capture("ana", "lib")
			w.fight("hall", "bo")
			w.die("bo")
			w.mustPause()
			w.mustResume()
		}
		// Bar its own events, the feed's publisher sends what the plain one does.
		var got []string
		for _, message := range wrapped.wire.sent {
			if _, isEvent := message.payload.(model.FeedEvent); !isEvent {
				got = append(got, message.String())
			}
		}
		if want := lines(plain.wire.sent); !slices.Equal(got, want) {
			t.Errorf("wrapped publisher sent\n  %q\nwant\n  %q", got, want)
		}
	})
}

func TestFeedWritesTheGame(t *testing.T) {
	inFeed(t, func(t *testing.T, w feedWorld) {
		w.start()
		w.capture("ana", "lib") // running fight, then the flag
		w.pass(cooldown)        // let the cooldown pass
		w.fight("hall", "bo")   // a fight that is lost
		w.die("bo")
		w.fight("lib", "cy", "dee") // a group fight: Cy leaves, Dee goes on
		w.leave("cy")
		w.mustPause()
		w.mustResume()
		w.clock.ResetMap()

		wantTexts(t, w.feed.messages(),
			"The game has started",
			"Ana started a fight against CLion at Library",
			"Ana captured the CLion flag at Library",
			"Bo started a fight against PyCharm at Hall",
			"Bo was beaten by PyCharm at Hall",
			"Cy and Dee started a fight against CLion at Library",
			"Cy left the fight at Library",
			"The game is paused",
			"The game is on again",
			"The map was cleared by the staff",
		)
		wantKinds := []model.FeedKind{
			model.FeedGameStarted, model.FeedRoundStarted, model.FeedFlagCaptured,
			model.FeedRoundStarted, model.FeedPlayerDied,
			model.FeedRoundStarted, model.FeedPlayerLeft,
			model.FeedGamePaused, model.FeedGameResumed, model.FeedFlagsReset,
		}
		if got := w.feed.kinds(); !slices.Equal(got, wantKinds) {
			t.Errorf("kinds = %v, want %v", got, wantKinds)
		}

		capture := w.feed.Recent(0)[7]
		if capture.Kind != model.FeedFlagCaptured || capture.POIID == nil || *capture.POIID != "lib" || capture.Username == nil || *capture.Username != "Ana" {
			t.Errorf("capture event = %+v, want Ana at lib", capture)
		}
	})
}

func TestFeedSendsEachEventAfterItsMessage(t *testing.T) {
	inFeed(t, func(t *testing.T, w feedWorld) {
		w.start()
		w.capture("ana", "lib")
		var order []string
		for _, message := range w.wire.take() {
			switch p := message.payload.(type) {
			case model.Game:
				order = append(order, "game")
			case model.POI:
				order = append(order, "poi")
			case model.FeedEvent:
				order = append(order, string(p.Kind))
			}
		}
		want := []string{"game", "game_started", "poi", "flag_captured"}
		got := slices.DeleteFunc(slices.Clone(order), func(s string) bool { return s == "round_started" })
		if !slices.Equal(got, want) {
			t.Errorf("order = %v, want %v with round_started somewhere between", order, want)
		}
	})
}

func TestFeedIgnoresWhatIsNoNews(t *testing.T) {
	inFeed(t, func(t *testing.T, w feedWorld) {
		w.start()
		// Leaving during the join window, a settings change and a won fight that
		// takes no flag are not events.
		w.join("ana", "lib")
		w.leave("ana")
		w.clock.SettingsChanged()
		wantTexts(t, w.feed.messages(), "The game has started")
	})
}

func TestFeedAnnouncesATimeOfPeace(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newFeedWorldWith(t, func(c *model.Config) { peaces(c, time.Hour, 2*time.Hour) })
		w.start()
		w.pass(time.Hour)
		w.pass(time.Hour)
		wantTexts(t, w.feed.messages(),
			"The game has started",
			"A time of peace has begun",
			"The game is on again",
		)
	})
}

func TestFeedEmptiesOnAWipe(t *testing.T) {
	inFeed(t, func(t *testing.T, w feedWorld) {
		w.start()
		w.capture("ana", "lib")
		w.clock.Wipe()
		wantTexts(t, w.feed.messages())
		w.start()
		wantTexts(t, w.feed.messages(), "The game has started")
	})
}

func TestFeedEndOfTheGame(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newFeedWorldWith(t, func(c *model.Config) { endsIn(c, time.Hour) })
		w.start()
		w.pass(time.Hour)
		wantTexts(t, w.feed.messages(), "The game has started", "The game is over")
	})
}

func TestFeedStartsFromTheSavedStatus(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		w := newWorld(t)
		feed := NewFeed(FeedDeps{Venue: w.venue, Names: w.names, Status: model.GameRunning}, nil)
		saved := model.State{Game: model.GameRecord{Status: model.GameRunning}}
		clock := NewClock(w.rounds.deps, feed.Wrap(w.wire), saved)
		t.Cleanup(clock.Close)
		clock.SettingsChanged()
		wantTexts(t, feed.messages())
		if _, err := clock.Pause(); err != nil {
			t.Fatal(err)
		}
		wantTexts(t, feed.messages(), "The game is paused")
	})
}
