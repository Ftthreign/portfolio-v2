package postgres

import (
	"context"

	"portfolio/backend/internal/domain"

	"github.com/google/uuid"
)

func (db *DB) GetBlogPosts(ctx context.Context, publishedOnly bool, limit, offset int) ([]domain.BlogPost, int, error) {
	if db.Pool == nil {
		return nil, 0, ErrDatabaseUnavailable
	}

	countQuery := `SELECT COUNT(*) FROM blog_posts`
	if publishedOnly {
		countQuery += ` WHERE published = true`
	}
	var total int
	if err := db.Pool.QueryRow(ctx, countQuery).Scan(&total); err != nil {
		return nil, 0, err
	}

	query := `SELECT id, title, slug, COALESCE(excerpt, ''), COALESCE(cover_image_url, ''), tags, published, published_at, reading_time_minutes, COALESCE(seo_title, ''), COALESCE(seo_description, ''), created_at, updated_at FROM blog_posts`
	if publishedOnly {
		query += ` WHERE published = true`
	}
	query += ` ORDER BY created_at DESC`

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

	var posts []domain.BlogPost
	for rows.Next() {
		var b domain.BlogPost
		err := rows.Scan(&b.ID, &b.Title, &b.Slug, &b.Excerpt, &b.CoverImageURL, &b.Tags, &b.Published, &b.PublishedAt, &b.ReadingTimeMinutes, &b.SEOTitle, &b.SEODescription, &b.CreatedAt, &b.UpdatedAt)
		if err != nil {
			return nil, 0, err
		}
		posts = append(posts, b)
	}
	if posts == nil {
		posts = []domain.BlogPost{}
	}
	return posts, total, nil
}

func (db *DB) GetBlogPostBySlug(ctx context.Context, slug string) (*domain.BlogPost, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}
	b := &domain.BlogPost{}
	query := `SELECT id, title, slug, COALESCE(excerpt, ''), content, COALESCE(cover_image_url, ''), tags, published, published_at, reading_time_minutes, COALESCE(seo_title, ''), COALESCE(seo_description, ''), created_at, updated_at FROM blog_posts WHERE slug = $1`
	err := db.Pool.QueryRow(ctx, query, slug).Scan(&b.ID, &b.Title, &b.Slug, &b.Excerpt, &b.Content, &b.CoverImageURL, &b.Tags, &b.Published, &b.PublishedAt, &b.ReadingTimeMinutes, &b.SEOTitle, &b.SEODescription, &b.CreatedAt, &b.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return b, nil
}

func (db *DB) GetBlogPostByID(ctx context.Context, id uuid.UUID) (*domain.BlogPost, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}
	b := &domain.BlogPost{}
	query := `SELECT id, title, slug, COALESCE(excerpt, ''), content, COALESCE(cover_image_url, ''), tags, published, published_at, reading_time_minutes, COALESCE(seo_title, ''), COALESCE(seo_description, ''), created_at, updated_at FROM blog_posts WHERE id = $1`
	err := db.Pool.QueryRow(ctx, query, id).Scan(&b.ID, &b.Title, &b.Slug, &b.Excerpt, &b.Content, &b.CoverImageURL, &b.Tags, &b.Published, &b.PublishedAt, &b.ReadingTimeMinutes, &b.SEOTitle, &b.SEODescription, &b.CreatedAt, &b.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return b, nil
}

func (db *DB) CreateBlogPost(ctx context.Context, b *domain.BlogPost) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	query := `
		INSERT INTO blog_posts (title, slug, excerpt, content, cover_image_url, tags, published, reading_time_minutes, seo_title, seo_description) 
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
		RETURNING id, created_at, updated_at
	`
	return db.Pool.QueryRow(ctx, query, b.Title, b.Slug, b.Excerpt, b.Content, b.CoverImageURL, b.Tags, b.Published, b.ReadingTimeMinutes, b.SEOTitle, b.SEODescription).Scan(&b.ID, &b.CreatedAt, &b.UpdatedAt)
}

func (db *DB) UpdateBlogPost(ctx context.Context, b *domain.BlogPost) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	query := `
		UPDATE blog_posts SET
			title = $1,
			slug = $2,
			excerpt = $3,
			content = $4,
			cover_image_url = $5,
			tags = $6,
			published = $7,
			reading_time_minutes = $8,
			seo_title = $9,
			seo_description = $10,
			updated_at = NOW()
		WHERE id = $11
	`
	tag, err := db.Pool.Exec(ctx, query, b.Title, b.Slug, b.Excerpt, b.Content, b.CoverImageURL, b.Tags, b.Published, b.ReadingTimeMinutes, b.SEOTitle, b.SEODescription, b.ID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (db *DB) DeleteBlogPost(ctx context.Context, id uuid.UUID) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	tag, err := db.Pool.Exec(ctx, `DELETE FROM blog_posts WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}
