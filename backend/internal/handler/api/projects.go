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

func (h *Handler) CreateProject(w http.ResponseWriter, r *http.Request) {
	var p domain.Project
	if err := httphelper.ParseJSON(w, r, &p); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	p.Title = service.SanitizePlainText(strings.TrimSpace(p.Title))
	if p.Title == "" {
		httphelper.BadRequest(w, "Judul proyek wajib diisi")
		return
	}

	if strings.TrimSpace(p.Slug) == "" {
		p.Slug = httphelper.Slugify(p.Title)
	} else {
		p.Slug = httphelper.Slugify(p.Slug)
	}

	p.ShortDescription = service.SanitizePlainText(p.ShortDescription)
	p.FullDescription = service.SanitizeHTML(p.FullDescription)
	p.CoverImageURL = service.SanitizePlainText(p.CoverImageURL)
	p.RepoURL = service.SanitizePlainText(p.RepoURL)
	p.LiveURL = service.SanitizePlainText(p.LiveURL)

	var sanitizedTech []string
	for _, t := range p.TechStack {
		if s := service.SanitizePlainText(strings.TrimSpace(t)); s != "" {
			sanitizedTech = append(sanitizedTech, s)
		}
	}
	p.TechStack = sanitizedTech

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

	p.Title = service.SanitizePlainText(strings.TrimSpace(p.Title))
	if p.Title == "" {
		httphelper.BadRequest(w, "Judul proyek wajib diisi")
		return
	}

	if strings.TrimSpace(p.Slug) == "" {
		p.Slug = httphelper.Slugify(p.Title)
	} else {
		p.Slug = httphelper.Slugify(p.Slug)
	}

	p.ShortDescription = service.SanitizePlainText(p.ShortDescription)
	p.FullDescription = service.SanitizeHTML(p.FullDescription)
	p.CoverImageURL = service.SanitizePlainText(p.CoverImageURL)
	p.RepoURL = service.SanitizePlainText(p.RepoURL)
	p.LiveURL = service.SanitizePlainText(p.LiveURL)
	p.ID = id

	var sanitizedTech []string
	for _, t := range p.TechStack {
		if s := service.SanitizePlainText(strings.TrimSpace(t)); s != "" {
			sanitizedTech = append(sanitizedTech, s)
		}
	}
	p.TechStack = sanitizedTech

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
