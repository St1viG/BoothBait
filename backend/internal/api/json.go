package api

import (
	"encoding/json/v2"
	"errors"
	"log"
	"net/http"

	"BoothBait/internal/model"
)

// maxBodyBytes is far more than any player or tablet request needs.
const maxBodyBytes = 16 << 10

// errInternal answers an unexpected error, whose own text stays in the log.
var errInternal = model.APIError{Code: model.ErrInternal, Message: "something went wrong"}

var errNoEndpoint = model.APIError{Code: model.ErrNotFound, Message: "there is no such endpoint"}

// readJSON decodes a request body of at most limit bytes into value, which must
// be a pointer. Unknown fields are rejected. A null decodes as the zero value,
// also over a value set beforehand.
func readJSON(w http.ResponseWriter, r *http.Request, value any, limit int64) error {
	body := http.MaxBytesReader(w, r.Body, limit)
	if err := json.UnmarshalRead(body, value, json.RejectUnknownMembers(true)); err != nil {
		return model.APIError{Code: model.ErrBadRequest, Message: "the body is not valid: " + err.Error()}
	}
	return nil
}

// writeJSON sends value with the status. It encodes first, so that a value that
// cannot be encoded does not leave half an answer behind.
func writeJSON(w http.ResponseWriter, status int, value any) {
	body, err := json.Marshal(value)
	if err != nil {
		log.Printf("encoding a response: %v", err)
		status = http.StatusInternalServerError
		body = []byte(`{"code":"internal","message":"something went wrong"}`)
	}
	header := w.Header()
	header.Set("Content-Type", "application/json")
	header.Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_, _ = w.Write(body)
}

// writeError answers a failed request. A model.APIError is sent as it is; any
// other error is logged and sent as internal.
func writeError(w http.ResponseWriter, r *http.Request, err error) {
	apiError, ok := errors.AsType[model.APIError](err)
	if !ok {
		log.Printf("%s %s: %v", r.Method, r.URL.Path, err)
		apiError = errInternal
	}
	writeJSON(w, apiError.Code.Status(), apiError)
}

// respond answers with the result of a call, or with its error.
func respond(w http.ResponseWriter, r *http.Request, status int, value any, err error) {
	if err != nil {
		writeError(w, r, err)
		return
	}
	writeJSON(w, status, value)
}
