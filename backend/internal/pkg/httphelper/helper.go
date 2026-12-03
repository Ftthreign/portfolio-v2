package httphelper

import (
	"encoding/json"
	"net/http"
	"regexp"
	"strings"
)

var nonAlnumSlugRe = regexp.MustCompile(`[^a-z0-9]+`)

func ParseJSON(w http.ResponseWriter, r *http.Request, v interface{}) error {
	return ParseJSONWithLimit(w, r, v, 1048576) 
}

func ParseJSONWithLimit(w http.ResponseWriter, r *http.Request, v interface{}, maxBytes int64) error {
	r.Body = http.MaxBytesReader(w, r.Body, maxBytes)
	return json.NewDecoder(r.Body).Decode(v)
}

func RenderJSON(w http.ResponseWriter, status int, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func Slugify(text string) string {
	slug := strings.ToLower(strings.TrimSpace(text))
	slug = nonAlnumSlugRe.ReplaceAllString(slug, "-")
	return strings.Trim(slug, "-")
}

func SplitComma(input string) []string {
	if strings.TrimSpace(input) == "" {
		return []string{}
	}
	parts := strings.Split(input, ",")
	var result []string
	for _, p := range parts {
		if trimmed := strings.TrimSpace(p); trimmed != "" {
			result = append(result, trimmed)
		}
	}
	return result
}

func CalculateReadingTime(content string) int {
	words := len(strings.Fields(content))
	minutes := words / 200
	if minutes < 1 {
		return 1
	}
	return minutes
}
