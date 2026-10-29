package api

import (
	"net/http"

	"portfolio/backend/internal/pkg/httphelper"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
)

func (h *Handler) MarkMessageAsRead(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID pesan tidak valid")
		return
	}

	if err := h.repo.MarkContactMessageAsRead(r.Context(), id); err != nil {
		httphelper.InternalError(w, err, "Gagal menandai pesan sebagai terbaca")
		return
	}

	httphelper.OK(w, map[string]interface{}{"success": true, "message": "Pesan telah ditandai sebagai terbaca"})
}

func (h *Handler) DeleteContactMessage(w http.ResponseWriter, r *http.Request) {
	idStr := chi.URLParam(r, "id")
	id, err := uuid.Parse(idStr)
	if err != nil {
		httphelper.BadRequest(w, "ID pesan tidak valid")
		return
	}

	if err := h.repo.DeleteContactMessage(r.Context(), id); err != nil {
		httphelper.InternalError(w, err, "Gagal menghapus pesan")
		return
	}

	httphelper.OK(w, map[string]interface{}{"success": true, "message": "Pesan berhasil dihapus"})
}
