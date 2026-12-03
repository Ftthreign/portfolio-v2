package postgres

import (
	"context"

	"portfolio/backend/internal/domain"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

func (db *DB) getProjectImages(ctx context.Context, projectID uuid.UUID) ([]domain.ProjectImage, error) {
	rows, err := db.Pool.Query(ctx,
		`SELECT id, project_id, image_url, COALESCE(caption, ''), order_index
		 FROM project_images
		 WHERE project_id = $1
		 ORDER BY order_index ASC, id ASC`,
		projectID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	images := []domain.ProjectImage{}
	for rows.Next() {
		var img domain.ProjectImage
		if err := rows.Scan(&img.ID, &img.ProjectID, &img.ImageURL, &img.Caption, &img.OrderIndex); err != nil {
			return nil, err
		}
		images = append(images, img)
	}
	return images, nil
}

func (db *DB) attachImagesToProjects(ctx context.Context, projects []domain.Project) error {
	if len(projects) == 0 {
		return nil
	}
	ids := make([]uuid.UUID, len(projects))
	byID := make(map[uuid.UUID]int, len(projects))
	for i, p := range projects {
		ids[i] = p.ID
		byID[p.ID] = i
	}

	rows, err := db.Pool.Query(ctx,
		`SELECT id, project_id, image_url, COALESCE(caption, ''), order_index
		 FROM project_images
		 WHERE project_id = ANY($1)
		 ORDER BY order_index ASC, id ASC`,
		ids,
	)
	if err != nil {
		return err
	}
	defer rows.Close()

	for rows.Next() {
		var img domain.ProjectImage
		if err := rows.Scan(&img.ID, &img.ProjectID, &img.ImageURL, &img.Caption, &img.OrderIndex); err != nil {
			return err
		}
		if idx, ok := byID[img.ProjectID]; ok {
			projects[idx].Images = append(projects[idx].Images, img)
		}
	}
	return nil
}

func replaceProjectImagesTx(ctx context.Context, tx pgx.Tx, projectID uuid.UUID, images []domain.ProjectImage) ([]domain.ProjectImage, error) {
	if _, err := tx.Exec(ctx, `DELETE FROM project_images WHERE project_id = $1`, projectID); err != nil {
		return nil, err
	}
	if len(images) == 0 {
		return []domain.ProjectImage{}, nil
	}
	saved := make([]domain.ProjectImage, 0, len(images))
	for i, img := range images {
		if img.ImageURL == "" {
			continue
		}
		orderIdx := img.OrderIndex
		if orderIdx == 0 {
			orderIdx = i
		}
		var inserted domain.ProjectImage
		err := tx.QueryRow(ctx,
			`INSERT INTO project_images (project_id, image_url, caption, order_index)
			 VALUES ($1, $2, $3, $4)
			 RETURNING id, project_id, image_url, COALESCE(caption, ''), order_index`,
			projectID, img.ImageURL, img.Caption, orderIdx,
		).Scan(&inserted.ID, &inserted.ProjectID, &inserted.ImageURL, &inserted.Caption, &inserted.OrderIndex)
		if err != nil {
			return nil, err
		}
		saved = append(saved, inserted)
	}
	return saved, nil
}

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

	query := `SELECT id, title, slug, COALESCE(short_description, ''), COALESCE(full_description, ''), COALESCE(cover_image_url, ''), tech_stack, COALESCE(category, ''), COALESCE(client, ''), COALESCE(role, ''), COALESCE(year, ''), COALESCE(repo_url, ''), COALESCE(live_url, ''), featured, published, order_index, created_at, updated_at FROM projects`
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
		err := rows.Scan(&p.ID, &p.Title, &p.Slug, &p.ShortDescription, &p.FullDescription, &p.CoverImageURL, &p.TechStack, &p.Category, &p.Client, &p.Role, &p.Year, &p.RepoURL, &p.LiveURL, &p.Featured, &p.Published, &p.OrderIndex, &p.CreatedAt, &p.UpdatedAt)
		if err != nil {
			return nil, 0, err
		}
		projects = append(projects, p)
	}
	if projects == nil {
		projects = []domain.Project{}
	}
	if err := db.attachImagesToProjects(ctx, projects); err != nil {
		return nil, 0, err
	}
	return projects, total, nil
}

func (db *DB) GetProjectBySlug(ctx context.Context, slug string) (*domain.Project, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}
	p := &domain.Project{}
	query := `SELECT id, title, slug, COALESCE(short_description, ''), COALESCE(full_description, ''), COALESCE(cover_image_url, ''), tech_stack, COALESCE(category, ''), COALESCE(client, ''), COALESCE(role, ''), COALESCE(year, ''), COALESCE(repo_url, ''), COALESCE(live_url, ''), featured, published, order_index, created_at, updated_at FROM projects WHERE slug = $1`
	err := db.Pool.QueryRow(ctx, query, slug).Scan(&p.ID, &p.Title, &p.Slug, &p.ShortDescription, &p.FullDescription, &p.CoverImageURL, &p.TechStack, &p.Category, &p.Client, &p.Role, &p.Year, &p.RepoURL, &p.LiveURL, &p.Featured, &p.Published, &p.OrderIndex, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		return nil, err
	}
	images, err := db.getProjectImages(ctx, p.ID)
	if err != nil {
		return nil, err
	}
	p.Images = images
	return p, nil
}

func (db *DB) GetProjectByID(ctx context.Context, id uuid.UUID) (*domain.Project, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}
	p := &domain.Project{}
	query := `SELECT id, title, slug, COALESCE(short_description, ''), COALESCE(full_description, ''), COALESCE(cover_image_url, ''), tech_stack, COALESCE(category, ''), COALESCE(client, ''), COALESCE(role, ''), COALESCE(year, ''), COALESCE(repo_url, ''), COALESCE(live_url, ''), featured, published, order_index, created_at, updated_at FROM projects WHERE id = $1`
	err := db.Pool.QueryRow(ctx, query, id).Scan(&p.ID, &p.Title, &p.Slug, &p.ShortDescription, &p.FullDescription, &p.CoverImageURL, &p.TechStack, &p.Category, &p.Client, &p.Role, &p.Year, &p.RepoURL, &p.LiveURL, &p.Featured, &p.Published, &p.OrderIndex, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		return nil, err
	}
	images, err := db.getProjectImages(ctx, p.ID)
	if err != nil {
		return nil, err
	}
	p.Images = images
	return p, nil
}

func (db *DB) CreateProject(ctx context.Context, p *domain.Project) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	tx, err := db.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	query := `
		INSERT INTO projects (title, slug, short_description, full_description, cover_image_url, tech_stack, category, client, role, year, repo_url, live_url, featured, published, order_index) 
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
		RETURNING id, created_at, updated_at
	`
	if err := tx.QueryRow(ctx, query, p.Title, p.Slug, p.ShortDescription, p.FullDescription, p.CoverImageURL, p.TechStack, p.Category, p.Client, p.Role, p.Year, p.RepoURL, p.LiveURL, p.Featured, p.Published, p.OrderIndex).Scan(&p.ID, &p.CreatedAt, &p.UpdatedAt); err != nil {
		return err
	}

	savedImages, err := replaceProjectImagesTx(ctx, tx, p.ID, p.Images)
	if err != nil {
		return err
	}
	p.Images = savedImages

	return tx.Commit(ctx)
}

func (db *DB) UpdateProject(ctx context.Context, p *domain.Project) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	tx, err := db.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	query := `
		UPDATE projects SET
			title = $1,
			slug = $2,
			short_description = $3,
			full_description = $4,
			cover_image_url = $5,
			tech_stack = $6,
			category = $7,
			client = $8,
			role = $9,
			year = $10,
			repo_url = $11,
			live_url = $12,
			featured = $13,
			published = $14,
			order_index = $15,
			updated_at = NOW()
		WHERE id = $16
	`
	tag, err := tx.Exec(ctx, query, p.Title, p.Slug, p.ShortDescription, p.FullDescription, p.CoverImageURL, p.TechStack, p.Category, p.Client, p.Role, p.Year, p.RepoURL, p.LiveURL, p.Featured, p.Published, p.OrderIndex, p.ID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}

	if p.Images != nil {
		savedImages, err := replaceProjectImagesTx(ctx, tx, p.ID, p.Images)
		if err != nil {
			return err
		}
		p.Images = savedImages
	} else {
		images, err := db.getProjectImages(ctx, p.ID)
		if err == nil {
			p.Images = images
		}
	}

	return tx.Commit(ctx)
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
