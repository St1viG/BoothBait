package model

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const validPool = `{
  "bossId": "clion",
  "bossName": "CLion",
  "questions": [
    {"id": "clion-001", "difficulty": 1, "topic": "language", "prompt": "p1", "code": "int x;", "answer": "a", "wrong": ["b", "c", "d"]},
    {"id": "clion-002", "difficulty": 2, "topic": "ide", "prompt": "p2", "answer": "a", "wrong": ["b"]},
    {"id": "clion-003", "difficulty": 3, "prompt": "p3", "code": null, "answer": "a", "wrong": ["b", "c"]}
  ]
}`

func TestParseQuestionPool(t *testing.T) {
	pool, err := ParseQuestionPool([]byte(validPool))
	if err != nil {
		t.Fatalf("ParseQuestionPool() = %v, want nil", err)
	}
	if pool.BossID != "clion" || pool.BossName != "CLion" || len(pool.Questions) != 3 {
		t.Fatalf("ParseQuestionPool() = %+v", pool)
	}
	first, second := pool.Questions[0], pool.Questions[1]
	if first.Topic == nil || *first.Topic != TopicLanguage || first.Code == nil || *first.Code != "int x;" {
		t.Errorf("first question = %+v, want its topic and code", first)
	}
	if second.Code != nil {
		t.Errorf("code of a question without one = %q, want nil", *second.Code)
	}
	if third := pool.Questions[2]; third.Topic != nil || third.Code != nil {
		t.Errorf("third question = %+v, want no topic and no code", third)
	}
}

func TestParseQuestionPoolRejects(t *testing.T) {
	// Each case breaks validPool by replacing the first occurrence of old.
	tests := []struct {
		name, old, new, want string
	}{
		{"not JSON", `{`, ``, "parse question pool"},
		{"trailing data", "  ]\n}", "  ]\n} {}", "parse question pool"},
		{"unknown pool field", `"bossName"`, `"extra": 1, "bossName"`, "extra"},
		{"unknown question field", `"prompt": "p1"`, `"prompt": "p1", "hint": "x"`, "hint"},
		{"wrongly cased field", `"bossId"`, `"bossID"`, "bossID"},
		{"repeated field", `"prompt": "p1"`, `"prompt": "p1", "prompt": "p1"`, "prompt"},
		{"fractional difficulty", `"difficulty": 1`, `"difficulty": 1.5`, "difficulty"},
		{"bad boss id", `"bossId": "clion"`, `"bossId": "CLion"`, "bossId"},
		{"no boss name", `"bossName": "CLion"`, `"bossName": " "`, "bossName"},
		{"id of another boss", `"clion-001"`, `"pycharm-001"`, "id must start with"},
		{"id without number", `"clion-001"`, `"clion-"`, "id must start with"},
		{"repeated id", `"clion-002"`, `"clion-001"`, "used twice"},
		{"difficulty too low", `"difficulty": 1`, `"difficulty": 0`, "difficulty must be"},
		{"difficulty too high", `"difficulty": 1`, `"difficulty": 4`, "difficulty must be"},
		{"missing level", `"difficulty": 3`, `"difficulty": 2`, "none has difficulty 3"},
		{"unknown topic", `"topic": "ide"`, `"topic": "tools"`, "topic must be"},
		{"empty topic", `"topic": "ide"`, `"topic": ""`, "topic must be"},
		{"no prompt", `"prompt": "p1"`, `"prompt": ""`, "prompt"},
		{"empty code", `"code": "int x;"`, `"code": ""`, "code must be left out"},
		{"no answer", `"answer": "a"`, `"answer": ""`, "answer must not be empty"},
		{"no wrong answers", `"wrong": ["b"]`, `"wrong": []`, "wrong must hold"},
		{"too many wrong answers", `["b", "c", "d"]`, `["b", "c", "d", "e"]`, "wrong must hold"},
		{"empty wrong answer", `"wrong": ["b"]`, `"wrong": [""]`, "a wrong answer is empty"},
		{"answer among wrong ones", `"wrong": ["b"]`, `"wrong": ["a "]`, "appears twice"},
		{"repeated wrong answer", `["b", "c", "d"]`, `["b", "c", "b"]`, "appears twice"},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if !strings.Contains(validPool, test.old) {
				t.Fatalf("validPool does not contain %q", test.old)
			}
			_, err := ParseQuestionPool([]byte(strings.Replace(validPool, test.old, test.new, 1)))
			if err == nil {
				t.Fatalf("ParseQuestionPool() = nil, want an error about %q", test.want)
			}
			if !strings.Contains(err.Error(), test.want) {
				t.Errorf("ParseQuestionPool() = %q, want it to mention %q", err, test.want)
			}
		})
	}
}

func TestParseQuestionPoolRejectsEmptyPool(t *testing.T) {
	_, err := ParseQuestionPool([]byte(`{"bossId": "clion", "bossName": "CLion", "questions": []}`))
	if err == nil || !strings.Contains(err.Error(), "none has difficulty 1") {
		t.Errorf("ParseQuestionPool() = %v, want an error about missing questions", err)
	}
}

// Checks every pool in backend/data/questions, so that whoever writes questions
// can run this test to check a file.
func TestShippedQuestionPools(t *testing.T) {
	files, err := filepath.Glob(filepath.Join("..", "..", "data", "questions", "*.json"))
	if err != nil {
		t.Fatal(err)
	}
	sample := false
	for _, file := range files {
		name := filepath.Base(file)
		sample = sample || name == "_sample.json"
		t.Run(name, func(t *testing.T) {
			data, err := os.ReadFile(file)
			if err != nil {
				t.Fatal(err)
			}
			pool, err := ParseQuestionPool(data)
			if err != nil {
				t.Fatal(err)
			}
			if want := strings.TrimSuffix(strings.TrimPrefix(name, "_"), ".json"); string(pool.BossID) != want {
				t.Errorf("bossId = %q, want %q to match the file name", pool.BossID, want)
			}
		})
	}
	if !sample {
		t.Errorf("no _sample.json among %v", files)
	}
}
