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
		httphelper.RenderJSON(w, http.StatusOK, map[string]string{
			"name":     "Ftthreign",
			"tagline":  "Fullstack Engineer & Systems Builder",
			"bio":      "Crafting thoughtful digital experiences with Go, TypeScript, Astro, and PostgreSQL.",
			"location": "Indonesia",
		})
		return
	}
	httphelper.RenderJSON(w, http.StatusOK, profile)
}

func (h *Handler) GetProjects(w http.ResponseWriter, r *http.Request) {
	projects, err := h.repo.GetProjects(r.Context(), true)
	if err != nil || len(projects) == 0 {
		httphelper.RenderJSON(w, http.StatusOK, []domain.Project{})
		return
	}
	httphelper.RenderJSON(w, http.StatusOK, projects)
}

func (h *Handler) GetProjectBySlug(w http.ResponseWriter, r *http.Request) {
	slug := chi.URLParam(r, "slug")
	project, err := h.repo.GetProjectBySlug(r.Context(), slug)
	if err != nil || project == nil {
		httphelper.RenderError(w, http.StatusNotFound, "project not found")
		return
	}
	httphelper.RenderJSON(w, http.StatusOK, project)
}

func (h *Handler) GetBlogPosts(w http.ResponseWriter, r *http.Request) {
	posts, err := h.repo.GetBlogPosts(r.Context(), true)
	if err != nil || len(posts) == 0 {
		httphelper.RenderJSON(w, http.StatusOK, []domain.BlogPost{})
		return
	}
	httphelper.RenderJSON(w, http.StatusOK, posts)
}

func (h *Handler) GetBlogPostBySlug(w http.ResponseWriter, r *http.Request) {
	slug := chi.URLParam(r, "slug")
	post, err := h.repo.GetBlogPostBySlug(r.Context(), slug)
	if err != nil || post == nil {
		httphelper.RenderError(w, http.StatusNotFound, "blog post not found")
		return
	}
	httphelper.RenderJSON(w, http.StatusOK, post)
}

func (h *Handler) SubmitContactMessage(w http.ResponseWriter, r *http.Request) {
	var msg domain.ContactMessage
	if err := httphelper.ParseJSON(w, r, &msg); err != nil {
		httphelper.RenderError(w, http.StatusBadRequest, "invalid input: payload too large or invalid json")
		return
	}

	msg.Name = service.SanitizePlainText(msg.Name)
	msg.Subject = service.SanitizePlainText(msg.Subject)
	msg.Message = service.SanitizePlainText(msg.Message)
	msg.Email = strings.TrimSpace(msg.Email)

	if msg.Name == "" || msg.Email == "" || msg.Message == "" {
		httphelper.RenderError(w, http.StatusBadRequest, "nama, email, dan pesan wajib diisi")
		return
	}

	if !service.IsValidEmail(msg.Email) {
		httphelper.RenderError(w, http.StatusBadRequest, "format email tidak valid")
		return
	}

	if len(msg.Name) > 100 || len(msg.Subject) > 200 || len(msg.Message) > 5000 {
		httphelper.RenderError(w, http.StatusBadRequest, "karakter input melebihi batas maksimal")
		return
	}

	if err := h.repo.SaveContactMessage(r.Context(), &msg); err != nil {
		httphelper.RenderError(w, http.StatusInternalServerError, "gagal menyimpan pesan")
		return
	}

	httphelper.RenderJSON(w, http.StatusCreated, map[string]interface{}{
		"success": true,
		"message": "Pesan Anda berhasil diterima",
	})
}

func (h *Handler) GetTechStack(w http.ResponseWriter, r *http.Request) {
	projects, err := h.repo.GetProjects(r.Context(), true)
	if err != nil {
		httphelper.RenderJSON(w, http.StatusOK, []string{})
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
	httphelper.RenderJSON(w, http.StatusOK, list)
}

func (h *Handler) GetSkills(w http.ResponseWriter, r *http.Request) {
	categories, err := h.repo.GetSkillCategoriesWithSkills(r.Context())
	if err != nil || len(categories) == 0 {
		httphelper.RenderJSON(w, http.StatusOK, []domain.SkillCategory{})
		return
	}
	httphelper.RenderJSON(w, http.StatusOK, categories)
}


