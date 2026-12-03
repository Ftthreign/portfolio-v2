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

func (h *Handler) GetAdminProjectByID(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID proyek tidak valid")
		return
	}

	project, err := h.repo.GetProjectByID(r.Context(), id)
	if err != nil || project == nil {
		httphelper.NotFound(w, "Proyek tidak ditemukan")
		return
	}

	httphelper.OK(w, project)
}

func sanitizeProjectPayload(p *domain.Project) bool {
	p.Title = service.SanitizePlainText(strings.TrimSpace(p.Title))
	if p.Title == "" {
		return false
	}

	if strings.TrimSpace(p.Slug) == "" {
		p.Slug = httphelper.Slugify(p.Title)
	} else {
		p.Slug = httphelper.Slugify(p.Slug)
	}

	p.ShortDescription = service.SanitizePlainText(p.ShortDescription)
	p.FullDescription = service.SanitizeMarkdown(p.FullDescription)
	p.CoverImageURL = service.SanitizePlainText(p.CoverImageURL)
	p.Category = service.SanitizePlainText(strings.TrimSpace(p.Category))
	p.Client = service.SanitizePlainText(strings.TrimSpace(p.Client))
	p.Role = service.SanitizePlainText(strings.TrimSpace(p.Role))
	p.Year = service.SanitizePlainText(strings.TrimSpace(p.Year))
	p.RepoURL = service.SanitizePlainText(p.RepoURL)
	p.LiveURL = service.SanitizePlainText(p.LiveURL)

	sanitizedTech := []string{}
	for _, t := range p.TechStack {
		if s := service.SanitizePlainText(strings.TrimSpace(t)); s != "" {
			sanitizedTech = append(sanitizedTech, s)
		}
	}
	p.TechStack = sanitizedTech

	if p.Images != nil {
		sanitizedImages := make([]domain.ProjectImage, 0, len(p.Images))
		for i, img := range p.Images {
			imgURL := service.SanitizePlainText(strings.TrimSpace(img.ImageURL))
			if imgURL == "" {
				continue
			}
			sanitizedImages = append(sanitizedImages, domain.ProjectImage{
				ImageURL:   imgURL,
				Caption:    service.SanitizePlainText(strings.TrimSpace(img.Caption)),
				OrderIndex: i,
			})
		}
		p.Images = sanitizedImages
	}

	return true
}

func (h *Handler) CreateProject(w http.ResponseWriter, r *http.Request) {
	var p domain.Project
	if err := httphelper.ParseJSON(w, r, &p); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	if !sanitizeProjectPayload(&p) {
		httphelper.BadRequest(w, "Judul proyek wajib diisi")
		return
	}

	if err := h.repo.CreateProject(r.Context(), &p); err != nil {
		errStr := strings.ToLower(err.Error())
		if strings.Contains(errStr, "duplicate key") || strings.Contains(errStr, "unique constraint") {
			httphelper.Conflict(w, "Proyek dengan judul atau slug ini sudah digunakan")
			return
		}
		httphelper.InternalError(w, err, "Gagal menambahkan proyek")
		return
	}

	httphelper.Created(w, p)
}

func (h *Handler) UpdateProject(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID proyek tidak valid")
		return
	}

	var p domain.Project
	if err := httphelper.ParseJSON(w, r, &p); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	if !sanitizeProjectPayload(&p) {
		httphelper.BadRequest(w, "Judul proyek wajib diisi")
		return
	}
	p.ID = id

	if err := h.repo.UpdateProject(r.Context(), &p); err != nil {
		errStr := strings.ToLower(err.Error())
		if strings.Contains(errStr, "duplicate key") || strings.Contains(errStr, "unique constraint") {
			httphelper.Conflict(w, "Proyek dengan judul atau slug ini sudah digunakan")
			return
		}
		httphelper.InternalError(w, err, "Gagal memperbarui proyek")
		return
	}

	httphelper.OK(w, p)
}

func (h *Handler) DeleteProject(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID proyek tidak valid")
		return
	}

	if err := h.repo.DeleteProject(r.Context(), id); err != nil {
		httphelper.InternalError(w, err, "Gagal menghapus proyek")
		return
	}

	httphelper.OK(w, map[string]interface{}{"success": true, "message": "Proyek berhasil dihapus"})
}
