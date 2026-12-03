package api

import (
	"net/http"
	"strings"

	"portfolio/backend/internal/domain"
	"portfolio/backend/internal/pkg/httphelper"
	"portfolio/backend/internal/service"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
)

func (h *Handler) GetAdminBlogPostByID(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID artikel tidak valid")
		return
	}

	post, err := h.repo.GetBlogPostByID(r.Context(), id)
	if err != nil || post == nil {
		httphelper.NotFound(w, "Artikel blog tidak ditemukan")
		return
	}

	httphelper.OK(w, post)
}

func (h *Handler) CreateBlogPost(w http.ResponseWriter, r *http.Request) {
	var b domain.BlogPost
	if err := httphelper.ParseJSONWithLimit(w, r, &b, 5<<20); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 5MB)")
		return
	}

	b.Title = service.SanitizePlainText(strings.TrimSpace(b.Title))
	if b.Title == "" {
		httphelper.BadRequest(w, "Judul artikel wajib diisi")
		return
	}

	if strings.TrimSpace(b.Slug) == "" {
		b.Slug = httphelper.Slugify(b.Title)
	} else {
		b.Slug = httphelper.Slugify(b.Slug)
	}

	b.Excerpt = service.SanitizePlainText(b.Excerpt)
	b.Content = service.SanitizeMarkdown(b.Content)
	b.CoverImageURL = service.SanitizePlainText(b.CoverImageURL)
	b.SEOTitle = service.SanitizePlainText(b.SEOTitle)
	b.SEODescription = service.SanitizePlainText(b.SEODescription)

	if b.ReadingTimeMinutes <= 0 {
		b.ReadingTimeMinutes = httphelper.CalculateReadingTime(b.Content)
	}

	sanitizedTags := []string{}
	for _, t := range b.Tags {
		if s := service.SanitizePlainText(strings.TrimSpace(t)); s != "" {
			sanitizedTags = append(sanitizedTags, s)
		}
	}
	b.Tags = sanitizedTags

	if err := h.repo.CreateBlogPost(r.Context(), &b); err != nil {
		errStr := strings.ToLower(err.Error())
		if strings.Contains(errStr, "duplicate key") || strings.Contains(errStr, "unique constraint") {
			httphelper.Conflict(w, "Artikel dengan judul atau slug ini sudah digunakan")
			return
		}
		httphelper.InternalError(w, err, "Gagal menambahkan artikel blog")
		return
	}

	httphelper.Created(w, b)
}

func (h *Handler) UpdateBlogPost(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID artikel tidak valid")
		return
	}

	var b domain.BlogPost
	if err := httphelper.ParseJSONWithLimit(w, r, &b, 5<<20); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 5MB)")
		return
	}

	b.Title = service.SanitizePlainText(strings.TrimSpace(b.Title))
	if b.Title == "" {
		httphelper.BadRequest(w, "Judul artikel wajib diisi")
		return
	}

	if strings.TrimSpace(b.Slug) == "" {
		b.Slug = httphelper.Slugify(b.Title)
	} else {
		b.Slug = httphelper.Slugify(b.Slug)
	}

	b.Excerpt = service.SanitizePlainText(b.Excerpt)
	b.Content = service.SanitizeMarkdown(b.Content)
	b.CoverImageURL = service.SanitizePlainText(b.CoverImageURL)
	b.SEOTitle = service.SanitizePlainText(b.SEOTitle)
	b.SEODescription = service.SanitizePlainText(b.SEODescription)
	b.ID = id

	if b.ReadingTimeMinutes <= 0 {
		b.ReadingTimeMinutes = httphelper.CalculateReadingTime(b.Content)
	}

	sanitizedTags := []string{}
	for _, t := range b.Tags {
		if s := service.SanitizePlainText(strings.TrimSpace(t)); s != "" {
			sanitizedTags = append(sanitizedTags, s)
		}
	}
	b.Tags = sanitizedTags

	if err := h.repo.UpdateBlogPost(r.Context(), &b); err != nil {
		errStr := strings.ToLower(err.Error())
		if strings.Contains(errStr, "duplicate key") || strings.Contains(errStr, "unique constraint") {
			httphelper.Conflict(w, "Artikel dengan judul atau slug ini sudah digunakan")
			return
		}
		httphelper.InternalError(w, err, "Gagal memperbarui artikel blog")
		return
	}

	httphelper.OK(w, b)
}

func (h *Handler) DeleteBlogPost(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID artikel tidak valid")
		return
	}

	if err := h.repo.DeleteBlogPost(r.Context(), id); err != nil {
		httphelper.InternalError(w, err, "Gagal menghapus artikel blog")
		return
	}

	httphelper.OK(w, map[string]interface{}{"success": true, "message": "Artikel blog berhasil dihapus"})
}
