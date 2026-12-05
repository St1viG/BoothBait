package model

import (
	"encoding/json/v2"
	"errors"
	"fmt"
	"regexp"
	"strings"
)

// Topic is what a question is about.
type Topic string

const (
	TopicLanguage Topic = "language"
	TopicIDE      Topic = "ide"
)

// Limits of the question file format.
const (
	MinDifficulty   = 1
	MaxDifficulty   = 3
	MaxWrongAnswers = 3
)

// QuestionPool is the questions of one boss, as stored in
// backend/data/questions/<bossId>.json and described in the README there. It
// holds the answers, so of the API only the admin endpoints send it.
type QuestionPool struct {
	BossID    BossID         `json:"bossId"`
	BossName  string         `json:"bossName"`
	Questions []PoolQuestion `json:"questions"`
}

// PoolQuestion is one question of a pool, with its answer. Players get it as a
// Question.
type PoolQuestion struct {
	ID         QuestionID `json:"id"`
	Difficulty int        `json:"difficulty"`
	Topic      *Topic     `json:"topic"`
	Prompt     string     `json:"prompt"`
	// Code is a snippet shown below the prompt.
	Code   *string `json:"code"`
	Answer string  `json:"answer"`
	// Wrong holds the other choices. The server shuffles them with the answer.
	Wrong []string `json:"wrong"`
}

// ParseQuestionPool reads and validates a question file. It rejects unknown and
// repeated fields, so that a mistyped name is not silently ignored.
func ParseQuestionPool(data []byte) (QuestionPool, error) {
	var pool QuestionPool
	if err := json.Unmarshal(data, &pool, json.RejectUnknownMembers(true)); err != nil {
		return QuestionPool{}, fmt.Errorf("parse question pool: %w", err)
	}
	if err := pool.Validate(); err != nil {
		return QuestionPool{}, fmt.Errorf("invalid question pool: %w", err)
	}
	return pool, nil
}

var bossIDPattern = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)

// Validate reports every rule of the question file format that the pool breaks.
func (p QuestionPool) Validate() error {
	var problems []error
	check := func(ok bool, format string, args ...any) {
		if !ok {
			problems = append(problems, fmt.Errorf(format, args...))
		}
	}
	filled := func(s string) bool { return strings.TrimSpace(s) != "" }

	check(bossIDPattern.MatchString(string(p.BossID)),
		"bossId %q must be lower case letters, digits and single hyphens", p.BossID)
	check(filled(p.BossName), "bossName must not be empty")

	ids := map[QuestionID]bool{}
	levels := map[int]bool{}
	prefix := string(p.BossID) + "-"
	for i, q := range p.Questions {
		name := fmt.Sprintf("questions[%d] (%s)", i, q.ID)
		suffix, prefixed := strings.CutPrefix(string(q.ID), prefix)
		check(prefixed && filled(suffix), "%s: id must start with %q and go on", name, prefix)
		check(!ids[q.ID], "%s: id is used twice", name)
		ids[q.ID] = true

		check(q.Difficulty >= MinDifficulty && q.Difficulty <= MaxDifficulty,
			"%s: difficulty must be from %d to %d", name, MinDifficulty, MaxDifficulty)
		levels[q.Difficulty] = true
		check(q.Topic == nil || *q.Topic == TopicLanguage || *q.Topic == TopicIDE,
			"%s: topic must be %q or %q", name, TopicLanguage, TopicIDE)
		check(filled(q.Prompt), "%s: prompt must not be empty", name)
		check(q.Code == nil || filled(*q.Code), "%s: code must be left out rather than empty", name)

		check(filled(q.Answer), "%s: answer must not be empty", name)
		check(len(q.Wrong) >= 1 && len(q.Wrong) <= MaxWrongAnswers,
			"%s: wrong must hold from 1 to %d answers", name, MaxWrongAnswers)
		choices := map[string]bool{strings.TrimSpace(q.Answer): true}
		for _, wrong := range q.Wrong {
			check(filled(wrong), "%s: a wrong answer is empty", name)
			check(!choices[strings.TrimSpace(wrong)], "%s: choice %q appears twice", name, wrong)
			choices[strings.TrimSpace(wrong)] = true
		}
	}
	for level := MinDifficulty; level <= MaxDifficulty; level++ {
		check(levels[level], "questions: none has difficulty %d", level)
	}

	return errors.Join(problems...)
}
