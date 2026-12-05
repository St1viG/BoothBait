package quiz

import (
	"fmt"
	"maps"
	"slices"
	"sync"

	"BoothBait/internal/model"
)

// Library holds the question pool of every boss. It is safe for concurrent use.
type Library struct {
	mu sync.RWMutex
	// A stored pool is never changed, only replaced, so sequences can share it.
	pools map[model.BossID]model.QuestionPool
}

// NewLibrary returns a library of the given pools, one per boss.
func NewLibrary(pools []model.QuestionPool) (*Library, error) {
	library := &Library{pools: map[model.BossID]model.QuestionPool{}}
	for _, pool := range pools {
		if _, ok := library.pools[pool.BossID]; ok {
			return nil, fmt.Errorf("two question pools for boss %q", pool.BossID)
		}
		if err := library.Put(pool); err != nil {
			return nil, fmt.Errorf("boss %q: %w", pool.BossID, err)
		}
	}
	return library, nil
}

// Put adds the pool of a boss, or replaces it. A pool that breaks the question
// file format is refused with a model.APIError, and the old one stays.
// Sequences made earlier keep the questions they were made with.
func (l *Library) Put(pool model.QuestionPool) error {
	if err := pool.Validate(); err != nil {
		return model.APIError{Code: model.ErrInvalidPool, Message: err.Error()}
	}
	pool = clone(pool)

	l.mu.Lock()
	defer l.mu.Unlock()
	l.pools[pool.BossID] = pool
	return nil
}

// Pool returns the pool of a boss, with its answers.
func (l *Library) Pool(boss model.BossID) (model.QuestionPool, bool) {
	pool, ok := l.stored(boss)
	if !ok {
		return model.QuestionPool{}, false
	}
	return clone(pool), true
}

// Pools returns every pool, ordered by boss id.
func (l *Library) Pools() []model.QuestionPool {
	l.mu.RLock()
	defer l.mu.RUnlock()
	var pools []model.QuestionPool
	for _, boss := range slices.Sorted(maps.Keys(l.pools)) {
		pools = append(pools, clone(l.pools[boss]))
	}
	return pools
}

// Summaries counts the questions of every pool, ordered by boss id.
func (l *Library) Summaries() []model.PoolSummary {
	var summaries []model.PoolSummary
	for _, pool := range l.Pools() {
		summaries = append(summaries, Summarize(pool))
	}
	return summaries
}

// Summarize counts the questions of a pool by difficulty.
func Summarize(pool model.QuestionPool) model.PoolSummary {
	levels := byDifficulty(pool)
	return model.PoolSummary{
		BossID:   pool.BossID,
		BossName: pool.BossName,
		Easy:     len(levels[model.MinDifficulty]),
		Medium:   len(levels[model.MinDifficulty+1]),
		Hard:     len(levels[model.MaxDifficulty]),
	}
}

func (l *Library) stored(boss model.BossID) (model.QuestionPool, bool) {
	l.mu.RLock()
	defer l.mu.RUnlock()
	pool, ok := l.pools[boss]
	return pool, ok
}

// byDifficulty groups the questions of a pool, indexed by their difficulty.
func byDifficulty(pool model.QuestionPool) (levels [model.MaxDifficulty + 1][]model.PoolQuestion) {
	for _, question := range pool.Questions {
		levels[question.Difficulty] = append(levels[question.Difficulty], question)
	}
	return levels
}

// clone copies a pool deeply, so that no caller shares memory with the library.
func clone(pool model.QuestionPool) model.QuestionPool {
	pool.Questions = slices.Clone(pool.Questions)
	for i := range pool.Questions {
		question := &pool.Questions[i]
		question.Topic = copyOf(question.Topic)
		question.Code = copyOf(question.Code)
		question.Wrong = slices.Clone(question.Wrong)
	}
	return pool
}

func copyOf[T any](value *T) *T {
	if value == nil {
		return nil
	}
	return new(*value)
}
