package httphelper

import (
	"log/slog"
	"net/http"
)

type APIError struct {
	Error   string `json:"error"`
	Code    int    `json:"code"`
	Status  string `json:"status"`
	Details string `json:"details,omitempty"`
}

// OK writes an HTTP 200 OK JSON response.
func OK(w http.ResponseWriter, data interface{}) {
	RenderJSON(w, http.StatusOK, data)
}

// Created writes an HTTP 201 Created JSON response.
func Created(w http.ResponseWriter, data interface{}) {
	RenderJSON(w, http.StatusCreated, data)
}

// NoContent writes an HTTP 204 No Content response.
func NoContent(w http.ResponseWriter) {
	w.WriteHeader(http.StatusNoContent)
}

// SendError writes a structured JSON error response mapped with HTTP status code and status text.
func SendError(w http.ResponseWriter, statusCode int, message string, details ...string) {
	if message == "" {
		message = http.StatusText(statusCode)
	}
	resp := APIError{
		Error:  message,
		Code:   statusCode,
		Status: http.StatusText(statusCode),
	}
	if len(details) > 0 && details[0] != "" {
		resp.Details = details[0]
	}
	RenderJSON(w, statusCode, resp)
}

// BadRequest writes an HTTP 400 Bad Request error.
func BadRequest(w http.ResponseWriter, message string, details ...string) {
	if message == "" {
		message = "permintaan tidak valid"
	}
	SendError(w, http.StatusBadRequest, message, details...)
}

// Unauthorized writes an HTTP 401 Unauthorized error.
func Unauthorized(w http.ResponseWriter, message string, details ...string) {
	if message == "" {
		message = "autentikasi diperlukan"
	}
	SendError(w, http.StatusUnauthorized, message, details...)
}

// Forbidden writes an HTTP 403 Forbidden error.
func Forbidden(w http.ResponseWriter, message string, details ...string) {
	if message == "" {
		message = "akses ditolak"
	}
	SendError(w, http.StatusForbidden, message, details...)
}

// NotFound writes an HTTP 404 Not Found error.
func NotFound(w http.ResponseWriter, message string, details ...string) {
	if message == "" {
		message = "resource tidak ditemukan"
	}
	SendError(w, http.StatusNotFound, message, details...)
}

// MethodNotAllowed writes an HTTP 405 Method Not Allowed error.
func MethodNotAllowed(w http.ResponseWriter, message string) {
	if message == "" {
		message = "metode HTTP tidak diizinkan"
	}
	SendError(w, http.StatusMethodNotAllowed, message)
}

// Conflict writes an HTTP 409 Conflict error.
func Conflict(w http.ResponseWriter, message string) {
	if message == "" {
		message = "terjadi konflik pada data"
	}
	SendError(w, http.StatusConflict, message)
}

// Unprocessable writes an HTTP 422 Unprocessable Entity error.
func Unprocessable(w http.ResponseWriter, message string, details ...string) {
	if message == "" {
		message = "entitas tidak dapat diproses"
	}
	SendError(w, http.StatusUnprocessableEntity, message, details...)
}

// TooManyRequests writes an HTTP 429 Too Many Requests error.
func TooManyRequests(w http.ResponseWriter, message string) {
	if message == "" {
		message = "terlalu banyak permintaan, coba lagi nanti"
	}
	SendError(w, http.StatusTooManyRequests, message)
}

// InternalError logs the internal server error and writes an HTTP 500 Internal Server Error response.
func InternalError(w http.ResponseWriter, err error, userMessage ...string) {
	if err != nil {
		slog.Error("Internal server error encountered", "error", err)
	}
	msg := "terjadi kesalahan internal pada server"
	if len(userMessage) > 0 && userMessage[0] != "" {
		msg = userMessage[0]
	}
	SendError(w, http.StatusInternalServerError, msg)
}
