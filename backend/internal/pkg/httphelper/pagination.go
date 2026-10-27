package httphelper

import (
	"math"
	"net/http"
	"strconv"
)

type PaginationMeta struct {
	Page       int  `json:"page"`
	Limit      int  `json:"limit"`
	Total      int  `json:"total"`
	TotalPages int  `json:"total_pages"`
	HasMore    bool `json:"has_more"`
}

type PaginatedResponse struct {
	Data       interface{}    `json:"data"`
	Pagination PaginationMeta `json:"pagination"`
}

func ParsePagination(r *http.Request, defaultLimit ...int) (limit, offset, page int) {
	hasPage := r.URL.Query().Has("page")
	hasLimit := r.URL.Query().Has("limit")
	hasFormat := r.URL.Query().Get("format") == "paginated"

	// If client requests all items explicitly
	if r.URL.Query().Get("limit") == "0" || r.URL.Query().Get("all") == "true" {
		return 0, 0, 1
	}

	// If no pagination query parameters provided, return 0 (unpaginated)
	if !hasPage && !hasLimit && !hasFormat {
		return 0, 0, 1
	}

	defLimit := 10
	if len(defaultLimit) > 0 && defaultLimit[0] > 0 {
		defLimit = defaultLimit[0]
	}

	page = 1
	if pStr := r.URL.Query().Get("page"); pStr != "" {
		if p, err := strconv.Atoi(pStr); err == nil && p > 0 {
			page = p
		}
	}

	limit = defLimit
	if lStr := r.URL.Query().Get("limit"); lStr != "" {
		if l, err := strconv.Atoi(lStr); err == nil && l > 0 {
			if l > 100 {
				l = 100
			}
			limit = l
		}
	}

	offset = (page - 1) * limit
	return limit, offset, page
}

func RenderPaginated(w http.ResponseWriter, r *http.Request, data interface{}, total, page, limit int) {
	totalPages := 1
	if limit > 0 && total > 0 {
		totalPages = int(math.Ceil(float64(total) / float64(limit)))
	}
	hasMore := limit > 0 && page < totalPages

	w.Header().Set("X-Total-Count", strconv.Itoa(total))
	w.Header().Set("X-Page", strconv.Itoa(page))
	if limit > 0 {
		w.Header().Set("X-Per-Page", strconv.Itoa(limit))
	} else {
		w.Header().Set("X-Per-Page", strconv.Itoa(total))
	}
	w.Header().Set("X-Total-Pages", strconv.Itoa(totalPages))
	w.Header().Set("X-Has-More", strconv.FormatBool(hasMore))

	// Return flat array if client did not supply pagination params and didn't request paginated format
	hasQuery := r.URL.Query().Has("page") || r.URL.Query().Has("limit")
	if !hasQuery && r.URL.Query().Get("format") != "paginated" {
		OK(w, data)
		return
	}

	resp := PaginatedResponse{
		Data: data,
		Pagination: PaginationMeta{
			Page:       page,
			Limit:      limit,
			Total:      total,
			TotalPages: totalPages,
			HasMore:    hasMore,
		},
	}
	OK(w, resp)
}
