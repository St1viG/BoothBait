package load

import (
	"testing"
	"time"

	"BoothBait/internal/model"
)

func TestPercentiles(t *testing.T) {
	rec := NewRecorder()
	for i := 1; i <= 100; i++ {
		rec.Observe("x", time.Duration(i)*time.Millisecond)
	}
	rec.Observe("y", time.Second)
	got := rec.Summaries("x")
	if len(got) != 1 {
		t.Fatalf("%d summaries for the prefix x", len(got))
	}
	s := got[0]
	if s.Count != 100 || s.Min != time.Millisecond || s.P50 != 50*time.Millisecond || s.P95 != 95*time.Millisecond || s.P99 != 99*time.Millisecond || s.Max != 100*time.Millisecond {
		t.Errorf("summary %+v", s)
	}
}

func TestOracleAnswersByPromptAndCode(t *testing.T) {
	code := "int x = 1;"
	oracle := NewOracle([]model.QuestionPool{{BossID: "clion", Questions: []model.PoolQuestion{
		{Prompt: "What is it?", Answer: "right", Wrong: []string{"a", "b"}},
		{Prompt: "What is it?", Code: &code, Answer: "other", Wrong: []string{"a", "b"}},
	}}})
	plain := model.Question{Prompt: "What is it?", Choices: []string{"a", "b", "right"}}
	withCode := model.Question{Prompt: "What is it?", Code: &code, Choices: []string{"other", "a", "b"}}
	for range 50 {
		if got := oracle.Choice(plain, true); got != 2 {
			t.Fatalf("right choice of the plain question is %d", got)
		}
		if got := oracle.Choice(withCode, true); got != 0 {
			t.Fatalf("right choice of the question with code is %d", got)
		}
		if got := oracle.Choice(plain, false); got == 2 {
			t.Fatal("a wrong choice was the right one")
		}
	}
	// An unknown question gets some choice in range.
	if got := oracle.Choice(model.Question{Prompt: "?", Choices: []string{"a", "b"}}, true); got < 0 || got > 1 {
		t.Errorf("choice %d of an unknown question", got)
	}
}
