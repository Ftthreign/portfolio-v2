package view

import (
	"fmt"
	"html/template"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"

	"portfolio/backend/internal/middleware"
)

type Engine struct {
	baseDir   string
	devMode   bool
	mu        sync.RWMutex
	templates map[string]*template.Template
}

func NewEngine(baseDir string, devMode bool) (*Engine, error) {
	resolvedDir, err := resolveTemplateDir(baseDir)
	if err != nil {
		return nil, err
	}

	e := &Engine{
		baseDir:   resolvedDir,
		devMode:   devMode,
		templates: make(map[string]*template.Template),
	}

	if err := e.compileAll(); err != nil {
		return nil, fmt.Errorf("failed to pre-compile templates: %w", err)
	}

	return e, nil
}

func (e *Engine) compileAll() error {
	e.mu.Lock()
	defer e.mu.Unlock()

	layoutPath := filepath.Join(e.baseDir, "layouts", "base.html")
	pagesDir := filepath.Join(e.baseDir, "pages")

	entries, err := os.ReadDir(pagesDir)
	if err != nil {
		return fmt.Errorf("failed to read pages directory: %w", err)
	}

	for _, entry := range entries {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".html") {
			continue
		}

		pageName := strings.TrimSuffix(entry.Name(), ".html")
		pagePath := filepath.Join(pagesDir, entry.Name())

		var tmpl *template.Template
		if pageName == "login" {
			tmpl, err = template.ParseFiles(pagePath)
		} else {
			tmpl, err = template.ParseFiles(layoutPath, pagePath)
		}

		if err != nil {
			return fmt.Errorf("error parsing template for %s: %w", pageName, err)
		}

		e.templates[pageName] = tmpl
	}

	return nil
}

// RenderCMS renders a standard CMS dashboard page extending base.html
func (e *Engine) RenderCMS(w http.ResponseWriter, r *http.Request, pageName string, activeMenu string, data map[string]interface{}) error {
	pageName = strings.TrimSuffix(pageName, ".html")

	if e.devMode {
		if err := e.compileAll(); err != nil {
			http.Error(w, "Template reload error: "+err.Error(), http.StatusInternalServerError)
			return err
		}
	}

	e.mu.RLock()
	tmpl, exists := e.templates[pageName]
	e.mu.RUnlock()

	if !exists {
		err := fmt.Errorf("template %s not found in pre-compiled registry", pageName)
		http.Error(w, err.Error(), http.StatusNotFound)
		return err
	}

	if data == nil {
		data = make(map[string]interface{})
	}

	if _, ok := data["Title"]; !ok {
		data["Title"] = strings.Title(activeMenu)
	}
	data["Active"] = activeMenu
	data["CSRFToken"] = middleware.GetCSRFToken(r)

	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	return tmpl.ExecuteTemplate(w, "base.html", data)
}

func (e *Engine) RenderStandalone(w http.ResponseWriter, r *http.Request, pageName string, data map[string]interface{}) error {
	pageName = strings.TrimSuffix(pageName, ".html")

	if e.devMode {
		if err := e.compileAll(); err != nil {
			http.Error(w, "Template reload error: "+err.Error(), http.StatusInternalServerError)
			return err
		}
	}

	e.mu.RLock()
	tmpl, exists := e.templates[pageName]
	e.mu.RUnlock()

	if !exists {
		err := fmt.Errorf("template %s not found in pre-compiled registry", pageName)
		http.Error(w, err.Error(), http.StatusNotFound)
		return err
	}

	if data == nil {
		data = make(map[string]interface{})
	}

	if _, ok := data["CSRFToken"]; !ok {
		data["CSRFToken"] = middleware.GetCSRFToken(r)
	}

	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	return tmpl.Execute(w, data)
}

func resolveTemplateDir(customDir string) (string, error) {
	candidates := []string{
		customDir,
		filepath.Join(customDir, "cms", "templates"),
		"cms/templates",
		"backend/cms/templates",
		"../cms/templates",
	}

	for _, path := range candidates {
		if path == "" {
			continue
		}
		if fi, err := os.Stat(path); err == nil && fi.IsDir() {
			if _, err := os.Stat(filepath.Join(path, "layouts", "base.html")); err == nil {
				return path, nil
			}
		}
	}

	return "", fmt.Errorf("CMS templates directory could not be resolved from candidates: %v", candidates)
}
