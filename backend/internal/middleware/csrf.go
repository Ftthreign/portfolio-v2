package middleware

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"net/http"
	"net/url"
	"regexp"
	"strings"
)

const (
	CSRFCookieName = "csrf_token"
	CSRFFormField  = "csrf_token"
	CSRFHeaderName = "X-CSRF-Token"
)

type csrfContextKey string

const CSRFContextKey csrfContextKey = "csrf_token"

func generateToken() string {
	bytes := make([]byte, 32)
	if _, err := rand.Read(bytes); err != nil {
		return ""
	}
	return hex.EncodeToString(bytes)
}

func isOriginTrusted(clientOrigin string, allowedOrigins []string) bool {
	if clientOrigin == "" {
		return false
	}
	cleanClient := strings.TrimRight(strings.ToLower(clientOrigin), "/")
	for _, allowed := range allowedOrigins {
		cleanAllowed := strings.TrimRight(strings.ToLower(allowed), "/")
		if cleanAllowed == "*" || cleanAllowed == cleanClient {
			return true
		}
		if strings.Contains(cleanAllowed, "*") {
			pattern := "^" + strings.ReplaceAll(regexp.QuoteMeta(cleanAllowed), "\\*", ".*") + "$"
			if matched, _ := regexp.MatchString(pattern, cleanClient); matched {
				return true
			}
		}
	}
	return false
}

func CSRFMiddleware(isProduction bool, allowedOrigins []string, defaultFrontendURL string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			var token string
			cookie, err := r.Cookie(CSRFCookieName)
			if err == nil && cookie.Value != "" {
				token = cookie.Value
			} else {
				token = generateToken()
				http.SetCookie(w, &http.Cookie{
					Name:     CSRFCookieName,
					Value:    token,
					Path:     "/",
					HttpOnly: false,
					Secure:   isProduction,
					SameSite: http.SameSiteLaxMode,
					MaxAge:   86400 * 3,
				})
			}

			ctx := context.WithValue(r.Context(), CSRFContextKey, token)
			r = r.WithContext(ctx)

			// Safe HTTP methods do not modify server state
			if r.Method == http.MethodGet || r.Method == http.MethodHead || r.Method == http.MethodOptions || r.Method == http.MethodTrace {
				next.ServeHTTP(w, r)
				return
			}

			cleanPath := strings.TrimRight(r.URL.Path, "/")
			isCMSMutation := strings.HasPrefix(cleanPath, "/cms")
			isCookieAdminAPI := strings.HasPrefix(cleanPath, "/api/v1/admin") &&
				!strings.HasPrefix(r.Header.Get("Authorization"), "Bearer ")

			if isCMSMutation || isCookieAdminAPI {
				var clientOrigin string
				if origin := r.Header.Get("Origin"); origin != "" {
					clientOrigin = origin
				} else if referer := r.Header.Get("Referer"); referer != "" {
					if refURL, err := url.Parse(referer); err == nil && refURL.Host != "" {
						clientOrigin = fmt.Sprintf("%s://%s", refURL.Scheme, refURL.Host)
					}
				}

				isTrusted := isOriginTrusted(clientOrigin, allowedOrigins)

				// Astro's cross-origin login form posts directly without Go's template CSRF field:
				if cleanPath == "/cms/login" {
					if !isProduction {
						next.ServeHTTP(w, r)
						return
					}
					fetchSite := strings.ToLower(strings.TrimSpace(r.Header.Get("Sec-Fetch-Site")))
					if fetchSite == "cross-site" && !isTrusted {
						http.Error(w, "Forbidden: Untrusted login origin", http.StatusForbidden)
						return
					}
					if clientOrigin != "" && !isTrusted {
						reqHost := strings.ToLower(strings.TrimSpace(r.Header.Get("X-Forwarded-Host")))
						if reqHost == "" {
							reqHost = strings.ToLower(strings.TrimSpace(r.Host))
						}
						if parsedOrigin, parseErr := url.Parse(clientOrigin); parseErr != nil || strings.ToLower(parsedOrigin.Host) != reqHost {
							http.Error(w, "Forbidden: Untrusted login origin", http.StatusForbidden)
							return
						}
					}
					next.ServeHTTP(w, r)
					return
				}

				clientToken := r.Header.Get(CSRFHeaderName)
				if clientToken == "" {
					clientToken = r.FormValue(CSRFFormField)
				}

				tokenMatches := clientToken != "" && subtle.ConstantTimeCompare([]byte(token), []byte(clientToken)) == 1

				if (!isProduction && isTrusted) || tokenMatches {
					next.ServeHTTP(w, r)
					return
				}

				if isCookieAdminAPI {
					w.Header().Set("Content-Type", "application/json")
					w.WriteHeader(http.StatusForbidden)
					_, _ = w.Write([]byte(`{"error":"forbidden: invalid or missing CSRF token"}`))
					return
				}

				redirectBase := defaultFrontendURL
				if isTrusted && clientOrigin != "" {
					redirectBase = clientOrigin
				}

				if redirectBase != "" {
					redirectURL := fmt.Sprintf("%s/403?from=%s&reason=csrf", strings.TrimRight(redirectBase, "/"), url.QueryEscape(r.URL.Path))
					http.Redirect(w, r, redirectURL, http.StatusSeeOther)
					return
				}

				http.Error(w, "Forbidden: Invalid or missing CSRF token", http.StatusForbidden)
				return
			}

			next.ServeHTTP(w, r)
		})
	}
}

func GetCSRFToken(r *http.Request) string {
	if token, ok := r.Context().Value(CSRFContextKey).(string); ok && token != "" {
		return token
	}
	if cookie, err := r.Cookie(CSRFCookieName); err == nil && cookie.Value != "" {
		return cookie.Value
	}
	return ""
}
