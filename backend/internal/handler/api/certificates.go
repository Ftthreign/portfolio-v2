package api

import (
	"net/http"
	"time"

	"portfolio/backend/internal/domain"
	"portfolio/backend/internal/pkg/httphelper"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
)

func (h *Handler) GetCertificates(w http.ResponseWriter, r *http.Request) {
	limit, offset, page := httphelper.ParsePagination(r, 10)
	certs, total, err := h.repo.GetCertificates(r.Context(), limit, offset)
	if err != nil {
		httphelper.InternalError(w, err, "Gagal mengambil data sertifikat")
		return
	}
	httphelper.RenderPaginated(w, r, certs, total, page, limit)
}

func (h *Handler) GetCertificateByID(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID sertifikat tidak valid")
		return
	}

	cert, err := h.repo.GetCertificateByID(r.Context(), id)
	if err != nil || cert == nil {
		httphelper.NotFound(w, "Data sertifikat tidak ditemukan")
		return
	}

	httphelper.OK(w, cert)
}

func (h *Handler) CreateCertificate(w http.ResponseWriter, r *http.Request) {
	var cert domain.Certificate
	if err := httphelper.ParseJSON(w, r, &cert); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	if cert.Title == "" || cert.Issuer == "" {
		httphelper.BadRequest(w, "Judul dan Penerbit sertifikat wajib diisi")
		return
	}

	if cert.IssueDate.IsZero() {
		cert.IssueDate = time.Now()
	}

	if err := h.repo.CreateCertificate(r.Context(), &cert); err != nil {
		httphelper.InternalError(w, err, "Gagal membuat sertifikat baru")
		return
	}

	httphelper.Created(w, cert)
}

func (h *Handler) UpdateCertificate(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID sertifikat tidak valid")
		return
	}

	var cert domain.Certificate
	if err := httphelper.ParseJSON(w, r, &cert); err != nil {
		httphelper.BadRequest(w, "Format payload tidak valid atau melebihi batas ukuran (maksimal 1MB)")
		return
	}

	if cert.Title == "" || cert.Issuer == "" {
		httphelper.BadRequest(w, "Judul dan Penerbit sertifikat wajib diisi")
		return
	}

	cert.ID = id
	if err := h.repo.UpdateCertificate(r.Context(), &cert); err != nil {
		httphelper.InternalError(w, err, "Gagal memperbarui data sertifikat")
		return
	}

	httphelper.OK(w, cert)
}

func (h *Handler) DeleteCertificate(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID sertifikat tidak valid")
		return
	}

	if err := h.repo.DeleteCertificate(r.Context(), id); err != nil {
		httphelper.InternalError(w, err, "Gagal menghapus data sertifikat")
		return
	}

	httphelper.OK(w, map[string]interface{}{
		"success": true,
		"message": "Sertifikat berhasil dihapus",
	})
}
