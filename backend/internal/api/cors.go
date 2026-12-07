package api

import (
	"net/http"
	"net/url"
)

// The answer to a preflight is kept by the browser this long, in seconds.
const corsMaxAge = "600"

// allowPublicOrigin lets the page at the public URL call the API from another
// origin, as when the frontend is on its own host and the API on a server. Any
// other origin gets no CORS headers, so the browser refuses it. Auth is a bearer
// token, never a cookie, so credentials are not allowed.
//
// Behind one host, as at the venue, the page and the API share an origin and the
// headers change nothing.
func allowPublicOrigin(publicURL *url.URL, next http.Handler) http.Handler {
	allowed := origin(publicURL)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Add("Vary", "Origin")
		if r.Header.Get("Origin") != allowed {
			next.ServeHTTP(w, r)
			return
		}
		w.Header().Set("Access-Control-Allow-Origin", allowed)
		// A preflight asks before the real request: a request with a token or a
		// JSON body is not simple. The mux would answer it 405.
		if r.Method == http.MethodOptions && r.Header.Get("Access-Control-Request-Method") != "" {
			w.Header().Add("Vary", "Access-Control-Request-Method")
			w.Header().Add("Vary", "Access-Control-Request-Headers")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE")
			w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
			w.Header().Set("Access-Control-Max-Age", corsMaxAge)
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// origin is the scheme and host of a URL, as a browser sends it in Origin.
func origin(u *url.URL) string {
	return u.Scheme + "://" + u.Host
}
