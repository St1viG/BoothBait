package quiz_test

import (
	"encoding/json/v2"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"

	"BoothBait/internal/model"
	"BoothBait/internal/quiz"
)

var questionFolder = filepath.Join("..", "..", "data", "questions")

func poolFile(t *testing.T, pool model.QuestionPool) *fstest.MapFile {
	t.Helper()
	data, err := json.Marshal(pool)
	if err != nil {
		t.Fatal(err)
	}
	return &fstest.MapFile{Data: data}
}

func TestLoadPoolsReadsEveryQuestionFile(t *testing.T) {
	broken := &fstest.MapFile{Data: []byte("not a pool")}
	files := fstest.MapFS{
		"webstorm.json":      poolFile(t, testPool("webstorm", 1, 1, 1)),
		"clion.json":         poolFile(t, testPool("clion", 2, 2, 2)),
		"_sample.json":       broken,
		"._clion.json":       broken,
		"README.md":          broken,
		"drafts.json/a.json": broken,
	}

	pools, err := quiz.LoadPools(files)

	if err != nil {
		t.Fatalf("LoadPools() = %v", err)
	}
	if len(pools) != 2 || pools[0].BossID != "clion" || len(pools[0].Questions) != 6 || pools[1].BossID != "webstorm" {
		t.Errorf("LoadPools() = %+v, want the pools of clion and webstorm", pools)
	}
}

func TestLoadPoolsReportsEveryBrokenFile(t *testing.T) {
	files := fstest.MapFS{
		"clion.json":    {Data: []byte("{")},
		"pycharm.json":  poolFile(t, testPool("rustrover", 1, 1, 1)),
		"webstorm.json": poolFile(t, testPool("webstorm", 1, 1, 1)),
	}

	pools, err := quiz.LoadPools(files)

	if err == nil || pools != nil {
		t.Fatalf("LoadPools() = %+v, %v, want no pools and an error", pools, err)
	}
	for _, want := range []string{"clion.json: parse question pool", `pycharm.json: bossId is "rustrover"`} {
		if !strings.Contains(err.Error(), want) {
			t.Errorf("LoadPools() = %q, want it to mention %q", err, want)
		}
	}
}

func TestLoadPoolsNeedsTheFolder(t *testing.T) {
	if _, err := quiz.LoadPools(os.DirFS(filepath.Join(t.TempDir(), "missing"))); err == nil {
		t.Error("LoadPools() of a missing folder = nil, want an error")
	}
}

func TestShippedQuestionFilesLoad(t *testing.T) {
	pools, err := quiz.LoadPools(os.DirFS(questionFolder))
	if err != nil {
		t.Fatalf("LoadPools() = %v", err)
	}
	if _, err := quiz.NewLibrary(pools); err != nil {
		t.Errorf("NewLibrary() = %v", err)
	}
}

func TestTheSampleFileCanBePlayed(t *testing.T) {
	data, err := os.ReadFile(filepath.Join(questionFolder, "_sample.json"))
	if err != nil {
		t.Fatal(err)
	}
	pools, err := quiz.LoadPools(fstest.MapFS{"sample.json": {Data: data}})
	if err != nil {
		t.Fatalf("LoadPools() = %v", err)
	}
	sequence, err := newLibrary(t, pools...).NewSequence("sample", 1, model.DefaultConfig())
	if err != nil {
		t.Fatalf("NewSequence() = %v", err)
	}

	cursor := sequence.Start(start)
	for range 20 {
		question := cursor.Question()
		if question.Prompt == "" || len(question.Choices) != 4 {
			t.Fatalf("question = %+v", question)
		}
		if _, err := cursor.Answer(question.Seq, 0, start); err != nil {
			t.Fatal(err)
		}
	}
}
