package model

import "net/http"

// Routes of the HTTP API, as net/http.ServeMux patterns. docs/API.md describes
// each.
const (
	RouteRegister       = "POST /api/players"
	RouteScan           = "POST /api/scan"
	RouteMe             = "GET /api/me"
	RouteEmail          = "PUT /api/me/email"
	RouteAnswer         = "POST /api/rounds/{roundId}/answer"
	RouteLeave          = "POST /api/rounds/{roundId}/leave"
	RouteFight          = "POST /api/pois/{poiId}/fight"
	RouteSaveGoogle     = "POST /api/me/google"
	RouteSignInGoogle   = "POST /api/login/google"
	RouteDisplay        = "GET /api/display"
	RouteTabletPair     = "POST /api/tablet/pair"
	RouteTablet         = "GET /api/tablet"
	RouteAdminLogin     = "POST /api/admin/login"
	RouteAdminConfig    = "GET /api/admin/config"
	RouteAdminSetConfig = "PUT /api/admin/config"
	RouteAdminStart     = "POST /api/admin/game/start"
	RouteAdminPause     = "POST /api/admin/game/pause"
	RouteAdminResume    = "POST /api/admin/game/resume"
	RouteAdminResetMap  = "POST /api/admin/game/reset-map"
	RouteAdminWipe      = "POST /api/admin/game/wipe"
	RouteAdminPOIs      = "GET /api/admin/pois"
	RouteAdminSetPOI    = "PUT /api/admin/pois/{poiId}"
	RouteAdminDeletePOI = "DELETE /api/admin/pois/{poiId}"
	RouteAdminPairPOI   = "POST /api/admin/pois/{poiId}/pairing-code"
	RouteAdminPools     = "GET /api/admin/pools"
	RouteAdminPool      = "GET /api/admin/pools/{bossId}"
	RouteAdminSetPool   = "PUT /api/admin/pools/{bossId}"
	RouteAdminStats     = "GET /api/admin/stats"
	RouteAdminPrizes    = "GET /api/admin/prizes"
	RouteWebSocket      = "GET /api/ws"
)

// Routes lists every route.
var Routes = []string{
	RouteRegister, RouteScan, RouteMe, RouteEmail, RouteAnswer, RouteLeave, RouteFight,
	RouteSaveGoogle, RouteSignInGoogle,
	RouteDisplay, RouteTabletPair, RouteTablet,
	RouteAdminLogin, RouteAdminConfig, RouteAdminSetConfig,
	RouteAdminStart, RouteAdminPause, RouteAdminResume, RouteAdminResetMap, RouteAdminWipe,
	RouteAdminPOIs, RouteAdminSetPOI, RouteAdminDeletePOI, RouteAdminPairPOI,
	RouteAdminPools, RouteAdminPool, RouteAdminSetPool,
	RouteAdminStats, RouteAdminPrizes,
	RouteWebSocket,
}

// ErrorCode names why a request failed.
type ErrorCode string

const (
	ErrBadRequest      ErrorCode = "bad_request"
	ErrUnauthorized    ErrorCode = "unauthorized"
	ErrNotFound        ErrorCode = "not_found"
	ErrTooManyRequests ErrorCode = "too_many_requests"
	ErrInternal        ErrorCode = "internal"

	ErrInvalidUsername ErrorCode = "invalid_username"
	ErrUsernameTaken   ErrorCode = "username_taken"
	ErrInvalidCode     ErrorCode = "invalid_code"
	ErrCodeExpired     ErrorCode = "code_expired"
	ErrNotBoothCode    ErrorCode = "not_booth_code"
	ErrInvalidEmail    ErrorCode = "invalid_email"
	ErrConsentRequired ErrorCode = "consent_required"

	ErrRoundNotFound  ErrorCode = "round_not_found"
	ErrNotInRound     ErrorCode = "not_in_round"
	ErrQuestionClosed ErrorCode = "question_closed"
	ErrInvalidChoice  ErrorCode = "invalid_choice"
	ErrOnlineOnly     ErrorCode = "online_only"

	ErrGoogleDisabled  ErrorCode = "google_disabled"
	ErrGoogleInvalid   ErrorCode = "google_invalid"
	ErrGoogleTaken     ErrorCode = "google_taken"
	ErrAlreadySaved    ErrorCode = "already_saved"
	ErrAccountNotFound ErrorCode = "account_not_found"

	ErrInvalidPairingCode ErrorCode = "invalid_pairing_code"

	ErrWrongPassword        ErrorCode = "wrong_password"
	ErrAdminDisabled        ErrorCode = "admin_disabled"
	ErrInvalidConfig        ErrorCode = "invalid_config"
	ErrInvalidState         ErrorCode = "invalid_state"
	ErrConfirmationRequired ErrorCode = "confirmation_required"
	ErrInvalidPOI           ErrorCode = "invalid_poi"
	ErrUnknownBoss          ErrorCode = "unknown_boss"
	ErrBoothExists          ErrorCode = "booth_exists"
	ErrPOIBusy              ErrorCode = "poi_busy"
	ErrInvalidPool          ErrorCode = "invalid_pool"
)

var errorStatuses = map[ErrorCode]int{
	ErrBadRequest:           http.StatusBadRequest,
	ErrUnauthorized:         http.StatusUnauthorized,
	ErrNotFound:             http.StatusNotFound,
	ErrTooManyRequests:      http.StatusTooManyRequests,
	ErrInternal:             http.StatusInternalServerError,
	ErrInvalidUsername:      http.StatusBadRequest,
	ErrUsernameTaken:        http.StatusConflict,
	ErrInvalidCode:          http.StatusBadRequest,
	ErrCodeExpired:          http.StatusGone,
	ErrNotBoothCode:         http.StatusForbidden,
	ErrInvalidEmail:         http.StatusBadRequest,
	ErrConsentRequired:      http.StatusBadRequest,
	ErrRoundNotFound:        http.StatusNotFound,
	ErrNotInRound:           http.StatusConflict,
	ErrQuestionClosed:       http.StatusConflict,
	ErrInvalidChoice:        http.StatusBadRequest,
	ErrOnlineOnly:           http.StatusForbidden,
	ErrGoogleDisabled:       http.StatusServiceUnavailable,
	ErrGoogleInvalid:        http.StatusUnauthorized,
	ErrGoogleTaken:          http.StatusConflict,
	ErrAlreadySaved:         http.StatusConflict,
	ErrAccountNotFound:      http.StatusNotFound,
	ErrInvalidPairingCode:   http.StatusBadRequest,
	ErrWrongPassword:        http.StatusUnauthorized,
	ErrAdminDisabled:        http.StatusServiceUnavailable,
	ErrInvalidConfig:        http.StatusBadRequest,
	ErrInvalidState:         http.StatusConflict,
	ErrConfirmationRequired: http.StatusBadRequest,
	ErrInvalidPOI:           http.StatusBadRequest,
	ErrUnknownBoss:          http.StatusBadRequest,
	ErrBoothExists:          http.StatusConflict,
	ErrPOIBusy:              http.StatusConflict,
	ErrInvalidPool:          http.StatusBadRequest,
}

// Status returns the HTTP status an error code is sent with.
func (c ErrorCode) Status() int {
	if status, ok := errorStatuses[c]; ok {
		return status
	}
	return http.StatusInternalServerError
}

// APIError is the body of every failed request.
type APIError struct {
	Code ErrorCode `json:"code"`
	// Message explains the error to a person.
	Message string `json:"message"`
}

func (e APIError) Error() string {
	return string(e.Code) + ": " + e.Message
}

// RegisterRequest creates a player. It holds either the scanned booth code, which
// puts the player in their first fight there, or the player's email and consent.
type RegisterRequest struct {
	Username string `json:"username"`
	// Code is empty to register without a fight.
	Code string `json:"code"`
	// Email is required without a code, and may be empty with one.
	Email string `json:"email"`
	// Consent must be true if there is an email: the player agrees to it being stored.
	Consent bool `json:"consent"`
}

// RegisterResponse logs the new player in. Scan is the first fight, and null after
// a registration without a booth code.
type RegisterResponse struct {
	// Token authenticates the player from now on. It is shown only here.
	Token   string      `json:"token"`
	Profile Profile     `json:"profile"`
	Scan    *ScanResult `json:"scan"`
}

// ScanRequest holds the code of a scanned QR link.
type ScanRequest struct {
	Code string `json:"code"`
}

// EmailRequest registers a player's email.
type EmailRequest struct {
	Email string `json:"email"`
	// Consent must be true: the player agrees to the email being stored.
	Consent bool `json:"consent"`
}

// GoogleRequest carries what Google's sign-in button gave the page: an ID token,
// which the server checks with Google's keys. Only its subject, the account's
// stable id, is kept.
type GoogleRequest struct {
	Credential string `json:"credential"`
}

// AnswerRequest answers the open question.
type AnswerRequest struct {
	Seq int `json:"seq"`
	// Choice is an index into Question.Choices, from 0. A server sets it to -1
	// before decoding, so that a missing one is not read as the first choice.
	Choice int `json:"choice"`
}

// PairRequest redeems a pairing code on a tablet.
type PairRequest struct {
	PairingCode string `json:"pairingCode"`
}

// PairResponse gives a tablet its token and POI.
type PairResponse struct {
	Token string `json:"token"`
	POI   POI    `json:"poi"`
}

// LoginRequest logs in to the admin panel.
type LoginRequest struct {
	Password string `json:"password"`
}

// LoginResponse holds an admin token.
type LoginResponse struct {
	Token     string `json:"token"`
	ExpiresAt UnixMs `json:"expiresAt"`
}

// WipeConfirmation is what WipeRequest.Confirm must say.
const WipeConfirmation = "WIPE"

// WipeRequest deletes players, points and history.
type WipeRequest struct {
	Confirm string `json:"confirm"`
}

// POIRequest creates or replaces a POI.
type POIRequest struct {
	Name string `json:"name"`
	// Hint tells players how to find the spot, at most 120 characters. Spaces
	// around it are trimmed, and it may be empty.
	Hint       string  `json:"hint"`
	Kind       POIKind `json:"kind"`
	BossID     *BossID `json:"bossId"`
	Capturable bool    `json:"capturable"`
	MapX       float64 `json:"mapX"`
	MapY       float64 `json:"mapY"`
}

// AdminPOIList lists the POIs and the bosses they can host, which are those with
// a question pool.
type AdminPOIList struct {
	POIs   []AdminPOI `json:"pois"`
	Bosses []Boss     `json:"bosses"`
}

// PairingCodeResponse holds a code that pairs one tablet with a POI, once.
type PairingCodeResponse struct {
	PairingCode string `json:"pairingCode"`
	ExpiresAt   UnixMs `json:"expiresAt"`
}

// PoolList lists the question pools.
type PoolList struct {
	Pools []PoolSummary `json:"pools"`
}

// PrizeList lists the prize races.
type PrizeList struct {
	Places []PrizePlace `json:"places"`
}
