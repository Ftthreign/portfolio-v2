package postgres

import (
	"context"

	"portfolio/backend/internal/domain"

	"github.com/google/uuid"
)

func (db *DB) GetSocialLinks(ctx context.Context) ([]domain.SocialLink, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}

	query := `
		SELECT id, platform, url, COALESCE(icon, ''), order_index
		FROM social_links
		ORDER BY order_index ASC, platform ASC
	`
	rows, err := db.Pool.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var links []domain.SocialLink
	for rows.Next() {
		var s domain.SocialLink
		if err := rows.Scan(&s.ID, &s.Platform, &s.URL, &s.Icon, &s.OrderIndex); err != nil {
			return nil, err
		}
		links = append(links, s)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	if links == nil {
		links = []domain.SocialLink{}
	}

	return links, nil
}

func (db *DB) GetSocialLinkByID(ctx context.Context, id uuid.UUID) (*domain.SocialLink, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}

	query := `
		SELECT id, platform, url, COALESCE(icon, ''), order_index
		FROM social_links
		WHERE id = $1
	`
	var s domain.SocialLink
	err := db.Pool.QueryRow(ctx, query, id).Scan(&s.ID, &s.Platform, &s.URL, &s.Icon, &s.OrderIndex)
	if err != nil {
		return nil, err
	}

	return &s, nil
}

func (db *DB) CreateSocialLink(ctx context.Context, link *domain.SocialLink) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	if link.ID == uuid.Nil {
		link.ID = uuid.New()
	}

	query := `
		INSERT INTO social_links (id, platform, url, icon, order_index)
		VALUES ($1, $2, $3, $4, $5)
	`
	_, err := db.Pool.Exec(ctx, query, link.ID, link.Platform, link.URL, link.Icon, link.OrderIndex)
	return err
}

func (db *DB) UpdateSocialLink(ctx context.Context, link *domain.SocialLink) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	query := `
		UPDATE social_links
		SET platform = $1, url = $2, icon = $3, order_index = $4
		WHERE id = $5
	`
	res, err := db.Pool.Exec(ctx, query, link.Platform, link.URL, link.Icon, link.OrderIndex, link.ID)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (db *DB) DeleteSocialLink(ctx context.Context, id uuid.UUID) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	query := `DELETE FROM social_links WHERE id = $1`
	res, err := db.Pool.Exec(ctx, query, id)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}
