package api

import (
	"net/http"
	"strings"
	"time"

	"portfolio/backend/internal/domain"
	"portfolio/backend/internal/pkg/httphelper"
	"portfolio/backend/internal/service"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
)

func (h *Handler) GetExperienceByID(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID pengalaman kerja tidak valid")
		return
	}

	exp, err := h.repo.GetExperienceByID(r.Context(), id)
	if err != nil || exp == nil {
		httphelper.NotFound(w, "Pengalaman kerja tidak ditemukan")
		return
	}

	httphelper.OK(w, exp)
}

func (h *Handler) CreateExperience(w http.ResponseWriter, r *http.Request) {
	var exp domain.Experience
	if err := httphelper.ParseJSON(w, r, &exp); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	exp.Company = service.SanitizePlainText(strings.TrimSpace(exp.Company))
	exp.Role = service.SanitizePlainText(strings.TrimSpace(exp.Role))
	exp.Description = service.SanitizeHTML(exp.Description)
	exp.LogoURL = service.SanitizePlainText(exp.LogoURL)
	exp.CompanyURL = service.SanitizePlainText(exp.CompanyURL)

	if exp.Company == "" || exp.Role == "" {
		httphelper.BadRequest(w, "Nama perusahaan dan posisi/role wajib diisi")
		return
	}

	if exp.StartDate.IsZero() {
		exp.StartDate = time.Now()
	}

	var sanitizedTech []string
	for _, t := range exp.TechStack {
		if s := service.SanitizePlainText(strings.TrimSpace(t)); s != "" {
			sanitizedTech = append(sanitizedTech, s)
		}
	}
	exp.TechStack = sanitizedTech

	if err := h.repo.CreateExperience(r.Context(), &exp); err != nil {
		httphelper.InternalError(w, err, "Gagal menambahkan pengalaman kerja")
		return
	}

	httphelper.Created(w, exp)
}

func (h *Handler) UpdateExperience(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID pengalaman kerja tidak valid")
		return
	}

	var exp domain.Experience
	if err := httphelper.ParseJSON(w, r, &exp); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	exp.Company = service.SanitizePlainText(strings.TrimSpace(exp.Company))
	exp.Role = service.SanitizePlainText(strings.TrimSpace(exp.Role))
	exp.Description = service.SanitizeHTML(exp.Description)
	exp.LogoURL = service.SanitizePlainText(exp.LogoURL)
	exp.CompanyURL = service.SanitizePlainText(exp.CompanyURL)
	exp.ID = id

	if exp.Company == "" || exp.Role == "" {
		httphelper.BadRequest(w, "Nama perusahaan dan posisi/role wajib diisi")
		return
	}

	var sanitizedTech []string
	for _, t := range exp.TechStack {
		if s := service.SanitizePlainText(strings.TrimSpace(t)); s != "" {
			sanitizedTech = append(sanitizedTech, s)
		}
	}
	exp.TechStack = sanitizedTech

	if err := h.repo.UpdateExperience(r.Context(), &exp); err != nil {
		httphelper.InternalError(w, err, "Gagal memperbarui pengalaman kerja")
		return
	}

	httphelper.OK(w, exp)
}

func (h *Handler) DeleteExperience(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID pengalaman kerja tidak valid")
		return
	}

	if err := h.repo.DeleteExperience(r.Context(), id); err != nil {
		httphelper.InternalError(w, err, "Gagal menghapus pengalaman kerja")
		return
	}

	httphelper.OK(w, map[string]interface{}{"success": true, "message": "Pengalaman kerja berhasil dihapus"})
}
