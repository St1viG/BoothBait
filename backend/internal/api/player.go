package api

import (
	"net/http"

	"BoothBait/internal/model"
)

func (s *Server) playerRoutes() {
	s.mux.HandleFunc(model.RouteRegister, s.handleRegister)
	s.mux.HandleFunc(model.RouteScan, s.handleScan)
	s.mux.HandleFunc(model.RouteMe, withToken(s.players.Authenticate, s.handleMe))
	s.mux.HandleFunc(model.RouteEmail, withToken(s.players.Authenticate, s.handleEmail))
	s.mux.HandleFunc(model.RouteAnswer, withToken(s.players.Authenticate, s.handleAnswer))
	s.mux.HandleFunc(model.RouteLeave, withToken(s.players.Authenticate, s.handleLeave))
	s.mux.HandleFunc(model.RouteFight, withToken(s.players.Authenticate, s.handleFight))
	s.mux.HandleFunc(model.RouteSaveGoogle, withToken(s.players.Authenticate, s.handleSaveGoogle))
	s.mux.HandleFunc(model.RouteSignInGoogle, s.handleSignInGoogle)
}

// errOnlineOnly answers a tap on a spot at the venue, where only a scan of its
// code starts a fight.
var errOnlineOnly = model.APIError{Code: model.ErrOnlineOnly, Message: "only the online demo does this"}

func (s *Server) handleRegister(w http.ResponseWriter, r *http.Request) {
	var request model.RegisterRequest
	if err := readJSON(w, r, &request, maxBodyBytes); err != nil {
		writeError(w, r, err)
		return
	}
	response, err := s.players.Register(r.Context(), request)
	respond(w, r, http.StatusCreated, response, err)
}

func (s *Server) handleScan(w http.ResponseWriter, r *http.Request) {
	player, err := s.optionalPlayer(r)
	if err != nil {
		writeError(w, r, err)
		return
	}
	var request model.ScanRequest
	if err := readJSON(w, r, &request, maxBodyBytes); err != nil {
		writeError(w, r, err)
		return
	}
	result, err := s.rounds.Scan(r.Context(), player, request.Code)
	respond(w, r, http.StatusOK, result, err)
}

func (s *Server) handleMe(w http.ResponseWriter, r *http.Request, player model.PlayerID) {
	snapshot, err := s.playerViews.PlayerSnapshot(r.Context(), player)
	respond(w, r, http.StatusOK, snapshot, err)
}

func (s *Server) handleEmail(w http.ResponseWriter, r *http.Request, player model.PlayerID) {
	var request model.EmailRequest
	if err := readJSON(w, r, &request, maxBodyBytes); err != nil {
		writeError(w, r, err)
		return
	}
	profile, err := s.players.SetEmail(r.Context(), player, request)
	if err == nil {
		s.hub.RefreshPlayer(player)
	}
	respond(w, r, http.StatusOK, profile, err)
}

// answerBody is model.AnswerRequest as it is read. The choice is a pointer
// because a missing or null one must not be read as the first choice.
type answerBody struct {
	Seq    int  `json:"seq"`
	Choice *int `json:"choice"`
}

func (s *Server) handleAnswer(w http.ResponseWriter, r *http.Request, player model.PlayerID) {
	var body answerBody
	if err := readJSON(w, r, &body, maxBodyBytes); err != nil {
		writeError(w, r, err)
		return
	}
	request := model.AnswerRequest{Seq: body.Seq, Choice: -1}
	if body.Choice != nil {
		request.Choice = *body.Choice
	}
	round := model.RoundID(r.PathValue("roundId"))
	result, err := s.rounds.Answer(r.Context(), player, round, request)
	respond(w, r, http.StatusOK, result, err)
}

func (s *Server) handleFight(w http.ResponseWriter, r *http.Request, player model.PlayerID) {
	if !s.config.Online() {
		writeError(w, r, errOnlineOnly)
		return
	}
	result, err := s.rounds.Fight(r.Context(), player, model.POIID(r.PathValue("poiId")))
	respond(w, r, http.StatusOK, result, err)
}

// handleSaveGoogle saves the player's account with the Google account they signed
// in with on the page.
func (s *Server) handleSaveGoogle(w http.ResponseWriter, r *http.Request, player model.PlayerID) {
	if !s.config.Online() {
		writeError(w, r, errOnlineOnly)
		return
	}
	var request model.GoogleRequest
	if err := readJSON(w, r, &request, maxBodyBytes); err != nil {
		writeError(w, r, err)
		return
	}
	profile, err := s.players.SaveWithGoogle(r.Context(), player, request)
	if err == nil {
		s.hub.RefreshPlayer(player)
	}
	respond(w, r, http.StatusOK, profile, err)
}

// handleSignInGoogle signs in a saved player on a new device. It needs no token:
// the Google credential is the proof.
func (s *Server) handleSignInGoogle(w http.ResponseWriter, r *http.Request) {
	if !s.config.Online() {
		writeError(w, r, errOnlineOnly)
		return
	}
	var request model.GoogleRequest
	if err := readJSON(w, r, &request, maxBodyBytes); err != nil {
		writeError(w, r, err)
		return
	}
	var response model.RegisterResponse
	err := s.googleLimit.attempt(r, func() error {
		var err error
		response, err = s.players.SignInWithGoogle(r.Context(), request)
		return err
	})
	respond(w, r, http.StatusOK, response, err)
}

func (s *Server) handleLeave(w http.ResponseWriter, r *http.Request, player model.PlayerID) {
	round := model.RoundID(r.PathValue("roundId"))
	result, err := s.rounds.Leave(r.Context(), player, round)
	respond(w, r, http.StatusOK, result, err)
}
