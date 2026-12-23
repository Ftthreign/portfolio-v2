package server

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"portfolio/backend/internal/config"
	"portfolio/backend/internal/handler/api"
	"portfolio/backend/internal/handler/cms"
	"portfolio/backend/internal/middleware"
	"portfolio/backend/internal/pkg/httphelper"
	"portfolio/backend/internal/repository/postgres"
	"portfolio/backend/internal/service"

	"github.com/go-chi/chi/v5"
	chimiddleware "github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
)

// Server encapsulates the application state and HTTP lifecycle
type Server struct {
	cfg         *config.Config
	db          *postgres.DB
	authService *service.AuthService
	r2Service   *service.R2StorageService
	router      *chi.Mux
	httpServer  *http.Server
}

func New(cfg *config.Config) (*Server, error) {
	db, err := postgres.NewDB(cfg.DatabaseURL, cfg.DBMaxConns, cfg.DBMinConns)
	if err != nil {
		slog.Warn("Database connection failed", "error", err)
	}

	if cfg.AutoMigrate {
		if cfg.MigrationDatabaseURL != "" && cfg.MigrationDatabaseURL != cfg.DatabaseURL {
			migDB, migErr := postgres.NewDB(cfg.MigrationDatabaseURL, 2, 1)
			if migErr != nil {
				slog.Warn("Migration database connection failed", "error", migErr)
			} else if migDB != nil && migDB.Pool != nil {
				migDB.RunMigrations()
				migDB.Pool.Close()
			}
		} else if db != nil && db.Pool != nil {
			db.RunMigrations()
		}
	}

	authService := service.NewAuthService(cfg.JWTSecret)

	if cfg.AutoSeed && db != nil && db.Pool != nil {
		seedCtx, seedCancel := context.WithTimeout(context.Background(), 30*time.Second)
		db.RunSeeds(seedCtx)
		db.EnsureInitialAdmin(
			seedCtx,
			authService.HashPassword,
			authService.ValidatePasswordStrength,
			cfg.AdminEmail,
			cfg.AdminPassword,
			cfg.Environment == "production",
		)
		seedCancel()
	}
	r2Service, err := service.NewR2StorageService(cfg.R2)
	if err != nil {
		slog.Warn("R2 Storage Service initialization error", "error", err)
	} else if r2Service.IsConfigured() {
		slog.Info("R2 Storage Service ready")
	} else {
		slog.Warn("R2 Storage Service running in local mock fallback mode (R2 credentials/bucket/public URL not fully configured)")
	}

	visitorWebhook := service.NewVisitorWebhookService(cfg.DiscordWebhookURL)
	if visitorWebhook.IsConfigured() {
		slog.Info("Discord Visitor Webhook ready")
	} else {
		slog.Warn("Discord Visitor Webhook disabled (DISCORD_WEBHOOK_URL not set)")
	}

	apiHandler := api.NewHandler(db, r2Service)
	apiHandler.SetVisitorWebhook(visitorWebhook)
	cmsHandler := cms.NewHandler(db, authService, cfg.Environment == "production", cfg.FrontendURL, cfg.AllowedOrigins)

	r := chi.NewRouter()

	r.Use(chimiddleware.RequestID)
	r.Use(chimiddleware.RealIP)
	r.Use(chimiddleware.Logger)
	r.Use(chimiddleware.Recoverer)
	r.Use(middleware.SecurityHeaders)
	r.Use(middleware.CSRFMiddleware(cfg.Environment == "production", cfg.AllowedOrigins, cfg.FrontendURL))
	r.Use(chimiddleware.Timeout(60 * time.Second))

	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   cfg.AllowedOrigins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-CSRF-Token", "HX-Request", "HX-Target", "HX-Current-URL"},
		ExposedHeaders:   []string{"Link", "HX-Redirect", "HX-Refresh"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	r.NotFound(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/api") || strings.Contains(r.Header.Get("Accept"), "application/json") {
			httphelper.NotFound(w, "Endpoint tidak ditemukan")
			return
		}

		if cfg.FrontendURL != "" {
			redirectURL := fmt.Sprintf("%s/404?from=%s", strings.TrimRight(cfg.FrontendURL, "/"), url.QueryEscape(r.URL.Path))
			http.Redirect(w, r, redirectURL, http.StatusSeeOther)
			return
		}

		http.Error(w, "404 Page Not Found", http.StatusNotFound)
	})

	r.MethodNotAllowed(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/api") || strings.Contains(r.Header.Get("Accept"), "application/json") {
			httphelper.MethodNotAllowed(w, "Metode HTTP tidak diizinkan")
			return
		}

		if cfg.FrontendURL != "" {
			redirectURL := fmt.Sprintf("%s/405?from=%s", strings.TrimRight(cfg.FrontendURL, "/"), url.QueryEscape(r.URL.Path))
			http.Redirect(w, r, redirectURL, http.StatusSeeOther)
			return
		}

		http.Error(w, "405 Method Not Allowed", http.StatusMethodNotAllowed)
	})

	r.Get("/livez", func(w http.ResponseWriter, r *http.Request) {
		httphelper.RenderJSON(w, http.StatusOK, map[string]string{
			"status": "alive",
			"time":   time.Now().Format(time.RFC3339),
		})
	})

	r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		ctxHealth, cancelHealth := context.WithTimeout(r.Context(), 3*time.Second)
		defer cancelHealth()

		dbStatus := "connected"
		healthy := true

		if db == nil || db.Pool == nil {
			dbStatus = "unavailable"
			healthy = false
		} else if err := db.Pool.Ping(ctxHealth); err != nil {
			dbStatus = "unreachable: " + err.Error()
			healthy = false
		}

		statusCode := http.StatusOK
		statusText := "healthy"
		if !healthy {
			statusCode = http.StatusServiceUnavailable
			statusText = "unhealthy"
		}

		httphelper.RenderJSON(w, statusCode, map[string]interface{}{
			"status":      statusText,
			"environment": cfg.Environment,
			"database":    dbStatus,
			"timestamp":   time.Now().Format(time.RFC3339),
		})
	})

	r.Route("/api/v1", func(r chi.Router) {
		r.Use(func(next http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.Method == http.MethodGet {
					w.Header().Set("Cache-Control", "public, max-age=60, s-maxage=300")
				}
				next.ServeHTTP(w, r)
			})
		})

		r.Get("/profile", apiHandler.GetProfile)
		r.Get("/projects", apiHandler.GetProjects)
		r.Get("/projects/{slug}", apiHandler.GetProjectBySlug)
		r.Get("/tech-stack", apiHandler.GetTechStack)
		r.Get("/skills", apiHandler.GetSkills)
		r.Get("/experiences", apiHandler.GetExperiences)
		r.Get("/blog", apiHandler.GetBlogPosts)
		r.Get("/blog/{slug}", apiHandler.GetBlogPostBySlug)
		r.Get("/socials", apiHandler.GetSocialLinks)
		r.Get("/socials/{id}", apiHandler.GetSocialLinkByID)
		r.Get("/certificates", apiHandler.GetCertificates)
		r.Get("/certificates/{id}", apiHandler.GetCertificateByID)
		r.With(middleware.ContactRateLimiter()).Post("/contact", apiHandler.SubmitContactMessage)
		r.With(middleware.TrackRateLimiter()).Post("/track", apiHandler.TrackVisit)

		r.Group(func(admin chi.Router) {
			admin.Use(middleware.JWTMiddleware(authService))
			admin.Post("/socials", apiHandler.CreateSocialLink)
			admin.Put("/socials/{id}", apiHandler.UpdateSocialLink)
			admin.Delete("/socials/{id}", apiHandler.DeleteSocialLink)
			admin.Post("/certificates", apiHandler.CreateCertificate)
			admin.Put("/certificates/{id}", apiHandler.UpdateCertificate)
			admin.Delete("/certificates/{id}", apiHandler.DeleteCertificate)
		})

		r.Route("/admin", func(admin chi.Router) {
			admin.Use(middleware.JWTMiddleware(authService))
			admin.Get("/profile", apiHandler.GetProfile)
			admin.Put("/profile", apiHandler.UpdateProfile)
			admin.Get("/projects", apiHandler.GetAdminProjects)
			admin.Get("/projects/{id}", apiHandler.GetAdminProjectByID)
			admin.Post("/projects", apiHandler.CreateProject)
			admin.Put("/projects/{id}", apiHandler.UpdateProject)
			admin.Delete("/projects/{id}", apiHandler.DeleteProject)
			admin.Get("/blog", apiHandler.GetAdminBlogPosts)
			admin.Get("/blog/{id}", apiHandler.GetAdminBlogPostByID)
			admin.Post("/blog", apiHandler.CreateBlogPost)
			admin.Put("/blog/{id}", apiHandler.UpdateBlogPost)
			admin.Delete("/blog/{id}", apiHandler.DeleteBlogPost)
			admin.Get("/experiences", apiHandler.GetExperiences)
			admin.Get("/experiences/{id}", apiHandler.GetExperienceByID)
			admin.Post("/experiences", apiHandler.CreateExperience)
			admin.Put("/experiences/{id}", apiHandler.UpdateExperience)
			admin.Delete("/experiences/{id}", apiHandler.DeleteExperience)
			admin.Get("/skills", apiHandler.GetSkills)
			admin.Get("/skills/{id}", apiHandler.GetSkillByID)
			admin.Post("/skills", apiHandler.CreateSkill)
			admin.Put("/skills/{id}", apiHandler.UpdateSkill)
			admin.Delete("/skills/{id}", apiHandler.DeleteSkill)
			admin.Get("/skill-categories", apiHandler.GetSkillCategories)
			admin.Post("/skill-categories", apiHandler.CreateSkillCategory)
			admin.Put("/skill-categories/{id}", apiHandler.UpdateSkillCategory)
			admin.Delete("/skill-categories/{id}", apiHandler.DeleteSkillCategory)
			admin.Get("/certificates", apiHandler.GetCertificates)
			admin.Get("/certificates/{id}", apiHandler.GetCertificateByID)
			admin.Post("/certificates", apiHandler.CreateCertificate)
			admin.Put("/certificates/{id}", apiHandler.UpdateCertificate)
			admin.Delete("/certificates/{id}", apiHandler.DeleteCertificate)
			admin.Get("/socials", apiHandler.GetSocialLinks)
			admin.Get("/socials/{id}", apiHandler.GetSocialLinkByID)
			admin.Post("/socials", apiHandler.CreateSocialLink)
			admin.Put("/socials/{id}", apiHandler.UpdateSocialLink)
			admin.Delete("/socials/{id}", apiHandler.DeleteSocialLink)
			admin.Get("/messages", apiHandler.GetContactMessages)
			admin.Put("/messages/{id}/read", apiHandler.MarkMessageAsRead)
			admin.Delete("/messages/{id}", apiHandler.DeleteContactMessage)
			admin.Post("/upload", apiHandler.UploadImage)
			admin.Post("/account/password", cmsHandler.ChangePassword)
		})
	})

	// CMS Router Group
	r.Route("/cms", func(r chi.Router) {
		r.Get("/login", cmsHandler.LoginPage)
		r.With(middleware.LoginRateLimiter()).Post("/login", cmsHandler.Login)
		r.Get("/logout", cmsHandler.Logout)
		r.Get("/forbidden", cmsHandler.ForbiddenPage)

		// Protected CMS Pages
		r.Group(func(r chi.Router) {
			r.Use(middleware.JWTMiddleware(authService))

			r.Get("/", func(w http.ResponseWriter, r *http.Request) {
				http.Redirect(w, r, "/cms/dashboard", http.StatusSeeOther)
			})
			r.Get("/dashboard", cmsHandler.Dashboard)
			r.Get("/projects", cmsHandler.Projects)
			r.Post("/projects/save", cmsHandler.SaveProject)
			r.Post("/projects/delete", cmsHandler.DeleteProject)
			r.Get("/blog", cmsHandler.Blog)
			r.Post("/blog/save", cmsHandler.SaveBlog)
			r.Post("/blog/delete", cmsHandler.DeleteBlog)
			r.Get("/messages", cmsHandler.Messages)
			r.Post("/account/password", cmsHandler.ChangePassword)
		})
	})

	httpServer := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      r,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	return &Server{
		cfg:         cfg,
		db:          db,
		authService: authService,
		r2Service:   r2Service,
		router:      r,
		httpServer:  httpServer,
	}, nil
}

// Run starts the HTTP server and handles graceful shutdown
func (s *Server) Run() error {
	defer func() {
		if s.db != nil {
			s.db.Close()
		}
	}()

	serverErr := make(chan error, 1)
	go func() {
		slog.Info("Server listening", "addr", s.httpServer.Addr)
		if err := s.httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			serverErr <- err
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)

	select {
	case err := <-serverErr:
		return fmt.Errorf("server startup failure: %w", err)
	case sig := <-stop:
		slog.Info("Shutting down server gracefully...", "signal", sig.String())
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if err := s.httpServer.Shutdown(ctx); err != nil {
		return fmt.Errorf("server forced shutdown error: %w", err)
	}

	slog.Info("Server stopped cleanly.")
	return nil
}
