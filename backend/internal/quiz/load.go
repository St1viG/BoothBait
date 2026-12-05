package quiz

import (
	"errors"
	"fmt"
	"io/fs"
	"strings"

	"BoothBait/internal/model"
)

// LoadPools reads the question files in fsys, normally the folder
// backend/data/questions, as described in the README there. Files whose name
// starts with "_" are examples and are skipped, as are hidden files. It reports
// every broken file at once and returns no pools unless all are good.
func LoadPools(fsys fs.FS) ([]model.QuestionPool, error) {
	entries, err := fs.ReadDir(fsys, ".")
	if err != nil {
		return nil, fmt.Errorf("read question files: %w", err)
	}

	var pools []model.QuestionPool
	var problems []error
	for _, entry := range entries {
		name := entry.Name()
		boss, isJSON := strings.CutSuffix(name, ".json")
		if !isJSON || entry.IsDir() || strings.HasPrefix(name, "_") || strings.HasPrefix(name, ".") {
			continue
		}
		pool, err := loadPool(fsys, name)
		switch {
		case err != nil:
			problems = append(problems, fmt.Errorf("%s: %w", name, err))
		case string(pool.BossID) != boss:
			problems = append(problems, fmt.Errorf("%s: bossId is %q, but must match the file name", name, pool.BossID))
		default:
			pools = append(pools, pool)
		}
	}
	if len(problems) > 0 {
		return nil, errors.Join(problems...)
	}
	return pools, nil
}

func loadPool(fsys fs.FS, name string) (model.QuestionPool, error) {
	data, err := fs.ReadFile(fsys, name)
	if err != nil {
		return model.QuestionPool{}, err
	}
	return model.ParseQuestionPool(data)
}
