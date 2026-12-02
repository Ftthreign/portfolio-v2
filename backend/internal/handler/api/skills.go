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

func (h *Handler) GetSkillByID(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID skill tidak valid")
		return
	}

	skill, err := h.repo.GetSkillByID(r.Context(), id)
	if err != nil || skill == nil {
		httphelper.NotFound(w, "Skill tidak ditemukan")
		return
	}

	httphelper.OK(w, skill)
}

func (h *Handler) CreateSkill(w http.ResponseWriter, r *http.Request) {
	var s domain.Skill
	if err := httphelper.ParseJSON(w, r, &s); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	s.Name = service.SanitizePlainText(strings.TrimSpace(s.Name))
	s.Tag = service.SanitizePlainText(strings.TrimSpace(s.Tag))
	s.IconURL = service.SanitizePlainText(strings.TrimSpace(s.IconURL))
	s.Description = service.SanitizePlainText(strings.TrimSpace(s.Description))

	if s.Name == "" {
		httphelper.BadRequest(w, "Nama skill wajib diisi")
		return
	}

	if s.Proficiency < 0 {
		s.Proficiency = 0
	} else if s.Proficiency > 100 {
		s.Proficiency = 100
	}

	if err := h.repo.CreateSkill(r.Context(), &s); err != nil {
		httphelper.InternalError(w, err, "Gagal menambahkan skill")
		return
	}

	httphelper.Created(w, s)
}

func (h *Handler) UpdateSkill(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID skill tidak valid")
		return
	}

	var s domain.Skill
	if err := httphelper.ParseJSON(w, r, &s); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	s.Name = service.SanitizePlainText(strings.TrimSpace(s.Name))
	s.Tag = service.SanitizePlainText(strings.TrimSpace(s.Tag))
	s.IconURL = service.SanitizePlainText(strings.TrimSpace(s.IconURL))
	s.Description = service.SanitizePlainText(strings.TrimSpace(s.Description))
	s.ID = id

	if s.Name == "" {
		httphelper.BadRequest(w, "Nama skill wajib diisi")
		return
	}

	if s.Proficiency < 0 {
		s.Proficiency = 0
	} else if s.Proficiency > 100 {
		s.Proficiency = 100
	}

	if err := h.repo.UpdateSkill(r.Context(), &s); err != nil {
		httphelper.InternalError(w, err, "Gagal memperbarui skill")
		return
	}

	httphelper.OK(w, s)
}

func (h *Handler) DeleteSkill(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID skill tidak valid")
		return
	}

	if err := h.repo.DeleteSkill(r.Context(), id); err != nil {
		httphelper.InternalError(w, err, "Gagal menghapus skill")
		return
	}

	httphelper.OK(w, map[string]interface{}{"success": true, "message": "Skill berhasil dihapus"})
}

func (h *Handler) GetSkillCategories(w http.ResponseWriter, r *http.Request) {
	cats, err := h.repo.GetSkillCategoriesWithSkills(r.Context())
	if err != nil {
		httphelper.InternalError(w, err, "Gagal mengambil kategori skill")
		return
	}
	if cats == nil {
		cats = []domain.SkillCategory{}
	}
	httphelper.OK(w, cats)
}

func (h *Handler) CreateSkillCategory(w http.ResponseWriter, r *http.Request) {
	var c domain.SkillCategory
	if err := httphelper.ParseJSON(w, r, &c); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	c.Name = service.SanitizePlainText(strings.TrimSpace(c.Name))
	if c.Name == "" {
		httphelper.BadRequest(w, "Nama kategori wajib diisi")
		return
	}

	if err := h.repo.CreateSkillCategory(r.Context(), &c); err != nil {
		httphelper.InternalError(w, err, "Gagal membuat kategori skill")
		return
	}

	httphelper.Created(w, c)
}

func (h *Handler) UpdateSkillCategory(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID kategori tidak valid")
		return
	}

	var c domain.SkillCategory
	if err := httphelper.ParseJSON(w, r, &c); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	c.Name = service.SanitizePlainText(strings.TrimSpace(c.Name))
	if c.Name == "" {
		httphelper.BadRequest(w, "Nama kategori wajib diisi")
		return
	}
	c.ID = id

	if err := h.repo.UpdateSkillCategory(r.Context(), &c); err != nil {
		httphelper.InternalError(w, err, "Gagal memperbarui kategori skill")
		return
	}

	httphelper.OK(w, c)
}

func (h *Handler) DeleteSkillCategory(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID kategori tidak valid")
		return
	}

	if err := h.repo.DeleteSkillCategory(r.Context(), id); err != nil {
		httphelper.InternalError(w, err, "Gagal menghapus kategori skill")
		return
	}

	httphelper.OK(w, map[string]interface{}{"success": true, "message": "Kategori skill berhasil dihapus"})
}
