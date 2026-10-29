package postgres

import (
	"context"

	"portfolio/backend/internal/domain"

	"github.com/google/uuid"
)

func (db *DB) GetProjects(ctx context.Context, publishedOnly bool, limit, offset int) ([]domain.Project, int, error) {
	if db.Pool == nil {
		return nil, 0, ErrDatabaseUnavailable
	}

	countQuery := `SELECT COUNT(*) FROM projects`
	if publishedOnly {
		countQuery += ` WHERE published = true`
	}
	var total int
	if err := db.Pool.QueryRow(ctx, countQuery).Scan(&total); err != nil {
		return nil, 0, err
	}

	query := `SELECT id, title, slug, COALESCE(short_description, ''), COALESCE(full_description, ''), COALESCE(cover_image_url, ''), tech_stack, COALESCE(repo_url, ''), COALESCE(live_url, ''), featured, published, order_index, created_at, updated_at FROM projects`
	if publishedOnly {
		query += ` WHERE published = true`
	}
	query += ` ORDER BY order_index ASC, created_at DESC`

	var args []interface{}
	if limit > 0 {
		query += ` LIMIT $1 OFFSET $2`
		args = append(args, limit, offset)
	}

	rows, err := db.Pool.Query(ctx, query, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	var projects []domain.Project
	for rows.Next() {
		var p domain.Project
		err := rows.Scan(&p.ID, &p.Title, &p.Slug, &p.ShortDescription, &p.FullDescription, &p.CoverImageURL, &p.TechStack, &p.RepoURL, &p.LiveURL, &p.Featured, &p.Published, &p.OrderIndex, &p.CreatedAt, &p.UpdatedAt)
		if err != nil {
			return nil, 0, err
		}
		projects = append(projects, p)
	}
	if projects == nil {
		projects = []domain.Project{}
	}
	return projects, total, nil
}

func (db *DB) GetProjectBySlug(ctx context.Context, slug string) (*domain.Project, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}
	p := &domain.Project{}
	query := `SELECT id, title, slug, COALESCE(short_description, ''), COALESCE(full_description, ''), COALESCE(cover_image_url, ''), tech_stack, COALESCE(repo_url, ''), COALESCE(live_url, ''), featured, published, order_index, created_at, updated_at FROM projects WHERE slug = $1`
	err := db.Pool.QueryRow(ctx, query, slug).Scan(&p.ID, &p.Title, &p.Slug, &p.ShortDescription, &p.FullDescription, &p.CoverImageURL, &p.TechStack, &p.RepoURL, &p.LiveURL, &p.Featured, &p.Published, &p.OrderIndex, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return p, nil
}

func (db *DB) GetProjectByID(ctx context.Context, id uuid.UUID) (*domain.Project, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}
	p := &domain.Project{}
	query := `SELECT id, title, slug, COALESCE(short_description, ''), COALESCE(full_description, ''), COALESCE(cover_image_url, ''), tech_stack, COALESCE(repo_url, ''), COALESCE(live_url, ''), featured, published, order_index, created_at, updated_at FROM projects WHERE id = $1`
	err := db.Pool.QueryRow(ctx, query, id).Scan(&p.ID, &p.Title, &p.Slug, &p.ShortDescription, &p.FullDescription, &p.CoverImageURL, &p.TechStack, &p.RepoURL, &p.LiveURL, &p.Featured, &p.Published, &p.OrderIndex, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return p, nil
}

func (db *DB) CreateProject(ctx context.Context, p *domain.Project) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	query := `
		INSERT INTO projects (title, slug, short_description, full_description, cover_image_url, tech_stack, repo_url, live_url, featured, published, order_index) 
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
		RETURNING id, created_at, updated_at
	`
	return db.Pool.QueryRow(ctx, query, p.Title, p.Slug, p.ShortDescription, p.FullDescription, p.CoverImageURL, p.TechStack, p.RepoURL, p.LiveURL, p.Featured, p.Published, p.OrderIndex).Scan(&p.ID, &p.CreatedAt, &p.UpdatedAt)
}

func (db *DB) UpdateProject(ctx context.Context, p *domain.Project) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	query := `
		UPDATE projects SET
			title = $1,
			slug = $2,
			short_description = $3,
			full_description = $4,
			cover_image_url = $5,
			tech_stack = $6,
			repo_url = $7,
			live_url = $8,
			featured = $9,
			published = $10,
			order_index = $11,
			updated_at = NOW()
		WHERE id = $12
	`
	tag, err := db.Pool.Exec(ctx, query, p.Title, p.Slug, p.ShortDescription, p.FullDescription, p.CoverImageURL, p.TechStack, p.RepoURL, p.LiveURL, p.Featured, p.Published, p.OrderIndex, p.ID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (db *DB) DeleteProject(ctx context.Context, id uuid.UUID) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	tag, err := db.Pool.Exec(ctx, `DELETE FROM projects WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}
