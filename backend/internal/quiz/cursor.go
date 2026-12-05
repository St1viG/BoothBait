package quiz

import (
	"slices"
	"time"

	"BoothBait/internal/model"
)

// Cursor is one fighter's place in the sequence of a round. One question is
// always open: the next follows as soon as it is answered or its time is up.
// Questions never pause, whether or not the fighter is connected; they end when
// the caller stops using the cursor.
//
// A Cursor is not safe for concurrent use.
type Cursor struct {
	sequence *Sequence
	seq      int
	open     item
	askedAt  time.Time
}

// Start opens the first question of the sequence at the instant at, normally
// the start of the round.
func (s *Sequence) Start(at time.Time) *Cursor {
	cursor := &Cursor{sequence: s}
	cursor.next(at)
	return cursor
}

// Question returns the open question as the fighter sees it, without the answer.
func (c *Cursor) Question() model.Question {
	return model.Question{
		Seq:        c.seq,
		Difficulty: c.open.difficulty,
		Prompt:     c.open.question.Prompt,
		Code:       copyOf(c.open.question.Code),
		Choices:    slices.Clone(c.open.choices),
		AskedAt:    model.ToUnixMs(c.askedAt),
		DeadlineAt: model.ToUnixMs(c.Deadline()),
	}
}

// Deadline is the instant at which the open question counts as missed.
func (c *Cursor) Deadline() time.Time {
	return c.askedAt.Add(c.sequence.questionTime)
}

// Result is what happened to one question. It does not say which choice was
// right: the server never reveals that.
type Result struct {
	Seq int
	// Outcome is correct, wrong or missed.
	Outcome model.AnswerOutcome
	// Choice is the index the fighter picked, or nil if they missed.
	Choice *int
	// At is when the question was answered, or its deadline if it was missed.
	At time.Time
}

// Answer checks the choice a fighter picked for question seq, received at the
// instant now, and opens the next question at that instant.
//
// It fails with ErrQuestionClosed if seq is not the open question or its time is
// up, and with ErrInvalidChoice if the question has no such choice. A failed
// answer changes nothing.
func (c *Cursor) Answer(seq, choice int, now time.Time) (Result, error) {
	if seq != c.seq || !now.Before(c.Deadline()) {
		return Result{}, ErrQuestionClosed
	}
	if choice < 0 || choice >= len(c.open.choices) {
		return Result{}, ErrInvalidChoice
	}
	outcome := model.AnswerWrong
	if choice == c.open.correct {
		outcome = model.AnswerCorrect
	}
	result := Result{Seq: c.seq, Outcome: outcome, Choice: &choice, At: now}
	c.next(now)
	return result, nil
}

// Expire counts the open question as missed if its time is up at the instant
// now, and opens the next one at the deadline. It handles one question per call:
// to catch up after a delay, call it until it returns false, or until the
// fighter is out.
func (c *Cursor) Expire(now time.Time) (Result, bool) {
	deadline := c.Deadline()
	if now.Before(deadline) {
		return Result{}, false
	}
	result := Result{Seq: c.seq, Outcome: model.AnswerMissed, At: deadline}
	c.next(deadline)
	return result, true
}

func (c *Cursor) next(at time.Time) {
	c.seq++
	c.open = c.sequence.at(c.seq)
	c.askedAt = at
}
