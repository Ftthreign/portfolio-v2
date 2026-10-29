package api

import (
	"net/http"
	"strings"

	"portfolio/backend/internal/domain"
	"portfolio/backend/internal/pkg/httphelper"
	"portfolio/backend/internal/service"
)

func (h *Handler) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	var p domain.Profile
	if err := httphelper.ParseJSON(w, r, &p); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran")
		return
	}

	p.Name = service.SanitizePlainText(strings.TrimSpace(p.Name))
	p.Tagline = service.SanitizePlainText(strings.TrimSpace(p.Tagline))
	p.Bio = service.SanitizeHTML(strings.TrimSpace(p.Bio))
	p.AvatarURL = service.SanitizePlainText(strings.TrimSpace(p.AvatarURL))
	p.ResumeURL = service.SanitizePlainText(strings.TrimSpace(p.ResumeURL))
	p.Email = strings.TrimSpace(p.Email)
	p.Location = service.SanitizePlainText(strings.TrimSpace(p.Location))

	if p.Name == "" {
		httphelper.BadRequest(w, "Nama profil wajib diisi")
		return
	}

	if err := h.repo.UpsertProfile(r.Context(), &p); err != nil {
		httphelper.InternalError(w, err, "Gagal memperbarui profil")
		return
	}

	httphelper.OK(w, p)
}
