package service

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
)

type VisitEvent struct {
	URL       string
	Path      string
	Title     string
	Referrer  string
	Screen    string
	Language  string
	Timezone  string
	Theme     string
	UserAgent string
	IP        string
	CFCountry string
	CFCity    string
}

type VisitorWebhookService struct {
	webhookURL string
	httpClient *http.Client
	locWIB     *time.Location

	mu           sync.Mutex
	todayDate    string
	todayCount   int
	recentVisits map[string]time.Time
	cooldown     time.Duration
}

var botKeywords = []string{
	"bot", "spider", "crawl", "slurp", "lighthouse", "pagespeed",
	"headlesschrome", "phantomjs", "puppeteer", "playwright",
	"curl/", "wget/", "python-requests", "go-http-client",
	"uptime", "pingdom", "statuscake", "facebookexternalhit",
	"twitterbot", "linkedinbot", "whatsapp", "telegrambot", "discordbot",
}

func NewVisitorWebhookService(webhookURL string) *VisitorWebhookService {
	loc, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		loc = time.FixedZone("WIB", 7*3600)
	}
	return &VisitorWebhookService{
		webhookURL:   strings.TrimSpace(webhookURL),
		httpClient:   &http.Client{Timeout: 5 * time.Second},
		locWIB:       loc,
		recentVisits: make(map[string]time.Time),
		cooldown:     15 * time.Minute,
	}
}

func (s *VisitorWebhookService) IsConfigured() bool {
	return s != nil && s.webhookURL != ""
}

func isBotUserAgent(ua string) bool {
	lower := strings.ToLower(strings.TrimSpace(ua))
	if lower == "" {
		return true
	}
	for _, kw := range botKeywords {
		if strings.Contains(lower, kw) {
			return true
		}
	}
	return false
}

func detectDeviceType(ua string) string {
	lower := strings.ToLower(ua)
	if strings.Contains(lower, "tablet") || strings.Contains(lower, "ipad") {
		return "Tablet"
	}
	if strings.Contains(lower, "mobi") || strings.Contains(lower, "android") || strings.Contains(lower, "iphone") {
		return "Mobile"
	}
	return "Desktop"
}

func parseBrowserAndOS(ua string) string {
	lower := strings.ToLower(ua)

	browser := "Unknown Browser"
	switch {
	case strings.Contains(lower, "edg/"):
		browser = "Edge"
	case strings.Contains(lower, "opr/") || strings.Contains(lower, "opera"):
		browser = "Opera"
	case strings.Contains(lower, "firefox/"):
		browser = "Firefox"
	case strings.Contains(lower, "chrome/") && !strings.Contains(lower, "chromium"):
		browser = "Chrome"
	case strings.Contains(lower, "safari/") && !strings.Contains(lower, "chrome/"):
		browser = "Safari"
	case strings.Contains(lower, "chromium"):
		browser = "Chromium"
	}

	osName := "Unknown OS"
	switch {
	case strings.Contains(lower, "iphone") || strings.Contains(lower, "ipad") || strings.Contains(lower, "cpu os"):
		osName = "iOS"
	case strings.Contains(lower, "android"):
		osName = "Android"
	case strings.Contains(lower, "windows"):
		osName = "Windows"
	case strings.Contains(lower, "mac os x") || strings.Contains(lower, "macintosh"):
		osName = "macOS"
	case strings.Contains(lower, "linux"):
		osName = "Linux"
	}

	return fmt.Sprintf("%s · %s", browser, osName)
}

func extractUTMSummary(rawURL string) string {
	parsed, err := url.Parse(rawURL)
	if err != nil {
		return ""
	}
	q := parsed.Query()
	var parts []string
	if v := strings.TrimSpace(q.Get("utm_source")); v != "" {
		parts = append(parts, "source="+v)
	}
	if v := strings.TrimSpace(q.Get("utm_medium")); v != "" {
		parts = append(parts, "medium="+v)
	}
	if v := strings.TrimSpace(q.Get("utm_campaign")); v != "" {
		parts = append(parts, "campaign="+v)
	}
	return strings.Join(parts, " · ")
}

func isPrivateOrLoopbackIP(ipStr string) bool {
	ip := net.ParseIP(strings.TrimSpace(ipStr))
	if ip == nil {
		return true
	}
	return ip.IsLoopback() || ip.IsPrivate() || ip.IsUnspecified()
}

func (s *VisitorWebhookService) shouldTrackAndIncrement(ip, path string, now time.Time) (int, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	dateKey := now.In(s.locWIB).Format("2006-01-02")
	if s.todayDate != dateKey {
		s.todayDate = dateKey
		s.todayCount = 0
	}

	dedupKey := ip + "|" + path
	if lastSeen, ok := s.recentVisits[dedupKey]; ok && now.Sub(lastSeen) < s.cooldown {
		return s.todayCount, false
	}

	if len(s.recentVisits) > 500 {
		for k, ts := range s.recentVisits {
			if now.Sub(ts) >= s.cooldown {
				delete(s.recentVisits, k)
			}
		}
	}

	s.recentVisits[dedupKey] = now
	s.todayCount++
	return s.todayCount, true
}

func (s *VisitorWebhookService) resolveLocation(ctx context.Context, ev VisitEvent) string {
	city := strings.TrimSpace(ev.CFCity)
	country := strings.TrimSpace(ev.CFCountry)

	if city != "" && country != "" {
		return fmt.Sprintf("%s, %s", city, country)
	}
	if country != "" && country != "XX" && country != "T1" {
		return country
	}
	if isPrivateOrLoopbackIP(ev.IP) {
		return "Localhost / Private Network"
	}

	geoCtx, cancel := context.WithTimeout(ctx, 2500*time.Millisecond)
	defer cancel()

	req, err := http.NewRequestWithContext(geoCtx, http.MethodGet, "https://ipapi.co/"+ev.IP+"/json/", nil)
	if err != nil {
		return "Tidak diketahui"
	}
	req.Header.Set("User-Agent", "portfolio-backend/1.0")

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return "Tidak diketahui"
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "Tidak diketahui"
	}

	var geo struct {
		City        string `json:"city"`
		CountryName string `json:"country_name"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&geo); err != nil {
		return "Tidak diketahui"
	}

	if geo.City != "" && geo.CountryName != "" {
		return fmt.Sprintf("%s, %s", geo.City, geo.CountryName)
	}
	if geo.CountryName != "" {
		return geo.CountryName
	}
	return "Tidak diketahui"
}

func truncateText(s string, max int) string {
	s = strings.TrimSpace(s)
	if len(s) <= max {
		return s
	}
	return s[:max] + "..."
}

func valueOrDash(s string) string {
	s = strings.TrimSpace(s)
	if s == "" {
		return "-"
	}
	return s
}

// TrackVisit records a visit and dispatches a Discord webhook embed asynchronously.
func (s *VisitorWebhookService) TrackVisit(ev VisitEvent) {
	if !s.IsConfigured() {
		slog.Debug("Visitor webhook skipped: DISCORD_WEBHOOK_URL is not configured")
		return
	}
	if strings.HasPrefix(ev.Path, "/cms") {
		slog.Debug("Visitor webhook skipped: CMS path", "path", ev.Path)
		return
	}
	if isBotUserAgent(ev.UserAgent) {
		slog.Debug("Visitor webhook skipped: bot user-agent", "ua", ev.UserAgent)
		return
	}

	now := time.Now()
	todayCount, allowed := s.shouldTrackAndIncrement(ev.IP, ev.Path, now)
	if !allowed {
		slog.Debug("Visitor webhook skipped: cooldown active", "ip", ev.IP, "path", ev.Path)
		return
	}

	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		visitTime := now.In(s.locWIB).Format("02/01/2006, 15:04:05 WIB")
		location := s.resolveLocation(ctx, ev)
		deviceType := detectDeviceType(ev.UserAgent)
		browserOS := parseBrowserAndOS(ev.UserAgent)

		referrer := strings.TrimSpace(ev.Referrer)
		if referrer == "" {
			referrer = "Langsung / No Referrer"
		}
		if utm := extractUTMSummary(ev.URL); utm != "" {
			referrer = fmt.Sprintf("%s\nUTM: `%s`", referrer, utm)
		}

		openedURL := strings.TrimSpace(ev.URL)
		if openedURL == "" {
			openedURL = ev.Path
		}
		pageDisplay := truncateText(openedURL, 200)
		if title := strings.TrimSpace(ev.Title); title != "" {
			pageDisplay = fmt.Sprintf("**%s**\n%s", truncateText(title, 90), pageDisplay)
		}

		ipDisplay := strings.TrimSpace(ev.IP)
		if ipDisplay == "" {
			ipDisplay = "Tidak diketahui"
		}

		screenTheme := valueOrDash(ev.Screen)
		if theme := strings.TrimSpace(ev.Theme); theme != "" {
			if screenTheme == "-" {
				screenTheme = theme
			} else {
				screenTheme = fmt.Sprintf("%s · %s", screenTheme, theme)
			}
		}

		payload := map[string]interface{}{
			"embeds": []map[string]interface{}{
				{
					"title": "Pengunjung Baru Terdeteksi!",
					"color": 0x2563EB, // Governor Bay 600
					"fields": []map[string]interface{}{
						{"name": "Waktu Kunjungan", "value": visitTime, "inline": true},
						{"name": "Lokasi", "value": location, "inline": true},
						{"name": "IP Address", "value": ipDisplay, "inline": true},

						{"name": "Total Hari Ini", "value": fmt.Sprintf("%dx", todayCount), "inline": true},
						{"name": "Device", "value": deviceType, "inline": true},
						{"name": "Browser & OS", "value": browserOS, "inline": true},

						{"name": "Layar & Tema", "value": screenTheme, "inline": true},
						{"name": "Bahasa", "value": valueOrDash(ev.Language), "inline": true},
						{"name": "Zona Waktu", "value": valueOrDash(ev.Timezone), "inline": true},

						{"name": "Halaman & URL", "value": pageDisplay, "inline": false},
						{"name": "Referrer", "value": truncateText(referrer, 240), "inline": false},
						{"name": "User Agent", "value": truncateText(ev.UserAgent, 140), "inline": false},
					},
					"footer": map[string]string{
						"text": "Tracking Otomatis oleh Portofolio Anda",
					},
					"timestamp": now.UTC().Format(time.RFC3339),
				},
			},
		}

		body, err := json.Marshal(payload)
		if err != nil {
			slog.Warn("Failed to marshal Discord webhook payload", "error", err)
			return
		}

		req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.webhookURL, bytes.NewReader(body))
		if err != nil {
			slog.Warn("Failed to create Discord webhook request", "error", err)
			return
		}
		req.Header.Set("Content-Type", "application/json")

		resp, err := s.httpClient.Do(req)
		if err != nil {
			slog.Warn("Failed to send Discord visitor webhook", "error", err)
			return
		}
		defer resp.Body.Close()

		if resp.StatusCode >= 400 {
			slog.Warn("Discord visitor webhook returned non-success status", "status", resp.StatusCode)
			return
		}
		slog.Debug("Discord visitor webhook delivered", "status", resp.StatusCode, "path", ev.Path, "today_count", todayCount)
	}()
}
