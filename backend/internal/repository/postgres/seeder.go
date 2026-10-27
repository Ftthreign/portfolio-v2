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
