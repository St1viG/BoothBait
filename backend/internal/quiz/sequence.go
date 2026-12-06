package quiz

import (
	crand "crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"fmt"
	"math/rand/v2"
	"time"

	"BoothBait/internal/model"
)

// Seed decides the order of a round's questions and choices. The same seed,
// pool and settings always give the same sequence.
type Seed uint64

// NewSeed returns a seed nobody can guess.
func NewSeed() Seed {
	var bytes [8]byte
	crand.Read(bytes[:]) // never fails
	return Seed(binary.LittleEndian.Uint64(bytes[:]))
}

// Sequence is the questions of one round. It is the same for every fighter: the
// same questions, in the same order, with the same order of choices. It has no
// end, and it never changes, so it is safe for concurrent use.
type Sequence struct {
	seed          Seed
	levels        [model.MaxDifficulty + 1][]model.PoolQuestion
	perDifficulty int
	questionTime  time.Duration
	// answerFirst keeps the right answer as the first choice, see AnswerFirstBosses.
	answerFirst bool
}

// NewSequence returns the questions of a new round against a boss. It keeps the
// pool and the settings as they are now: rounds.questionTimeMs and
// combat.questionsPerDifficulty.
func (l *Library) NewSequence(boss model.BossID, seed Seed, config model.Config) (*Sequence, error) {
	pool, ok := l.stored(boss)
	if !ok {
		return nil, ErrUnknownBoss
	}
	perDifficulty := config.Combat.QuestionsPerDifficulty
	questionTime := config.Rounds.QuestionTimeMs.Duration()
	if perDifficulty <= 0 || questionTime <= 0 {
		return nil, fmt.Errorf("cannot ask %d questions per difficulty with %v each", perDifficulty, questionTime)
	}
	return &Sequence{
		seed:          seed,
		levels:        byDifficulty(pool),
		perDifficulty: perDifficulty,
		questionTime:  questionTime,
		answerFirst:   AnswerFirstBosses[boss],
	}, nil
}

// item is one question of a sequence, with its answer.
type item struct {
	difficulty int
	question   model.PoolQuestion
	choices    []string
	correct    int
}

// at returns question number seq, counting from 1.
func (s *Sequence) at(seq int) item {
	difficulty := min(model.MinDifficulty+(seq-1)/s.perDifficulty, model.MaxDifficulty)
	// How many questions of this difficulty came before this one.
	earlier := seq - 1 - (difficulty-model.MinDifficulty)*s.perDifficulty
	level := s.levels[difficulty]
	question := level[s.pick(difficulty, earlier, len(level))]

	// Before shuffling, the right answer is the first choice.
	unshuffled := append([]string{question.Answer}, question.Wrong...)
	result := item{difficulty: difficulty, question: question, choices: make([]string, len(unshuffled))}
	if s.answerFirst {
		copy(result.choices, unshuffled)
		return result
	}
	for to, from := range s.random("choices", seq).Perm(len(unshuffled)) {
		result.choices[to] = unshuffled[from]
		if from == 0 {
			result.correct = to
		}
	}
	return result
}

// pick returns which of the size questions of a difficulty is asked after
// earlier others of that difficulty. All of them are asked once in a shuffled
// order before any comes back, and then in a new order.
func (s *Sequence) pick(difficulty, earlier, size int) int {
	cycle, position := earlier/size, earlier%size
	if size == 2 {
		// A new order of two could ask the same question twice in a row.
		cycle = 0
	}
	order := s.cycleOrder(difficulty, cycle, size)
	if cycle > 0 && size > 2 {
		// Nor may a new order start with the question the last one ended with.
		// Swapping the first two leaves the end of this order as it was.
		if previous := s.cycleOrder(difficulty, cycle-1, size); order[0] == previous[size-1] {
			order[0], order[1] = order[1], order[0]
		}
	}
	return order[position]
}

func (s *Sequence) cycleOrder(difficulty, cycle, size int) []int {
	return s.random("order", difficulty, cycle).Perm(size)
}

// random returns the generator for one purpose within the sequence. It depends
// only on the seed and the arguments, so any question can be worked out on its
// own.
func (s *Sequence) random(purpose string, numbers ...int) *rand.Rand {
	input := binary.LittleEndian.AppendUint64([]byte(purpose), uint64(s.seed))
	for _, number := range numbers {
		input = binary.LittleEndian.AppendUint64(input, uint64(number))
	}
	return rand.New(rand.NewChaCha8(sha256.Sum256(input)))
}
