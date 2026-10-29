package api

import (
	"net/http"

	"portfolio/backend/internal/domain"
	"portfolio/backend/internal/pkg/httphelper"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
)

// GetSocialLinks handles GET /api/v1/socials
func (h *Handler) GetSocialLinks(w http.ResponseWriter, r *http.Request) {
	links, err := h.repo.GetSocialLinks(r.Context())
	if err != nil || len(links) == 0 {
		httphelper.OK(w, []domain.SocialLink{})
		return
	}
	httphelper.OK(w, links)
}

// GetSocialLinkByID handles GET /api/v1/socials/{id}
func (h *Handler) GetSocialLinkByID(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID sosial media tidak valid")
		return
	}

	link, err := h.repo.GetSocialLinkByID(r.Context(), id)
	if err != nil || link == nil {
		httphelper.NotFound(w, "Data sosial media tidak ditemukan")
		return
	}

	httphelper.OK(w, link)
}

// CreateSocialLink handles POST /api/v1/socials
func (h *Handler) CreateSocialLink(w http.ResponseWriter, r *http.Request) {
	var link domain.SocialLink
	if err := httphelper.ParseJSON(w, r, &link); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	if link.Platform == "" || link.URL == "" {
		httphelper.BadRequest(w, "Platform dan URL wajib diisi")
		return
	}

	if err := h.repo.CreateSocialLink(r.Context(), &link); err != nil {
		httphelper.InternalError(w, err, "Gagal membuat link sosial media")
		return
	}

	httphelper.Created(w, link)
}

// UpdateSocialLink handles PUT /api/v1/socials/{id}
func (h *Handler) UpdateSocialLink(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID sosial media tidak valid")
		return
	}

	var link domain.SocialLink
	if err := httphelper.ParseJSON(w, r, &link); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	if link.Platform == "" || link.URL == "" {
		httphelper.BadRequest(w, "Platform dan URL wajib diisi")
		return
	}

	link.ID = id
	if err := h.repo.UpdateSocialLink(r.Context(), &link); err != nil {
		httphelper.InternalError(w, err, "Gagal memperbarui link sosial media")
		return
	}

	httphelper.OK(w, link)
}

// DeleteSocialLink handles DELETE /api/v1/socials/{id}
func (h *Handler) DeleteSocialLink(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID sosial media tidak valid")
		return
	}

	if err := h.repo.DeleteSocialLink(r.Context(), id); err != nil {
		httphelper.InternalError(w, err, "Gagal menghapus link sosial media")
		return
	}

	httphelper.OK(w, map[string]interface{}{
		"success": true,
		"message": "Link sosial media berhasil dihapus",
	})
}
