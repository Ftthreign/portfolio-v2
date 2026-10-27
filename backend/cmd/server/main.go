package main

import (
	"fmt"
	"log/slog"
	"os"

	"portfolio/backend/internal/config"
	"portfolio/backend/internal/server"
)

func main() {
	cfg := config.Load()
	if err := cfg.Validate(); err != nil {
		fmt.Fprintf(os.Stderr, "FATAL: Configuration validation error: %v\n", err)
		os.Exit(1)
	}

	var logHandler slog.Handler
	if cfg.Environment == "production" {
		logHandler = slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo})
	} else {
		logHandler = slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelDebug})
	}
	slog.SetDefault(slog.New(logHandler))

	slog.Info("Starting Portfolio Backend Server",
		"environment", cfg.Environment,
		"port", cfg.Port,
	)

	app, err := server.New(cfg)
	if err != nil {
		slog.Error("Failed to initialize server", "error", err)
		os.Exit(1)
	}

	if err := app.Run(); err != nil {
		slog.Error("Server terminated with error", "error", err)
		os.Exit(1)
	}
}
