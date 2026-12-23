package middleware

import (
	"net/http"
	"time"

	"github.com/go-chi/httprate"
)

func LoginRateLimiter() func(http.Handler) http.Handler {
	return httprate.LimitByIP(5, 1*time.Minute)
}

func ContactRateLimiter() func(http.Handler) http.Handler {
	return httprate.LimitByIP(3, 2*time.Minute)
}

func TrackRateLimiter() func(http.Handler) http.Handler {
	return httprate.LimitByIP(10, 1*time.Minute)
}
