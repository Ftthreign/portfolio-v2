package service

import (
	"regexp"
	"strings"

	"github.com/microcosm-cc/bluemonday"
)

var (
	ugcPolicy  = bluemonday.UGCPolicy()
	emailRegex = regexp.MustCompile(`^[a-zA-Z0-9.!#$%&'*+/=?^_` + "`" + `{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$`)
	mdScriptRe = regexp.MustCompile(`(?is)<script\b[^>]*>.*?</script>|<script\b[^>]*/>|<iframe\b[^>]*>.*?</iframe>|<iframe\b[^>]*/>`)
	mdEventRe  = regexp.MustCompile(`(?i)\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)`)
	mdJSUriRe  = regexp.MustCompile(`(?i)javascript\s*:`)
)

func SanitizeHTML(input string) string {
	return strings.TrimSpace(ugcPolicy.Sanitize(input))
}

// SanitizeMarkdown strips dangerous script/iframe/event/javascript payloads
// while preserving Markdown syntax characters such as '>' blockquotes.
func SanitizeMarkdown(input string) string {
	cleaned := mdScriptRe.ReplaceAllString(input, "")
	cleaned = mdEventRe.ReplaceAllString(cleaned, "")
	cleaned = mdJSUriRe.ReplaceAllString(cleaned, "")
	return strings.TrimSpace(cleaned)
}

func SanitizePlainText(input string) string {
	return strings.TrimSpace(bluemonday.StrictPolicy().Sanitize(input))
}

func IsValidEmail(email string) bool {
	email = strings.TrimSpace(email)
	if len(email) < 5 || len(email) > 254 {
		return false
	}
	return emailRegex.MatchString(email)
}
