package cms

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strings"

	"portfolio/backend/internal/domain"
	"portfolio/backend/internal/middleware"
	"portfolio/backend/internal/pkg/httphelper"
	"portfolio/backend/internal/service"

	"github.com/google/uuid"
)

type Handler struct {
	repo           domain.Repository
	authService    *service.AuthService
	isProduction   bool
	frontendURL    string
	allowedOrigins []string
}

func NewHandler(repo domain.Repository, authService *service.AuthService, isProduction bool, frontendURL string, allowedOrigins []string) *Handler {
	return &Handler{
		repo:           repo,
		authService:    authService,
		isProduction:   isProduction,
		frontendURL:    frontendURL,
		allowedOrigins: allowedOrigins,
	}
}

func (h *Handler) resolveCMSOriginRedirect(r *http.Request, defaultPath string) string {
	targetPath := defaultPath
	if defaultPath == "/cms/dashboard" {
		targetPath = "/cms"
	}

	// If referer is available from a trusted origin, redirect back to that origin
	if referer := r.Header.Get("Referer"); referer != "" {
		if refURL, err := url.Parse(referer); err == nil && refURL.Host != "" && refURL.Host != r.Host {
			refOrigin := fmt.Sprintf("%s://%s", refURL.Scheme, refURL.Host)
			cleanRef := strings.TrimRight(strings.ToLower(refOrigin), "/")

			isAllowed := false
			for _, allowed := range h.allowedOrigins {
				cleanAllowed := strings.TrimRight(strings.ToLower(allowed), "/")
				if cleanAllowed == "*" || cleanAllowed == cleanRef {
					isAllowed = true
					break
				}
			}

			if isAllowed || cleanRef == strings.TrimRight(strings.ToLower(h.frontendURL), "/") {
				return fmt.Sprintf("%s%s", refOrigin, targetPath)
			}
		}
	}

	// Fallback to configured frontend URL
	if h.frontendURL != "" {
		return fmt.Sprintf("%s%s", strings.TrimRight(h.frontendURL, "/"), targetPath)
	}

	return targetPath
}

func (h *Handler) LoginPage(w http.ResponseWriter, r *http.Request) {
	http.Redirect(w, r, h.resolveCMSOriginRedirect(r, "/cms/login"), http.StatusSeeOther)
}

func (h *Handler) ForbiddenPage(w http.ResponseWriter, r *http.Request) {
	http.Redirect(w, r, h.resolveCMSOriginRedirect(r, "/403?from=/cms"), http.StatusSeeOther)
}

func (h *Handler) Dashboard(w http.ResponseWriter, r *http.Request) {
	http.Redirect(w, r, h.resolveCMSOriginRedirect(r, "/cms/dashboard"), http.StatusSeeOther)
}

func (h *Handler) Projects(w http.ResponseWriter, r *http.Request) {
	http.Redirect(w, r, h.resolveCMSOriginRedirect(r, "/cms/projects"), http.StatusSeeOther)
}

func (h *Handler) Blog(w http.ResponseWriter, r *http.Request) {
	http.Redirect(w, r, h.resolveCMSOriginRedirect(r, "/cms/blog"), http.StatusSeeOther)
}

func (h *Handler) Messages(w http.ResponseWriter, r *http.Request) {
	http.Redirect(w, r, h.resolveCMSOriginRedirect(r, "/cms/messages"), http.StatusSeeOther)
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 1048576) // 1MB payload limit
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Bad request", http.StatusBadRequest)
		return
	}
	email := r.FormValue("email")
	password := r.FormValue("password")

	user, err := h.repo.GetUserByEmail(r.Context(), email)
	var valid bool
	if err != nil || user == nil {
		h.authService.DummyCheckPasswordHash(password)
		valid = false
	} else {
		valid = h.authService.CheckPasswordHash(password, user.PasswordHash)
	}

	if !valid {
		redirectURL := h.resolveCMSOriginRedirect(r, "/cms/login")
		http.Redirect(w, r, redirectURL+"?error=invalid_credentials", http.StatusSeeOther)
		return
	}

	token, _ := h.authService.GenerateToken(user.ID, user.Email)
	http.SetCookie(w, &http.Cookie{
		Name:     "admin_token",
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   h.isProduction,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   86400 * 3,
	})
	http.Redirect(w, r, h.resolveCMSOriginRedirect(r, "/cms/dashboard"), http.StatusSeeOther)
}

func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name:     "admin_token",
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		Secure:   h.isProduction,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   -1,
	})
	http.Redirect(w, r, h.resolveCMSOriginRedirect(r, "/cms/login"), http.StatusSeeOther)
}

// ChangePassword updates the authenticated admin's password after verifying current_password and strength rules.
func (h *Handler) ChangePassword(w http.ResponseWriter, r *http.Request) {
	claims, ok := r.Context().Value(middleware.UserContextKey).(*service.Claims)
	if !ok || claims == nil {
		httphelper.Unauthorized(w, "Unauthorized")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	var currentPassword, newPassword string
	if strings.Contains(r.Header.Get("Content-Type"), "application/json") {
		var payload struct {
			CurrentPassword string `json:"current_password"`
			NewPassword     string `json:"new_password"`
		}
		if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
			httphelper.BadRequest(w, "Invalid JSON payload")
			return
		}
		currentPassword = payload.CurrentPassword
		newPassword = payload.NewPassword
	} else {
		if err := r.ParseForm(); err != nil {
			httphelper.BadRequest(w, "Bad request")
			return
		}
		currentPassword = r.FormValue("current_password")
		newPassword = r.FormValue("new_password")
	}

	user, err := h.repo.GetUserByID(r.Context(), claims.UserID)
	if err != nil || user == nil || !h.authService.CheckPasswordHash(currentPassword, user.PasswordHash) {
		httphelper.Unauthorized(w, "Current password is incorrect")
		return
	}

	if err := h.authService.ValidatePasswordStrength(newPassword); err != nil {
		httphelper.BadRequest(w, err.Error())
		return
	}

	newHash, err := h.authService.HashPassword(newPassword)
	if err != nil {
		httphelper.InternalError(w, err, "Failed to hash new password")
		return
	}

	if err := h.repo.UpdateUserPassword(r.Context(), user.ID, newHash); err != nil {
		httphelper.InternalError(w, err, "Failed to update password")
		return
	}

	if token, err := h.authService.GenerateToken(user.ID, user.Email); err == nil {
		http.SetCookie(w, &http.Cookie{
			Name:     "admin_token",
			Value:    token,
			Path:     "/",
			HttpOnly: true,
			Secure:   h.isProduction,
			SameSite: http.SameSiteLaxMode,
			MaxAge:   86400 * 3,
		})
	}

	httphelper.RenderJSON(w, http.StatusOK, map[string]string{
		"message": "Admin password updated successfully",
	})
}

func (h *Handler) SaveProject(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 10<<20) // 10MB limit
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Bad request", http.StatusBadRequest)
		return
	}

	title := service.SanitizePlainText(r.FormValue("title"))
	slug := httphelper.Slugify(title)
	shortDesc := service.SanitizePlainText(r.FormValue("short_description"))
	fullDesc := service.SanitizeHTML(r.FormValue("full_description"))
	coverURL := service.SanitizePlainText(r.FormValue("cover_image_url"))
	techStr := r.FormValue("tech_stack")
	rawTech := httphelper.SplitComma(techStr)
	var techStack []string
	for _, t := range rawTech {
		if sanitized := service.SanitizePlainText(t); sanitized != "" {
			techStack = append(techStack, sanitized)
		}
	}
	repoURL := service.SanitizePlainText(r.FormValue("repo_url"))
	liveURL := service.SanitizePlainText(r.FormValue("live_url"))
	published := r.FormValue("published") == "true"

	project := &domain.Project{
		Title:            title,
		Slug:             slug,
		ShortDescription: shortDesc,
		FullDescription:  fullDesc,
		CoverImageURL:    coverURL,
		TechStack:        techStack,
		RepoURL:          repoURL,
		LiveURL:          liveURL,
		Published:        published,
	}
	_ = h.repo.CreateProject(r.Context(), project)
	http.Redirect(w, r, h.resolveCMSOriginRedirect(r, "/cms/projects"), http.StatusSeeOther)
}

func (h *Handler) DeleteProject(w http.ResponseWriter, r *http.Request) {
	_ = r.ParseForm()
	idStr := r.FormValue("id")
	id, err := uuid.Parse(idStr)
	if err == nil {
		_ = h.repo.DeleteProject(r.Context(), id)
	}
	http.Redirect(w, r, h.resolveCMSOriginRedirect(r, "/cms/projects"), http.StatusSeeOther)
}

func (h *Handler) SaveBlog(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 10<<20) // 10MB limit
	if err := r.ParseForm(); err != nil {
		http.Error(w, "Bad request", http.StatusBadRequest)
		return
	}

	title := service.SanitizePlainText(r.FormValue("title"))
	slug := httphelper.Slugify(title)
	excerpt := service.SanitizePlainText(r.FormValue("excerpt"))
	content := service.SanitizeHTML(r.FormValue("content"))
	coverURL := service.SanitizePlainText(r.FormValue("cover_image_url"))
	tagStr := r.FormValue("tags")
	rawTags := httphelper.SplitComma(tagStr)
	var tags []string
	for _, t := range rawTags {
		if sanitized := service.SanitizePlainText(t); sanitized != "" {
			tags = append(tags, sanitized)
		}
	}
	published := r.FormValue("published") == "true"

	post := &domain.BlogPost{
		Title:              title,
		Slug:               slug,
		Excerpt:            excerpt,
		Content:            content,
		CoverImageURL:      coverURL,
		Tags:               tags,
		Published:          published,
		ReadingTimeMinutes: httphelper.CalculateReadingTime(content),
	}
	_ = h.repo.CreateBlogPost(r.Context(), post)
	http.Redirect(w, r, h.resolveCMSOriginRedirect(r, "/cms/blog"), http.StatusSeeOther)
}

func (h *Handler) DeleteBlog(w http.ResponseWriter, r *http.Request) {
	_ = r.ParseForm()
	idStr := r.FormValue("id")
	id, err := uuid.Parse(idStr)
	if err == nil {
		_ = h.repo.DeleteBlogPost(r.Context(), id)
	}
	http.Redirect(w, r, h.resolveCMSOriginRedirect(r, "/cms/blog"), http.StatusSeeOther)
}
