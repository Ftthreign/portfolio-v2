package api

import (
	"encoding/json"
	"io"
	"net"
	"net/http"
	"strings"

	"portfolio/backend/internal/service"
)

type trackVisitRequest struct {
	URL      string `json:"url"`
	Path     string `json:"path"`
	Title    string `json:"title"`
	Referrer string `json:"referrer"`
	Screen   string `json:"screen"`
	Language string `json:"language"`
	Timezone string `json:"timezone"`
	Theme    string `json:"theme"`
}

func extractClientIP(r *http.Request) string {
	if cfIP := strings.TrimSpace(r.Header.Get("CF-Connecting-IP")); cfIP != "" {
		return cfIP
	}
	if xff := strings.TrimSpace(r.Header.Get("X-Forwarded-For")); xff != "" {
		parts := strings.Split(xff, ",")
		if len(parts) > 0 && strings.TrimSpace(parts[0]) != "" {
			return strings.TrimSpace(parts[0])
		}
	}
	if host, _, err := net.SplitHostPort(strings.TrimSpace(r.RemoteAddr)); err == nil && host != "" {
		return host
	}
	return strings.TrimSpace(r.RemoteAddr)
}

func (h *Handler) TrackVisit(w http.ResponseWriter, r *http.Request) {
	if h.visitorWebhook == nil || !h.visitorWebhook.IsConfigured() {
		w.WriteHeader(http.StatusNoContent)
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 4096)
	raw, err := io.ReadAll(r.Body)
	if err != nil {
		w.WriteHeader(http.StatusNoContent)
		return
	}

	var payload trackVisitRequest
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &payload)
	}

	path := strings.TrimSpace(payload.Path)
	if path == "" {
		path = "/"
	}

	h.visitorWebhook.TrackVisit(service.VisitEvent{
		URL:       strings.TrimSpace(payload.URL),
		Path:      path,
		Title:     strings.TrimSpace(payload.Title),
		Referrer:  strings.TrimSpace(payload.Referrer),
		Screen:    strings.TrimSpace(payload.Screen),
		Language:  strings.TrimSpace(payload.Language),
		Timezone:  strings.TrimSpace(payload.Timezone),
		Theme:     strings.TrimSpace(payload.Theme),
		UserAgent: r.UserAgent(),
		IP:        extractClientIP(r),
		CFCountry: r.Header.Get("CF-IPCountry"),
		CFCity:    r.Header.Get("CF-IPCity"),
	})

	w.WriteHeader(http.StatusNoContent)
}
