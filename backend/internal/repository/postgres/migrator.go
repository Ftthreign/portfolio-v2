package postgres

import (
	"context"
	"log/slog"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

func (db *DB) RunMigrations() {
	if db == nil || db.Pool == nil {
		return
	}

	migrationsDir := "migrations"
	if _, err := os.Stat(migrationsDir); os.IsNotExist(err) {
		migrationsDir = "backend/migrations"
	}

	entries, err := os.ReadDir(migrationsDir)
	if err != nil {
		slog.Warn("Failed to read migrations directory", "error", err)
		return
	}

	var sqlFiles []string
	for _, entry := range entries {
		if !entry.IsDir() && strings.HasSuffix(entry.Name(), ".sql") {
			sqlFiles = append(sqlFiles, filepath.Join(migrationsDir, entry.Name()))
		}
	}
	sort.Strings(sqlFiles)

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	for _, file := range sqlFiles {
		content, err := os.ReadFile(file)
		if err != nil {
			slog.Warn("Failed to read migration file", "file", file, "error", err)
			continue
		}
		_, err = db.Pool.Exec(ctx, string(content))
		if err != nil {
			slog.Error("Failed to execute migration", "file", file, "error", err)
			return
		}
		slog.Info("Migration executed successfully", "file", filepath.Base(file))
	}
}
