package quiz_test

import (
	"fmt"
	"reflect"
	"slices"
	"strings"
	"testing"

	"BoothBait/internal/quiz"
)

func TestSameSeedGivesTheSameQuestionsAndChoices(t *testing.T) {
	library := newLibrary(t, testPool("clion", 7, 7, 7))
	config := configWith(4)

	first := firstQuestions(t, newSequence(t, library, 42, config), 60)
	second := firstQuestions(t, newSequence(t, library, 42, config), 60)

	if !reflect.DeepEqual(first, second) {
		t.Errorf("two sequences with the same seed differ:\n%v\n%v", prompts(first), prompts(second))
	}
}

func TestSeedDecidesTheOrder(t *testing.T) {
	library := newLibrary(t, testPool("clion", 30, 30, 30))
	config := configWith(4)

	first := prompts(firstQuestions(t, newSequence(t, library, 1, config), 12))
	second := prompts(firstQuestions(t, newSequence(t, library, 2, config), 12))

	if slices.Equal(first, second) {
		t.Errorf("seeds 1 and 2 both give %v", first)
	}
}

func TestNewSeedIsNotRepeated(t *testing.T) {
	if first, second := quiz.NewSeed(), quiz.NewSeed(); first == second {
		t.Errorf("NewSeed() returned %d twice", first)
	}
}

func TestDifficultyRisesWithTheQuestionNumber(t *testing.T) {
	library := newLibrary(t, testPool("clion", 10, 10, 10))

	questions := firstQuestions(t, newSequence(t, library, 1, configWith(4)), 200)

	for i, question := range questions {
		seq := i + 1
		want := 3
		if seq <= 4 {
			want = 1
		} else if seq <= 8 {
			want = 2
		}
		if question.Seq != seq || question.Difficulty != want {
			t.Fatalf("question %d has seq %d and difficulty %d, want difficulty %d", seq, question.Seq, question.Difficulty, want)
		}
		if prefix := fmt.Sprintf("clion-%d-", want); !strings.HasPrefix(question.Prompt, prefix) {
			t.Fatalf("question %d is %q, want one of difficulty %d", seq, question.Prompt, want)
		}
	}
}

func TestEveryQuestionOfALevelIsAskedBeforeOneComesBack(t *testing.T) {
	for _, size := range []int{1, 2, 3, 5} {
		t.Run(fmt.Sprintf("%d questions", size), func(t *testing.T) {
			library := newLibrary(t, testPool("clion", size, 1, 1))
			// Enough seeds that a new order would sometimes start with the question
			// the last one ended with.
			for seed := range quiz.Seed(50) {
				// So many questions per difficulty that all of these are easy ones.
				asked := prompts(firstQuestions(t, newSequence(t, library, seed, configWith(1000)), 8*size))

				for cycle := range 8 {
					round := slices.Clone(asked[cycle*size : (cycle+1)*size])
					slices.Sort(round)
					if len(slices.Compact(round)) != size {
						t.Fatalf("seed %d: pass %d does not ask every question: %v", seed, cycle, asked)
					}
				}
				for i := 1; size > 1 && i < len(asked); i++ {
					if asked[i] == asked[i-1] {
						t.Fatalf("seed %d: %q is asked twice in a row: %v", seed, asked[i], asked)
					}
				}
			}
		})
	}
}

func TestALevelComesBackInANewOrder(t *testing.T) {
	library := newLibrary(t, testPool("clion", 10, 1, 1))

	asked := prompts(firstQuestions(t, newSequence(t, library, 1, configWith(1000)), 20))

	if slices.Equal(asked[:10], asked[10:]) {
		t.Errorf("both passes ask in the order %v", asked[:10])
	}
}

func TestChoicesAreShuffled(t *testing.T) {
	library := newLibrary(t, testPool("clion", 40, 1, 1))

	questions := firstQuestions(t, newSequence(t, library, 1, configWith(1000)), 40)

	positions := map[int]bool{}
	for _, question := range questions {
		positions[rightChoice(t, question)] = true
		got := slices.Sorted(slices.Values(question.Choices))
		want := []string{
			"first wrong " + question.Prompt, "right " + question.Prompt,
			"second wrong " + question.Prompt, "third wrong " + question.Prompt,
		}
		if !slices.Equal(got, want) {
			t.Fatalf("choices of %q = %q, want %q in some order", question.Prompt, got, want)
		}
	}
	if len(positions) != 4 {
		t.Errorf("the right answer was only ever at %v, want all 4 positions", positions)
	}
}
