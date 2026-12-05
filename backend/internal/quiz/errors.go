package quiz

import "BoothBait/internal/model"

// The errors a player or an admin can cause. Each is a model.APIError, so the
// API can send it as it is.
var (
	ErrUnknownBoss    error = model.APIError{Code: model.ErrUnknownBoss, Message: "no question pool has this boss id"}
	ErrQuestionClosed error = model.APIError{Code: model.ErrQuestionClosed, Message: "this question is not open, or its time is up"}
	ErrInvalidChoice  error = model.APIError{Code: model.ErrInvalidChoice, Message: "there is no such choice"}
)
