package quiz_test

import (
	"errors"
	"reflect"
	"testing"
	"time"

	"BoothBait/internal/model"
	"BoothBait/internal/quiz"
)

// questionTime is the default time per question.
const questionTime = 8 * time.Second

func TestStartOpensTheFirstQuestion(t *testing.T) {
	cursor := startCursor(t)

	question := cursor.Question()

	if question.Seq != 1 || question.Difficulty != 1 || len(question.Choices) != 4 {
		t.Errorf("Question() = %+v, want the first one, easy, with 4 choices", question)
	}
	if question.Code == nil || *question.Code != "code of "+question.Prompt {
		t.Errorf("Code = %v, want the code of %q", question.Code, question.Prompt)
	}
	if question.AskedAt != model.ToUnixMs(start) || question.DeadlineAt != model.ToUnixMs(start.Add(questionTime)) {
		t.Errorf("asked at %d until %d, want from the start for %v", question.AskedAt, question.DeadlineAt, questionTime)
	}
	if got := cursor.Deadline(); !got.Equal(start.Add(questionTime)) {
		t.Errorf("Deadline() = %v, want %v", got, start.Add(questionTime))
	}
}

func TestQuestionTimeComesFromTheSettings(t *testing.T) {
	config := model.DefaultConfig()
	config.Rounds.QuestionTimeMs = 3000
	library := newLibrary(t, testPool("clion", 1, 1, 1))

	cursor := newSequence(t, library, 1, config).Start(start)

	if got, want := cursor.Deadline(), start.Add(3*time.Second); !got.Equal(want) {
		t.Errorf("Deadline() = %v, want %v", got, want)
	}
}

func TestAnswerIsCheckedAndOpensTheNextQuestion(t *testing.T) {
	tests := []struct {
		name   string
		choose func(*testing.T, model.Question) int
		want   model.AnswerOutcome
	}{
		{"right", rightChoice, model.AnswerCorrect},
		{"wrong", wrongChoice, model.AnswerWrong},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			cursor := startCursor(t)
			choice := test.choose(t, cursor.Question())
			now := start.Add(2 * time.Second)

			result, err := cursor.Answer(1, choice, now)

			if err != nil {
				t.Fatalf("Answer() = %v", err)
			}
			want := quiz.Result{Seq: 1, Outcome: test.want, Choice: &choice, At: now}
			if !reflect.DeepEqual(result, want) {
				t.Errorf("Answer() = %+v, want %+v", result, want)
			}
			if next := cursor.Question(); next.Seq != 2 || next.AskedAt != model.ToUnixMs(now) {
				t.Errorf("next question = %+v, want number 2, asked when the answer came", next)
			}
		})
	}
}

func TestAnswerFromTheDeadlineOnIsTooLate(t *testing.T) {
	cursor := startCursor(t)
	choice := rightChoice(t, cursor.Question())

	for _, late := range []time.Duration{questionTime, questionTime + time.Hour} {
		if _, err := cursor.Answer(1, choice, start.Add(late)); !errors.Is(err, quiz.ErrQuestionClosed) {
			t.Errorf("Answer() after %v = %v, want ErrQuestionClosed", late, err)
		}
	}
	if seq := cursor.Question().Seq; seq != 1 {
		t.Fatalf("a refused answer moved on to question %d", seq)
	}
	if _, err := cursor.Answer(1, choice, start.Add(questionTime-time.Nanosecond)); err != nil {
		t.Errorf("Answer() just before the deadline = %v, want nil", err)
	}
}

func TestOnlyTheOpenQuestionCanBeAnswered(t *testing.T) {
	cursor := startCursor(t)
	now := start.Add(time.Second)

	for _, seq := range []int{0, 2, -1} {
		if _, err := cursor.Answer(seq, 0, now); !errors.Is(err, quiz.ErrQuestionClosed) {
			t.Errorf("Answer(%d) = %v, want ErrQuestionClosed", seq, err)
		}
	}
	if _, err := cursor.Answer(1, 0, now); err != nil {
		t.Fatalf("Answer(1) = %v", err)
	}
	// The same answer sent twice must not count twice.
	if _, err := cursor.Answer(1, 0, now); !errors.Is(err, quiz.ErrQuestionClosed) {
		t.Errorf("second Answer(1) = %v, want ErrQuestionClosed", err)
	}
}

func TestAnswerMustBeOneOfTheChoices(t *testing.T) {
	cursor := startCursor(t)
	before := cursor.Question()

	// -1 is what the API presets for a missing choice.
	for _, choice := range []int{-1, len(before.Choices)} {
		if _, err := cursor.Answer(1, choice, start); !errors.Is(err, quiz.ErrInvalidChoice) {
			t.Errorf("Answer() with choice %d = %v, want ErrInvalidChoice", choice, err)
		}
	}
	if after := cursor.Question(); !reflect.DeepEqual(after, before) {
		t.Errorf("a refused answer changed the question to %+v", after)
	}
}

func TestAnswerErrorsCarryTheirAPICode(t *testing.T) {
	cursor := startCursor(t)
	tests := []struct {
		seq, choice int
		want        model.ErrorCode
	}{
		{2, 0, model.ErrQuestionClosed},
		{1, 9, model.ErrInvalidChoice},
	}
	for _, test := range tests {
		_, err := cursor.Answer(test.seq, test.choice, start)
		if apiError, ok := errors.AsType[model.APIError](err); !ok || apiError.Code != test.want {
			t.Errorf("Answer(%d, %d) = %v, want the API error %s", test.seq, test.choice, err, test.want)
		}
	}
}

func TestExpireCountsAMissedQuestionAtItsDeadline(t *testing.T) {
	cursor := startCursor(t)
	deadline := start.Add(questionTime)

	if result, missed := cursor.Expire(deadline.Add(-time.Nanosecond)); missed {
		t.Fatalf("Expire() before the deadline = %+v, want nothing", result)
	}
	result, missed := cursor.Expire(deadline)

	want := quiz.Result{Seq: 1, Outcome: model.AnswerMissed, At: deadline}
	if !missed || !reflect.DeepEqual(result, want) {
		t.Errorf("Expire() = %+v, %t, want %+v", result, missed, want)
	}
	if next := cursor.Question(); next.Seq != 2 || next.AskedAt != model.ToUnixMs(deadline) {
		t.Errorf("next question = %+v, want number 2, asked at the deadline", next)
	}
}

func TestQuestionsKeepComingWhileAFighterIsAway(t *testing.T) {
	cursor := startCursor(t)
	// Three questions have run out, and the fourth is a second old.
	now := start.Add(3*questionTime + time.Second)

	var missed []quiz.Result
	for result, ok := cursor.Expire(now); ok; result, ok = cursor.Expire(now) {
		missed = append(missed, result)
	}

	if len(missed) != 3 {
		t.Fatalf("missed %d questions, want 3: %+v", len(missed), missed)
	}
	for i, result := range missed {
		want := quiz.Result{Seq: i + 1, Outcome: model.AnswerMissed, At: start.Add(time.Duration(i+1) * questionTime)}
		if !reflect.DeepEqual(result, want) {
			t.Errorf("missed[%d] = %+v, want %+v", i, result, want)
		}
	}
	open := cursor.Question()
	if open.Seq != 4 || open.AskedAt != model.ToUnixMs(start.Add(3*questionTime)) {
		t.Errorf("open question = %+v, want number 4, asked when the third ran out", open)
	}
	if _, err := cursor.Answer(4, 0, now); err != nil {
		t.Errorf("Answer(4) after coming back = %v, want nil", err)
	}
}

func TestFightersMoveThroughTheSameSequenceAtTheirOwnPace(t *testing.T) {
	library := newLibrary(t, testPool("clion", 5, 5, 5))
	sequence := newSequence(t, library, 1, configWith(2))
	fast, slow := sequence.Start(start), sequence.Start(start)

	var seenByFast []model.Question
	for second := range 5 {
		question := fast.Question()
		seenByFast = append(seenByFast, question)
		if _, err := fast.Answer(question.Seq, 0, start.Add(time.Duration(second)*time.Second)); err != nil {
			t.Fatal(err)
		}
	}
	if seq := slow.Question().Seq; seq != 1 {
		t.Fatalf("the slow fighter is at question %d, want 1", seq)
	}

	for _, want := range seenByFast {
		got := slow.Question()
		got.AskedAt, got.DeadlineAt = want.AskedAt, want.DeadlineAt
		if !reflect.DeepEqual(got, want) {
			t.Errorf("the slow fighter got %+v, the fast one %+v", got, want)
		}
		slow.Expire(slow.Deadline())
	}
}

func TestChangingASentQuestionDoesNotChangeTheCheck(t *testing.T) {
	cursor := startCursor(t)
	sent := cursor.Question()
	right := rightChoice(t, sent)
	want := cursor.Question()

	sent.Choices[right] = "changed"
	*sent.Code = "changed"

	if got := cursor.Question(); !reflect.DeepEqual(got, want) {
		t.Errorf("Question() = %+v after the caller changed its copy, want %+v", got, want)
	}
	if result, err := cursor.Answer(1, right, start); err != nil || result.Outcome != model.AnswerCorrect {
		t.Errorf("Answer() = %+v, %v, want correct", result, err)
	}
}
