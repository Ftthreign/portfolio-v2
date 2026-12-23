package config

import (
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
)

const DefaultInsecureJWTSecret = "super-secret-jwt-key-change-in-production-123456789"

type Config struct {
	Environment          string
	Port                 string
	DatabaseURL          string
	MigrationDatabaseURL string
	JWTSecret            string
	DBMaxConns     int
	DBMinConns     int
	AutoMigrate    bool
	AutoSeed       bool
	AdminEmail     string
	AdminPassword  string
	FrontendURL       string
	AllowedOrigins    []string
	DiscordWebhookURL string
	R2                R2Config
}

type R2Config struct {
	AccountID       string
	AccessKeyID     string
	SecretAccessKey string
	BucketName      string
	PublicURL       string
}

func loadDotEnv() {
	paths := []string{".env", "../.env", "../../.env"}
	for _, p := range paths {
		data, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		lines := strings.Split(string(data), "\n")
		for _, line := range lines {
			line = strings.TrimSpace(line)
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			parts := strings.SplitN(line, "=", 2)
			if len(parts) == 2 {
				key := strings.TrimSpace(parts[0])
				val := strings.TrimSpace(parts[1])
				val = strings.Trim(val, `"'`)
				os.Setenv(key, val)
			}
		}
		break
	}
}

func buildDatabaseURL() string {
	if url := os.Getenv("DATABASE_URL"); url != "" {
		return url
	}

	user := os.Getenv("POSTGRES_USER")
	if user == "" {
		return ""
	}

	pass := os.Getenv("POSTGRES_PASSWORD")
	host := getEnv("POSTGRES_HOST", "127.0.0.1")
	port := getEnv("POSTGRES_PORT", "5432")
	dbName := getEnv("POSTGRES_DB", "portfolio_db")

	if pass != "" {
		return fmt.Sprintf("postgres://%s:%s@%s:%s/%s?sslmode=disable", user, pass, host, port, dbName)
	}
	return fmt.Sprintf("postgres://%s@%s:%s/%s?sslmode=disable", user, host, port, dbName)
}

func resolveAllowedOrigins(env string) []string {
	var origins []string

	if envOrigins := os.Getenv("ALLOWED_ORIGINS"); envOrigins != "" {
		for _, o := range strings.Split(envOrigins, ",") {
			if trimmed := strings.TrimSpace(o); trimmed != "" {
				origins = append(origins, strings.TrimRight(trimmed, "/"))
			}
		}
	}

	if frontendURL := os.Getenv("FRONTEND_URL"); frontendURL != "" {
		origins = append(origins, strings.TrimRight(frontendURL, "/"))
	}

	if domain := os.Getenv("DOMAIN_NAME"); domain != "" {
		origins = append(origins, "https://"+domain, "http://"+domain)
	}

	// Always ensure local development origins are permitted in non-production environment
	if env != "production" {
		origins = append(origins,
			"http://localhost:4321",
			"http://localhost:3000",
			"http://localhost:8080",
			"http://127.0.0.1:4321",
			"http://127.0.0.1:8080",
		)
	}

	// Deduplicate origins
	seen := make(map[string]bool)
	var deduped []string
	for _, o := range origins {
		if !seen[o] {
			seen[o] = true
			deduped = append(deduped, o)
		}
	}
	return deduped
}

func resolveFrontendURL(env string) string {
	if url := os.Getenv("FRONTEND_URL"); url != "" {
		return strings.TrimRight(url, "/")
	}

	// In non-production, always default to the local Astro dev server
	if env != "production" {
		return "http://localhost:4321"
	}

	if domain := os.Getenv("DOMAIN_NAME"); domain != "" {
		return "https://" + domain
	}

	return ""
}

func Load() *Config {
	loadDotEnv()
	env := getEnv("ENVIRONMENT", "development")

	return &Config{
		Environment:          env,
		Port:                 getEnv("PORT", "8080"),
		DatabaseURL:          buildDatabaseURL(),
		MigrationDatabaseURL: strings.TrimSpace(os.Getenv("MIGRATION_DATABASE_URL")),
		JWTSecret:            getEnv("JWT_SECRET", DefaultInsecureJWTSecret),
		DBMaxConns:     getEnvInt("DB_MAX_CONNS", 25),
		DBMinConns:     getEnvInt("DB_MIN_CONNS", 5),
		AutoMigrate:    getEnvBool("AUTO_MIGRATE", true),
		AutoSeed:       getEnvBool("AUTO_SEED", true),
		AdminEmail:     strings.TrimSpace(os.Getenv("ADMIN_EMAIL")),
		AdminPassword:  os.Getenv("ADMIN_PASSWORD"),
		FrontendURL:       resolveFrontendURL(env),
		AllowedOrigins:    resolveAllowedOrigins(env),
		DiscordWebhookURL: strings.TrimSpace(os.Getenv("DISCORD_WEBHOOK_URL")),
		R2: R2Config{
			AccountID:       os.Getenv("R2_ACCOUNT_ID"),
			AccessKeyID:     os.Getenv("R2_ACCESS_KEY_ID"),
			SecretAccessKey: os.Getenv("R2_SECRET_ACCESS_KEY"),
			BucketName:      os.Getenv("R2_BUCKET_NAME"),
			PublicURL:       os.Getenv("R2_PUBLIC_URL"),
		},
	}
}

// Validate ensures critical security configurations are properly set
func (c *Config) Validate() error {
	if c.DatabaseURL == "" {
		return errors.New("FATAL: DATABASE_URL (or POSTGRES_USER / POSTGRES_PASSWORD) must be configured in environment")
	}

	if c.Environment == "production" {
		if c.JWTSecret == "" || c.JWTSecret == DefaultInsecureJWTSecret || strings.Contains(c.JWTSecret, "change-in-production") {
			return errors.New("FATAL: JWT_SECRET must be explicitly configured with high entropy in production mode")
		}
		if len(c.JWTSecret) < 32 {
			return errors.New("FATAL: JWT_SECRET must be at least 32 characters long in production mode")
		}
		if len(c.AllowedOrigins) == 0 {
			return errors.New("FATAL: ALLOWED_ORIGINS (or DOMAIN_NAME / PUBLIC_API_URL) must be configured in production mode")
		}
		if c.FrontendURL == "" {
			return errors.New("FATAL: FRONTEND_URL (or DOMAIN_NAME / PUBLIC_API_URL) must be configured in production mode")
		}
	}
	return nil
}

func getEnv(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	if val := os.Getenv(key); val != "" {
		if n, err := strconv.Atoi(val); err == nil && n > 0 {
			return n
		}
	}
	return fallback
}

func getEnvBool(key string, fallback bool) bool {
	if val := os.Getenv(key); val != "" {
		if b, err := strconv.ParseBool(val); err == nil {
			return b
		}
	}
	return fallback
}
