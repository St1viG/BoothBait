package api

import (
	"net/http"

	"BoothBait/internal/model"
)

func (s *Server) tabletRoutes() {
	s.mux.HandleFunc(model.RouteTabletPair, s.handlePair)
	s.mux.HandleFunc(model.RouteTablet, withToken(s.tablets.Authenticate, s.handleTablet))
}

func (s *Server) handlePair(w http.ResponseWriter, r *http.Request) {
	var request model.PairRequest
	if err := readJSON(w, r, &request, maxBodyBytes); err != nil {
		writeError(w, r, err)
		return
	}
	var response model.PairResponse
	err := s.pairingLimit.attempt(r, func() (err error) {
		response, err = s.tablets.Pair(r.Context(), request.PairingCode)
		return err
	})
	if err == nil {
		// The POI's previous token is no longer valid.
		s.hub.RevokeTablet(response.POI.ID)
	}
	respond(w, r, http.StatusOK, response, err)
}

func (s *Server) handleTablet(w http.ResponseWriter, r *http.Request, poi model.POIID) {
	snapshot, err := s.tabletViews.TabletSnapshot(r.Context(), poi)
	respond(w, r, http.StatusOK, snapshot, err)
}
