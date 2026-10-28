package cms

import (
	"fmt"
	"net/http"
	"net/url"
	"strings"

	"portfolio/backend/internal/domain"
	"portfolio/backend/internal/pkg/httphelper"
	"portfolio/backend/internal/service"
	"portfolio/backend/internal/view"

	"github.com/google/uuid"
)

type Handler struct {
	repo           domain.Repository
	authService    *service.AuthService
	viewEngine     *view.Engine
	isProduction   bool
	frontendURL    string
	allowedOrigins []string
}

func NewHandler(repo domain.Repository, authService *service.AuthService, viewEngine *view.Engine, isProduction bool, frontendURL string, allowedOrigins []string) *Handler {
	return &Handler{
		repo:           repo,
		authService:    authService,
		viewEngine:     viewEngine,
		isProduction:   isProduction,
		frontendURL:    frontendURL,
		allowedOrigins: allowedOrigins,
	}
}

func (h *Handler) resolveCMSOriginRedirect(r *http.Request, defaultPath string) string {
	referer := r.Header.Get("Referer")
	if referer == "" {
		return defaultPath
	}

	refURL, err := url.Parse(referer)
	if err != nil || refURL.Host == "" {
		return defaultPath
	}

	// If request came from the same host as the Go backend, retain relative redirect
	if refURL.Host == r.Host {
		return defaultPath
	}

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

	if !isAllowed && cleanRef != strings.TrimRight(strings.ToLower(h.frontendURL), "/") {
		return defaultPath
	}

	targetPath := defaultPath
	if defaultPath == "/cms/dashboard" {
		targetPath = "/cms"
	}

	return fmt.Sprintf("%s%s", refOrigin, targetPath)
}

func (h *Handler) LoginPage(w http.ResponseWriter, r *http.Request) {
	if h.viewEngine != nil {
		_ = h.viewEngine.RenderStandalone(w, r, "login", nil)
		return
	}
	http.Error(w, "Template engine unavailable", http.StatusInternalServerError)
}

func (h *Handler) ForbiddenPage(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusForbidden)
	if h.viewEngine != nil {
		_ = h.viewEngine.RenderCMS(w, r, "403", "forbidden", map[string]interface{}{
			"Title": "403 Akses Ditolak",
		})
		return
	}
	http.Error(w, "403 Forbidden", http.StatusForbidden)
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
		if redirectURL != "/cms/login" {
			http.Redirect(w, r, redirectURL+"?error=invalid_credentials", http.StatusSeeOther)
			return
		}
		if h.viewEngine != nil {
			_ = h.viewEngine.RenderStandalone(w, r, "login", map[string]interface{}{
				"Error": "Email atau password salah.",
			})
		}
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

func (h *Handler) Dashboard(w http.ResponseWriter, r *http.Request) {
	projects, _, _ := h.repo.GetProjects(r.Context(), false, 0, 0)
	posts, _, _ := h.repo.GetBlogPosts(r.Context(), false, 0, 0)
	messages, _ := h.repo.GetContactMessages(r.Context())

	_ = h.viewEngine.RenderCMS(w, r, "dashboard", "dashboard", map[string]interface{}{
		"ProjectCount": len(projects),
		"BlogCount":    len(posts),
		"MessageCount": len(messages),
	})
}

func (h *Handler) Projects(w http.ResponseWriter, r *http.Request) {
	projects, _, _ := h.repo.GetProjects(r.Context(), false, 0, 0)
	_ = h.viewEngine.RenderCMS(w, r, "projects", "projects", map[string]interface{}{
		"Projects": projects,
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

func (h *Handler) Blog(w http.ResponseWriter, r *http.Request) {
	posts, _, _ := h.repo.GetBlogPosts(r.Context(), false, 0, 0)
	_ = h.viewEngine.RenderCMS(w, r, "blog", "blog", map[string]interface{}{
		"BlogPosts": posts,
	})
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

func (h *Handler) Messages(w http.ResponseWriter, r *http.Request) {
	messages, _ := h.repo.GetContactMessages(r.Context())
	_ = h.viewEngine.RenderCMS(w, r, "messages", "messages", map[string]interface{}{
		"Messages": messages,
	})
}
