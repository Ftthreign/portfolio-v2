package middleware

import (
	"context"
	"net/http"
	"strings"

	"portfolio/backend/internal/service"
)

type contextKey string

const UserContextKey contextKey = "user"

func JWTMiddleware(authService *service.AuthService) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			var tokenStr string

			cookie, err := r.Cookie("admin_token")
			if err == nil && cookie.Value != "" {
				tokenStr = cookie.Value
			} else {
				authHeader := r.Header.Get("Authorization")
				if strings.HasPrefix(authHeader, "Bearer ") {
					tokenStr = strings.TrimPrefix(authHeader, "Bearer ")
				}
			}

			if tokenStr == "" {
				handleUnauthorized(w, r)
				return
			}

			claims, err := authService.ValidateToken(tokenStr)
			if err != nil {
				handleUnauthorized(w, r)
				return
			}

			ctx := context.WithValue(r.Context(), UserContextKey, claims)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func handleUnauthorized(w http.ResponseWriter, r *http.Request) {
	if strings.HasPrefix(r.URL.Path, "/cms") && !strings.Contains(r.Header.Get("Accept"), "application/json") {
		http.Redirect(w, r, "/cms/login", http.StatusSeeOther)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusUnauthorized)
	_, _ = w.Write([]byte(`{"error":"unauthorized"}`))
}
