package postgres

import (
	"context"
	"io/fs"
	"log/slog"
	"sort"
	"strings"
	"time"

	"portfolio/backend/migrations"
)

func (db *DB) RunMigrations() {
	if db == nil || db.Pool == nil {
		return
	}

	entries, err := fs.ReadDir(migrations.MigrationFS, ".")
	if err != nil {
		slog.Warn("Failed to read embedded migrations", "error", err)
		return
	}

	var sqlFiles []string
	for _, entry := range entries {
		if !entry.IsDir() && strings.HasSuffix(entry.Name(), ".sql") {
			sqlFiles = append(sqlFiles, entry.Name())
		}
	}
	sort.Strings(sqlFiles)

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	for _, file := range sqlFiles {
		content, err := fs.ReadFile(migrations.MigrationFS, file)
		if err != nil {
			slog.Warn("Failed to read embedded migration file", "file", file, "error", err)
			continue
		}
		_, err = db.Pool.Exec(ctx, string(content))
		if err != nil {
			slog.Error("Failed to execute migration", "file", file, "error", err)
			return
		}
		slog.Info("Migration executed successfully", "file", file)
	}
}
