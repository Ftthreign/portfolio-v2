package postgres

import (
	"context"
	"io/fs"
	"log/slog"
	"sort"
	"strings"
	"time"

	"portfolio/backend/seeds"
)

func (db *DB) RunSeeds(ctx context.Context) {
	if db == nil || db.Pool == nil {
		return
	}

	entries, err := fs.ReadDir(seeds.SeedFS, ".")
	if err != nil {
		slog.Warn("Failed to read embedded seeds", "error", err)
		return
	}

	var sqlFiles []string
	for _, entry := range entries {
		if !entry.IsDir() && strings.HasSuffix(entry.Name(), ".sql") {
			sqlFiles = append(sqlFiles, entry.Name())
		}
	}
	sort.Strings(sqlFiles)

	ctxSeed, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()

	for _, file := range sqlFiles {
		content, err := fs.ReadFile(seeds.SeedFS, file)
		if err != nil {
			slog.Warn("Failed to read embedded seed file", "file", file, "error", err)
			continue
		}
		_, err = db.Pool.Exec(ctxSeed, string(content))
		if err != nil {
			slog.Error("Failed to execute seed", "file", file, "error", err)
			return
		}
		slog.Info("Seed executed successfully", "file", file)
	}
}

// EnsureInitialAdmin seeds a single initial admin user ONLY when the users table is empty.
// In production, ADMIN_EMAIL and ADMIN_PASSWORD (meeting strength rules) must be provided;
// default development credentials are never created in production.
func (db *DB) EnsureInitialAdmin(
	ctx context.Context,
	hashFn func(string) (string, error),
	validateFn func(string) error,
	adminEmail string,
	adminPassword string,
	isProduction bool,
) {
	if db == nil || db.Pool == nil {
		return
	}

	count, err := db.CountUsers(ctx)
	if err != nil {
		slog.Warn("Failed to check existing users count", "error", err)
		return
	}
	if count > 0 {
		return
	}

	email := strings.TrimSpace(adminEmail)
	password := adminPassword

	if isProduction {
		if email == "" || password == "" {
			slog.Warn("Users table is empty in production; set ADMIN_EMAIL and ADMIN_PASSWORD to bootstrap an admin account")
			return
		}
		if err := validateFn(password); err != nil {
			slog.Error("ADMIN_PASSWORD does not meet strength requirements; skipping admin bootstrap", "error", err)
			return
		}
	} else {
		if email == "" {
			email = "admin@example.com"
		}
		if password == "" {
			password = "admin123"
			slog.Warn("Bootstrapping default development admin user (users table was empty)", "email", email)
		}
	}

	hash, err := hashFn(password)
	if err != nil {
		slog.Error("Failed to hash initial admin password", "error", err)
		return
	}

	if _, err := db.CreateUser(ctx, email, hash); err != nil {
		slog.Error("Failed to create initial admin user", "email", email, "error", err)
		return
	}
	slog.Info("Initial admin user created successfully", "email", email)
}
