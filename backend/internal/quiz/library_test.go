package quiz_test

import (
	"errors"
	"reflect"
	"slices"
	"strings"
	"sync"
	"testing"

	"BoothBait/internal/model"
	"BoothBait/internal/quiz"
)

func TestNewLibraryRefusesBadPools(t *testing.T) {
	tests := []struct {
		name  string
		pools []model.QuestionPool
		want  string
	}{
		{"two pools of a boss", []model.QuestionPool{testPool("clion", 1, 1, 1), testPool("clion", 2, 2, 2)}, "two question pools"},
		{"a level without questions", []model.QuestionPool{testPool("clion", 1, 0, 1)}, "none has difficulty 2"},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			_, err := quiz.NewLibrary(test.pools)
			if err == nil || !strings.Contains(err.Error(), test.want) {
				t.Errorf("NewLibrary() = %v, want an error about %q", err, test.want)
			}
		})
	}
}

func TestPutReplacesAPool(t *testing.T) {
	library := newLibrary(t, testPool("clion", 1, 1, 1))

	if err := library.Put(testPool("clion", 4, 3, 2)); err != nil {
		t.Fatalf("Put() = %v", err)
	}

	if pool, ok := library.Pool("clion"); !ok || len(pool.Questions) != 9 {
		t.Errorf("Pool() = %d questions, %t, want 9", len(pool.Questions), ok)
	}
}

func TestPutRefusesABrokenPoolAndKeepsTheOldOne(t *testing.T) {
	library := newLibrary(t, testPool("clion", 1, 1, 1))

	err := library.Put(testPool("clion", 4, 3, 0))

	apiError, ok := errors.AsType[model.APIError](err)
	if !ok || apiError.Code != model.ErrInvalidPool || !strings.Contains(apiError.Message, "difficulty 3") {
		t.Errorf("Put() = %v, want the API error invalid_pool naming difficulty 3", err)
	}
	if pool, _ := library.Pool("clion"); len(pool.Questions) != 3 {
		t.Errorf("the pool now has %d questions, want the old 3", len(pool.Questions))
	}
}

func TestLibraryKeepsItsOwnCopies(t *testing.T) {
	given := testPool("clion", 1, 1, 1)
	library := newLibrary(t, given)
	scribble := func(pool model.QuestionPool) {
		question := &pool.Questions[0]
		question.Answer = "changed"
		question.Wrong[0] = "changed"
		*question.Code = "changed"
		*question.Topic = model.TopicIDE
	}

	scribble(given)
	returned, _ := library.Pool("clion")
	scribble(returned)
	scribble(library.Pools()[0])

	if got, want := library.Pools(), []model.QuestionPool{testPool("clion", 1, 1, 1)}; !reflect.DeepEqual(got, want) {
		t.Errorf("Pools() = %+v after the callers changed their copies, want %+v", got, want)
	}
}

func TestPoolsAndSummariesAreOrderedByBoss(t *testing.T) {
	library := newLibrary(t, testPool("webstorm", 1, 1, 1), testPool("clion", 4, 3, 2), testPool("intellij-idea", 1, 2, 1))

	var bosses []model.BossID
	for _, pool := range library.Pools() {
		bosses = append(bosses, pool.BossID)
	}
	if want := []model.BossID{"clion", "intellij-idea", "webstorm"}; !slices.Equal(bosses, want) {
		t.Errorf("Pools() are of %v, want %v", bosses, want)
	}

	want := []model.PoolSummary{
		{BossID: "clion", BossName: "CLION", Easy: 4, Medium: 3, Hard: 2},
		{BossID: "intellij-idea", BossName: "INTELLIJ-IDEA", Easy: 1, Medium: 2, Hard: 1},
		{BossID: "webstorm", BossName: "WEBSTORM", Easy: 1, Medium: 1, Hard: 1},
	}
	if got := library.Summaries(); !slices.Equal(got, want) {
		t.Errorf("Summaries() = %+v, want %+v", got, want)
	}
}

func TestBossWithoutAPool(t *testing.T) {
	library := newLibrary(t)

	if _, ok := library.Pool("clion"); ok {
		t.Error("Pool() found a pool in an empty library")
	}
	if _, err := library.NewSequence("clion", 1, model.DefaultConfig()); !errors.Is(err, quiz.ErrUnknownBoss) {
		t.Errorf("NewSequence() = %v, want ErrUnknownBoss", err)
	}
}

func TestNewSequenceRefusesSettingsItCannotUse(t *testing.T) {
	library := newLibrary(t, testPool("clion", 1, 1, 1))
	noTime := model.DefaultConfig()
	noTime.Rounds.QuestionTimeMs = 0

	for name, config := range map[string]model.Config{"no questions per difficulty": configWith(0), "no time": noTime} {
		if _, err := library.NewSequence("clion", 1, config); err == nil {
			t.Errorf("NewSequence() with %s = nil, want an error", name)
		}
	}
}

func TestARunningRoundKeepsItsQuestionsWhenThePoolIsReplaced(t *testing.T) {
	library := newLibrary(t, testPool("clion", 3, 3, 3))
	running := newSequence(t, library, 1, configWith(4))
	want := firstQuestions(t, running, 12)
	replacement := testPool("clion", 3, 3, 3)
	for i := range replacement.Questions {
		replacement.Questions[i].Prompt = "new " + replacement.Questions[i].Prompt
	}

	if err := library.Put(replacement); err != nil {
		t.Fatal(err)
	}

	if got := firstQuestions(t, running, 12); !reflect.DeepEqual(got, want) {
		t.Errorf("the running round now asks %v, want %v", prompts(got), prompts(want))
	}
	if got := newSequence(t, library, 1, configWith(4)).Start(start).Question().Prompt; !strings.HasPrefix(got, "new ") {
		t.Errorf("a new round asks %q, want a new question", got)
	}
}

// Run with -race, as CI does.
func TestLibraryIsSafeForConcurrentUse(t *testing.T) {
	library := newLibrary(t, testPool("clion", 3, 3, 3))
	var group sync.WaitGroup
	for range 8 {
		group.Go(func() {
			for range 50 {
				if err := library.Put(testPool("clion", 3, 3, 3)); err != nil {
					t.Error(err)
				}
				sequence, err := library.NewSequence("clion", quiz.NewSeed(), model.DefaultConfig())
				if err != nil {
					t.Error(err)
					return
				}
				sequence.Start(start).Question()
				library.Summaries()
			}
		})
	}
	group.Wait()
}
