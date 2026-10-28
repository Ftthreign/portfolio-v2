package api

import (
	"net/http"
	"strings"

	"portfolio/backend/internal/domain"
	"portfolio/backend/internal/pkg/httphelper"
	"portfolio/backend/internal/service"

	"github.com/go-chi/chi/v5"
)

type Handler struct {
	repo domain.Repository
}

func NewHandler(repo domain.Repository) *Handler {
	return &Handler{repo: repo}
}

func (h *Handler) GetProfile(w http.ResponseWriter, r *http.Request) {
	profile, err := h.repo.GetProfile(r.Context())
	if err != nil || profile == nil {
		httphelper.OK(w, map[string]string{
			"name":     "Ftthreign",
			"tagline":  "Fullstack Engineer & Systems Builder",
			"bio":      "Crafting thoughtful digital experiences with Go, TypeScript, Astro, and PostgreSQL.",
			"location": "Indonesia",
		})
		return
	}
	httphelper.OK(w, profile)
}

func (h *Handler) GetProjects(w http.ResponseWriter, r *http.Request) {
	limit, offset, page := httphelper.ParsePagination(r, 10)
	projects, total, err := h.repo.GetProjects(r.Context(), true, limit, offset)
	if err != nil {
		httphelper.InternalError(w, err, "failed to get projects")
		return
	}
	httphelper.RenderPaginated(w, r, projects, total, page, limit)
}

func (h *Handler) GetProjectBySlug(w http.ResponseWriter, r *http.Request) {
	slug := chi.URLParam(r, "slug")
	project, err := h.repo.GetProjectBySlug(r.Context(), slug)
	if err != nil || project == nil {
		httphelper.NotFound(w, "project not found")
		return
	}
	httphelper.OK(w, project)
}

func (h *Handler) GetBlogPosts(w http.ResponseWriter, r *http.Request) {
	limit, offset, page := httphelper.ParsePagination(r, 10)
	posts, total, err := h.repo.GetBlogPosts(r.Context(), true, limit, offset)
	if err != nil {
		httphelper.InternalError(w, err, "failed to get blog posts")
		return
	}
	httphelper.RenderPaginated(w, r, posts, total, page, limit)
}

func (h *Handler) GetBlogPostBySlug(w http.ResponseWriter, r *http.Request) {
	slug := chi.URLParam(r, "slug")
	post, err := h.repo.GetBlogPostBySlug(r.Context(), slug)
	if err != nil || post == nil {
		httphelper.NotFound(w, "blog post not found")
		return
	}
	httphelper.OK(w, post)
}

func (h *Handler) SubmitContactMessage(w http.ResponseWriter, r *http.Request) {
	var msg domain.ContactMessage
	if err := httphelper.ParseJSON(w, r, &msg); err != nil {
		httphelper.BadRequest(w, "invalid input: payload too large or invalid json")
		return
	}

	msg.Name = service.SanitizePlainText(msg.Name)
	msg.Subject = service.SanitizePlainText(msg.Subject)
	msg.Message = service.SanitizePlainText(msg.Message)
	msg.Email = strings.TrimSpace(msg.Email)

	if msg.Name == "" || msg.Email == "" || msg.Message == "" {
		httphelper.BadRequest(w, "nama, email, dan pesan wajib diisi")
		return
	}

	if !service.IsValidEmail(msg.Email) {
		httphelper.BadRequest(w, "format email tidak valid")
		return
	}

	if len(msg.Name) > 100 || len(msg.Subject) > 200 || len(msg.Message) > 5000 {
		httphelper.BadRequest(w, "karakter input melebihi batas maksimal")
		return
	}

	if err := h.repo.SaveContactMessage(r.Context(), &msg); err != nil {
		httphelper.InternalError(w, err, "gagal menyimpan pesan")
		return
	}

	httphelper.Created(w, map[string]interface{}{
		"success": true,
		"message": "Pesan Anda berhasil diterima",
	})
}

func (h *Handler) GetTechStack(w http.ResponseWriter, r *http.Request) {
	projects, _, err := h.repo.GetProjects(r.Context(), true, 0, 0)
	if err != nil {
		httphelper.OK(w, []string{})
		return
	}
	seen := make(map[string]bool)
	var list []string
	for _, p := range projects {
		for _, t := range p.TechStack {
			t = strings.TrimSpace(t)
			if t != "" && !seen[t] {
				seen[t] = true
				list = append(list, t)
			}
		}
	}
	if list == nil {
		list = []string{}
	}
	httphelper.OK(w, list)
}

func (h *Handler) GetSkills(w http.ResponseWriter, r *http.Request) {
	categories, err := h.repo.GetSkillCategoriesWithSkills(r.Context())
	if err != nil || len(categories) == 0 {
		httphelper.OK(w, []domain.SkillCategory{})
		return
	}
	httphelper.OK(w, categories)
}

func (h *Handler) GetExperiences(w http.ResponseWriter, r *http.Request) {
	limit, offset, page := httphelper.ParsePagination(r, 10)
	experiences, total, err := h.repo.GetExperiences(r.Context(), limit, offset)
	if err != nil {
		httphelper.InternalError(w, err, "failed to get experiences")
		return
	}
	httphelper.RenderPaginated(w, r, experiences, total, page, limit)
}

func (h *Handler) GetAdminProjects(w http.ResponseWriter, r *http.Request) {
	limit, offset, page := httphelper.ParsePagination(r, 50)
	projects, total, err := h.repo.GetProjects(r.Context(), false, limit, offset)
	if err != nil {
		httphelper.InternalError(w, err, "failed to get admin projects")
		return
	}
	httphelper.RenderPaginated(w, r, projects, total, page, limit)
}

func (h *Handler) GetAdminBlogPosts(w http.ResponseWriter, r *http.Request) {
	limit, offset, page := httphelper.ParsePagination(r, 50)
	posts, total, err := h.repo.GetBlogPosts(r.Context(), false, limit, offset)
	if err != nil {
		httphelper.InternalError(w, err, "failed to get admin blog posts")
		return
	}
	httphelper.RenderPaginated(w, r, posts, total, page, limit)
}

func (h *Handler) GetContactMessages(w http.ResponseWriter, r *http.Request) {
	messages, err := h.repo.GetContactMessages(r.Context())
	if err != nil {
		httphelper.InternalError(w, err, "failed to get contact messages")
		return
	}
	if messages == nil {
		messages = []domain.ContactMessage{}
	}
	httphelper.OK(w, messages)
}
