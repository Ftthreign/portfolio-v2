package api

import (
	"bytes"
	"io"
	"net/http"
	"net/url"
	"path/filepath"
	"regexp"
	"strings"

	"portfolio/backend/internal/domain"
	"portfolio/backend/internal/pkg/httphelper"
	"portfolio/backend/internal/service"

	"github.com/go-chi/chi/v5"
)

type Handler struct {
	repo           domain.Repository
	r2             *service.R2StorageService
	visitorWebhook *service.VisitorWebhookService
}

func NewHandler(repo domain.Repository, r2 ...*service.R2StorageService) *Handler {
	var storage *service.R2StorageService
	if len(r2) > 0 {
		storage = r2[0]
	}
	return &Handler{repo: repo, r2: storage}
}

func (h *Handler) SetVisitorWebhook(svc *service.VisitorWebhookService) {
	h.visitorWebhook = svc
}

var allowedImageMIMEs = map[string]string{
	"image/jpeg":    ".jpg",
	"image/png":     ".png",
	"image/webp":    ".webp",
	"image/gif":     ".gif",
	"image/svg+xml": ".svg",
}

var (
	svgScriptRe        = regexp.MustCompile(`(?is)<script\b[^>]*>.*?</script>|<script\b[^>]*/>`)
	svgForeignObjectRe = regexp.MustCompile(`(?is)<foreignObject\b[^>]*>.*?</foreignObject>|<foreignObject\b[^>]*/>`)
	svgEventAttrRe     = regexp.MustCompile(`(?i)\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)`)
	svgJSProtoRe       = regexp.MustCompile(`(?i)(?:href|xlink:href)\s*=\s*(?:"\s*(?:javascript:|data:text/html)[^"]*"|'\s*(?:javascript:|data:text/html)[^']*')`)
)

func isSVGPayload(filename string, data []byte) bool {
	if strings.EqualFold(filepath.Ext(filename), ".svg") {
		trimmed := strings.ToLower(string(bytes.TrimSpace(data)))
		return strings.Contains(trimmed, "<svg")
	}
	return false
}

func sanitizeSVG(data []byte) ([]byte, bool) {
	lower := strings.ToLower(string(data))
	if !strings.Contains(lower, "<svg") {
		return nil, false
	}
	cleaned := svgScriptRe.ReplaceAll(data, nil)
	cleaned = svgForeignObjectRe.ReplaceAll(cleaned, nil)
	cleaned = svgEventAttrRe.ReplaceAll(cleaned, nil)
	cleaned = svgJSProtoRe.ReplaceAll(cleaned, nil)
	return cleaned, true
}

func (h *Handler) UploadImage(w http.ResponseWriter, r *http.Request) {
	if h.r2 == nil {
		httphelper.InternalError(w, nil, "Storage service is not initialized")
		return
	}

	const maxImageBytes = 5 << 20 // 5MB
	const maxPDFBytes = 10 << 20  // 10MB
	r.Body = http.MaxBytesReader(w, r.Body, maxPDFBytes)
	if err := r.ParseMultipartForm(maxPDFBytes); err != nil {
		httphelper.BadRequest(w, "File too large or invalid multipart payload (max 10MB)")
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		httphelper.BadRequest(w, "Missing file field ('file')")
		return
	}
	defer file.Close()

	fileBytes, err := io.ReadAll(io.LimitReader(file, maxPDFBytes+1))
	if err != nil {
		httphelper.BadRequest(w, "Unable to read uploaded file")
		return
	}
	if int64(len(fileBytes)) > maxPDFBytes {
		httphelper.BadRequest(w, "File too large (max 10MB)")
		return
	}

	mimeType := http.DetectContentType(fileBytes)
	if isSVGPayload(header.Filename, fileBytes) {
		sanitized, ok := sanitizeSVG(fileBytes)
		if !ok {
			httphelper.BadRequest(w, "Invalid SVG image payload")
			return
		}
		fileBytes = sanitized
		mimeType = "image/svg+xml"
	} else if strings.EqualFold(filepath.Ext(header.Filename), ".pdf") && bytes.HasPrefix(bytes.TrimSpace(fileBytes), []byte("%PDF-")) {
		mimeType = "application/pdf"
	}

	if mimeType == "application/pdf" {
		// PDF allowed up to maxPDFBytes (10MB)
	} else if _, allowed := allowedImageMIMEs[mimeType]; allowed {
		if int64(len(fileBytes)) > maxImageBytes {
			httphelper.BadRequest(w, "Image file too large (max 5MB)")
			return
		}
	} else {
		httphelper.BadRequest(w, "Unsupported file format. Allowed: JPEG, PNG, WebP, GIF, SVG, PDF")
		return
	}

	folder := r.FormValue("folder")
	key, fileURL, err := h.r2.UploadFile(r.Context(), bytes.NewReader(fileBytes), folder, header.Filename, mimeType)
	if err != nil {
		httphelper.InternalError(w, err, "Failed to upload image to storage")
		return
	}

	httphelper.Created(w, map[string]string{
		"key": key,
		"url": fileURL,
	})
}

func (h *Handler) GetProfile(w http.ResponseWriter, r *http.Request) {
	profile, err := h.repo.GetProfile(r.Context())
	if err != nil || profile == nil {
		httphelper.OK(w, map[string]string{
			"name":     "Ftthreign",
			"tagline":  "Fullstack Engineer & Systems Builder",
			"bio":      "Crafting thoughtful digital experiences with Go, TypeScript, Astro, and PostgreSQL.",
			"location": "Indonesia",
		})
		return
	}
	httphelper.OK(w, profile)
}

func (h *Handler) GetProjects(w http.ResponseWriter, r *http.Request) {
	limit, offset, page := httphelper.ParsePagination(r, 10)
	projects, total, err := h.repo.GetProjects(r.Context(), true, limit, offset)
	if err != nil {
		httphelper.InternalError(w, err, "failed to get projects")
		return
	}
	httphelper.RenderPaginated(w, r, projects, total, page, limit)
}

func unescapeSlugParam(r *http.Request) string {
	slug := chi.URLParam(r, "slug")
	if unescaped, err := url.PathUnescape(slug); err == nil {
		return unescaped
	}
	return slug
}

func (h *Handler) GetProjectBySlug(w http.ResponseWriter, r *http.Request) {
	slug := unescapeSlugParam(r)
	project, err := h.repo.GetProjectBySlug(r.Context(), slug)
	if err != nil || project == nil {
		httphelper.NotFound(w, "project not found")
		return
	}
	httphelper.OK(w, project)
}

func (h *Handler) GetBlogPosts(w http.ResponseWriter, r *http.Request) {
	limit, offset, page := httphelper.ParsePagination(r, 10)
	posts, total, err := h.repo.GetBlogPosts(r.Context(), true, limit, offset)
	if err != nil {
		httphelper.InternalError(w, err, "failed to get blog posts")
		return
	}
	httphelper.RenderPaginated(w, r, posts, total, page, limit)
}

func (h *Handler) GetBlogPostBySlug(w http.ResponseWriter, r *http.Request) {
	slug := unescapeSlugParam(r)
	post, err := h.repo.GetBlogPostBySlug(r.Context(), slug)
	if err != nil || post == nil {
		httphelper.NotFound(w, "blog post not found")
		return
	}
	httphelper.OK(w, post)
}

func (h *Handler) SubmitContactMessage(w http.ResponseWriter, r *http.Request) {
	var msg domain.ContactMessage
	if err := httphelper.ParseJSON(w, r, &msg); err != nil {
		httphelper.BadRequest(w, "invalid input: payload too large or invalid json")
		return
	}

	msg.Name = service.SanitizePlainText(msg.Name)
	msg.Subject = service.SanitizePlainText(msg.Subject)
	msg.Message = service.SanitizePlainText(msg.Message)
	msg.Email = strings.TrimSpace(msg.Email)

	if msg.Name == "" || msg.Email == "" || msg.Message == "" {
		httphelper.BadRequest(w, "nama, email, dan pesan wajib diisi")
		return
	}

	if !service.IsValidEmail(msg.Email) {
		httphelper.BadRequest(w, "format email tidak valid")
		return
	}

	if len(msg.Name) > 100 || len(msg.Subject) > 200 || len(msg.Message) > 5000 {
		httphelper.BadRequest(w, "karakter input melebihi batas maksimal")
		return
	}

	if err := h.repo.SaveContactMessage(r.Context(), &msg); err != nil {
		httphelper.InternalError(w, err, "gagal menyimpan pesan")
		return
	}

	httphelper.Created(w, map[string]interface{}{
		"success": true,
		"message": "Pesan Anda berhasil diterima",
	})
}

func (h *Handler) GetTechStack(w http.ResponseWriter, r *http.Request) {
	projects, _, err := h.repo.GetProjects(r.Context(), true, 0, 0)
	if err != nil {
		httphelper.OK(w, []string{})
		return
	}
	seen := make(map[string]bool)
	var list []string
	for _, p := range projects {
		for _, t := range p.TechStack {
			t = strings.TrimSpace(t)
			if t != "" && !seen[t] {
				seen[t] = true
				list = append(list, t)
			}
		}
	}
	if list == nil {
		list = []string{}
	}
	httphelper.OK(w, list)
}

func (h *Handler) GetSkills(w http.ResponseWriter, r *http.Request) {
	categories, err := h.repo.GetSkillCategoriesWithSkills(r.Context())
	if err != nil || len(categories) == 0 {
		httphelper.OK(w, []domain.SkillCategory{})
		return
	}
	httphelper.OK(w, categories)
}

func (h *Handler) GetExperiences(w http.ResponseWriter, r *http.Request) {
	limit, offset, page := httphelper.ParsePagination(r, 10)
	experiences, total, err := h.repo.GetExperiences(r.Context(), limit, offset)
	if err != nil {
		httphelper.InternalError(w, err, "failed to get experiences")
		return
	}
	httphelper.RenderPaginated(w, r, experiences, total, page, limit)
}

func (h *Handler) GetAdminProjects(w http.ResponseWriter, r *http.Request) {
	limit, offset, page := httphelper.ParsePagination(r, 50)
	projects, total, err := h.repo.GetProjects(r.Context(), false, limit, offset)
	if err != nil {
		httphelper.InternalError(w, err, "failed to get admin projects")
		return
	}
	httphelper.RenderPaginated(w, r, projects, total, page, limit)
}

func (h *Handler) GetAdminBlogPosts(w http.ResponseWriter, r *http.Request) {
	limit, offset, page := httphelper.ParsePagination(r, 50)
	posts, total, err := h.repo.GetBlogPosts(r.Context(), false, limit, offset)
	if err != nil {
		httphelper.InternalError(w, err, "failed to get admin blog posts")
		return
	}
	httphelper.RenderPaginated(w, r, posts, total, page, limit)
}

func (h *Handler) GetContactMessages(w http.ResponseWriter, r *http.Request) {
	messages, err := h.repo.GetContactMessages(r.Context())
	if err != nil {
		httphelper.InternalError(w, err, "failed to get contact messages")
		return
	}
	if messages == nil {
		messages = []domain.ContactMessage{}
	}
	httphelper.OK(w, messages)
}
