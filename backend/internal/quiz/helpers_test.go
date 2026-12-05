package quiz_test

import (
	"fmt"
	"slices"
	"strings"
	"testing"
	"time"

	"BoothBait/internal/model"
	"BoothBait/internal/quiz"
)

// start is when the rounds of these tests start.
var start = time.UnixMilli(1_765_000_000_000)

// testPool builds a pool with the given number of questions of each difficulty.
// The prompt of a question is its id, "<boss>-<difficulty>-<number>", and its
// right choice is "right " followed by the id.
func testPool(boss model.BossID, easy, medium, hard int) model.QuestionPool {
	pool := model.QuestionPool{BossID: boss, BossName: strings.ToUpper(string(boss))}
	for i, count := range []int{easy, medium, hard} {
		difficulty := i + 1
		for number := range count {
			id := fmt.Sprintf("%s-%d-%02d", boss, difficulty, number)
			pool.Questions = append(pool.Questions, model.PoolQuestion{
				ID:         model.QuestionID(id),
				Difficulty: difficulty,
				Topic:      new(model.TopicLanguage),
				Prompt:     id,
				Code:       new("code of " + id),
				Answer:     "right " + id,
				Wrong:      []string{"first wrong " + id, "second wrong " + id, "third wrong " + id},
			})
		}
	}
	return pool
}

func newLibrary(t *testing.T, pools ...model.QuestionPool) *quiz.Library {
	t.Helper()
	library, err := quiz.NewLibrary(pools)
	if err != nil {
		t.Fatalf("NewLibrary() = %v", err)
	}
	return library
}

// configWith returns the default settings with another number of questions per
// difficulty.
func configWith(perDifficulty int) model.Config {
	config := model.DefaultConfig()
	config.Combat.QuestionsPerDifficulty = perDifficulty
	return config
}

func newSequence(t *testing.T, library *quiz.Library, seed quiz.Seed, config model.Config) *quiz.Sequence {
	t.Helper()
	sequence, err := library.NewSequence("clion", seed, config)
	if err != nil {
		t.Fatalf("NewSequence() = %v", err)
	}
	return sequence
}

// startCursor starts a fighter on a sequence of a small pool with the default
// settings.
func startCursor(t *testing.T) *quiz.Cursor {
	t.Helper()
	library := newLibrary(t, testPool("clion", 5, 5, 5))
	return newSequence(t, library, 1, model.DefaultConfig()).Start(start)
}

// firstQuestions returns the first count questions of a sequence, as met by a
// fighter who answers each after a second.
func firstQuestions(t *testing.T, sequence *quiz.Sequence, count int) []model.Question {
	t.Helper()
	now := start
	cursor := sequence.Start(now)
	var questions []model.Question
	for range count {
		question := cursor.Question()
		questions = append(questions, question)
		now = now.Add(time.Second)
		if _, err := cursor.Answer(question.Seq, 0, now); err != nil {
			t.Fatalf("Answer(%d) = %v", question.Seq, err)
		}
	}
	return questions
}

func prompts(questions []model.Question) []string {
	var result []string
	for _, question := range questions {
		result = append(result, question.Prompt)
	}
	return result
}

// rightChoice is the index of the right answer to a question of a test pool.
func rightChoice(t *testing.T, question model.Question) int {
	t.Helper()
	index := slices.Index(question.Choices, "right "+question.Prompt)
	if index < 0 {
		t.Fatalf("question %q has no right choice among %q", question.Prompt, question.Choices)
	}
	return index
}

func wrongChoice(t *testing.T, question model.Question) int {
	t.Helper()
	return (rightChoice(t, question) + 1) % len(question.Choices)
}
