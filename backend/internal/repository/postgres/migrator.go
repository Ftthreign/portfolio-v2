package postgres

import (
	"context"
	"log"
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
		log.Printf("Warning: Failed to read migrations directory: %v", err)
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
			log.Printf("Warning: Failed to read migration file %s: %v", file, err)
			continue
		}
		_, err = db.Pool.Exec(ctx, string(content))
		if err != nil {
			log.Printf("Warning: Failed to execute migration %s: %v", file, err)
			return
		}
		log.Printf("Migration executed successfully: %s", filepath.Base(file))
	}
}
