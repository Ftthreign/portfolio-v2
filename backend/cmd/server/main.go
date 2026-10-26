package main

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"portfolio/backend/internal/config"
	"portfolio/backend/internal/handler/api"
	"portfolio/backend/internal/handler/cms"
	"portfolio/backend/internal/middleware"
	"portfolio/backend/internal/pkg/httphelper"
	"portfolio/backend/internal/repository/postgres"
	"portfolio/backend/internal/service"
	"portfolio/backend/internal/view"

	"github.com/go-chi/chi/v5"
	chimiddleware "github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
)

func main() {
	cfg := config.Load()
	if err := cfg.Validate(); err != nil {
		fmt.Fprintf(os.Stderr, "FATAL: Configuration validation error: %v\n", err)
		os.Exit(1)
	}

	// Initialize Structured Logger (log/slog)
	var logHandler slog.Handler
	if cfg.Environment == "production" {
		logHandler = slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo})
	} else {
		logHandler = slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelDebug})
	}
	logger := slog.New(logHandler)
	slog.SetDefault(logger)

	slog.Info("Starting Portfolio Backend Server",
		"environment", cfg.Environment,
		"port", cfg.Port,
	)

	// Database Connection with Tuned Connection Pool
	db, err := postgres.NewDB(cfg.DatabaseURL, cfg.DBMaxConns, cfg.DBMinConns)
	if err != nil {
		slog.Warn("Database connection failed", "error", err)
	}
	defer db.Close()

	// Execute Auto Migrations
	db.RunMigrations()

	// Core Services
	authService := service.NewAuthService(cfg.JWTSecret)
	r2Service, err := service.NewR2StorageService(cfg.R2)
	if err != nil {
		slog.Warn("R2 Storage Service initialization error", "error", err)
	} else {
		_ = r2Service
		slog.Info("R2 Storage Service ready")
	}

	// Auto-seed admin user & initial portfolio content if empty
	ctxSeed, cancelSeed := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancelSeed()
	if db != nil && db.Pool != nil {
		adminEmail := "admin@example.com"
		adminUser, _ := db.GetUserByEmail(ctxSeed, adminEmail)
		if adminUser == nil {
			hash, _ := authService.HashPassword("admin123")
			_, _ = db.CreateUser(ctxSeed, adminEmail, hash)
			slog.Info("Seeded default admin user: admin@example.com / admin123")
		}
		db.SeedInitialData(ctxSeed)
	}

	// In-memory Template Engine
	viewEngine, err := view.NewEngine("", cfg.Environment != "production")
	if err != nil {
		slog.Warn("Template engine initialization error", "error", err)
	}

	// Initialize Handlers
	apiHandler := api.NewHandler(db)
	cmsHandler := cms.NewHandler(db, authService, viewEngine, cfg.Environment == "production")

	// Router Setup
	r := chi.NewRouter()

	// Global Middlewares
	r.Use(chimiddleware.RequestID)
	r.Use(chimiddleware.RealIP)
	r.Use(chimiddleware.Logger)
	r.Use(chimiddleware.Recoverer)
	r.Use(middleware.SecurityHeaders)
	r.Use(middleware.CSRFMiddleware(cfg.Environment == "production"))
	r.Use(chimiddleware.Timeout(60 * time.Second))

	// CORS Configuration (Strict Origins)
	allowedOrigins := []string{
		"http://localhost:4321",
		"http://localhost:3000",
		"http://localhost:8080",
		"https://*.my-ftthreign.my.id",
	}
	if envOrigins := os.Getenv("ALLOWED_ORIGINS"); envOrigins != "" {
		allowedOrigins = httphelper.SplitComma(envOrigins)
	}

	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   allowedOrigins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-CSRF-Token", "HX-Request", "HX-Target", "HX-Current-URL"},
		ExposedHeaders:   []string{"Link", "HX-Redirect", "HX-Refresh"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	// Liveness Probe (Instant response without DB ping)
	r.Get("/livez", func(w http.ResponseWriter, r *http.Request) {
		httphelper.RenderJSON(w, http.StatusOK, map[string]string{
			"status": "alive",
			"time":   time.Now().Format(time.RFC3339),
		})
	})

	// Deep Health Check (Verifies database connectivity)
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

	// Public REST API Endpoints (For Astro SSR)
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
		r.Get("/blog", apiHandler.GetBlogPosts)
		r.Get("/blog/{slug}", apiHandler.GetBlogPostBySlug)
		r.With(middleware.ContactRateLimiter()).Post("/contact", apiHandler.SubmitContactMessage)
	})

	// CMS Router Group
	r.Route("/cms", func(r chi.Router) {
		r.Get("/login", cmsHandler.LoginPage)
		r.With(middleware.LoginRateLimiter()).Post("/login", cmsHandler.Login)
		r.Get("/logout", cmsHandler.Logout)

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
		})
	})

	server := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      r,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			slog.Error("Server failed to listen", "error", err)
			os.Exit(1)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	<-stop

	slog.Info("Shutting down server gracefully...")
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if err := server.Shutdown(ctx); err != nil {
		slog.Error("Server forced shutdown", "error", err)
		os.Exit(1)
	}

	slog.Info("Server stopped cleanly.")
}
