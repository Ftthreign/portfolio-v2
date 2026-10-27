package postgres

import (
	"context"
	"time"

	"portfolio/backend/internal/domain"

	"github.com/google/uuid"
)

func (db *DB) GetCertificates(ctx context.Context, limit, offset int) ([]domain.Certificate, int, error) {
	if db.Pool == nil {
		return nil, 0, ErrDatabaseUnavailable
	}

	var total int
	countQuery := `SELECT COUNT(*) FROM certificates`
	if err := db.Pool.QueryRow(ctx, countQuery).Scan(&total); err != nil {
		return nil, 0, err
	}

	query := `
		SELECT id, title, issuer, issue_date, expiry_date,
		       COALESCE(credential_id, ''), COALESCE(credential_url, ''),
		       COALESCE(image_url, ''), COALESCE(skills, '{}'),
		       order_index, created_at, updated_at
		FROM certificates
		ORDER BY order_index ASC, issue_date DESC
	`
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

	var certs []domain.Certificate
	for rows.Next() {
		var c domain.Certificate
		if err := rows.Scan(
			&c.ID, &c.Title, &c.Issuer, &c.IssueDate, &c.ExpiryDate,
			&c.CredentialID, &c.CredentialURL, &c.ImageURL, &c.Skills,
			&c.OrderIndex, &c.CreatedAt, &c.UpdatedAt,
		); err != nil {
			return nil, 0, err
		}
		certs = append(certs, c)
	}

	if err := rows.Err(); err != nil {
		return nil, 0, err
	}

	if certs == nil {
		certs = []domain.Certificate{}
	}

	return certs, total, nil
}

func (db *DB) GetCertificateByID(ctx context.Context, id uuid.UUID) (*domain.Certificate, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}

	query := `
		SELECT id, title, issuer, issue_date, expiry_date,
		       COALESCE(credential_id, ''), COALESCE(credential_url, ''),
		       COALESCE(image_url, ''), COALESCE(skills, '{}'),
		       order_index, created_at, updated_at
		FROM certificates
		WHERE id = $1
	`
	var c domain.Certificate
	err := db.Pool.QueryRow(ctx, query, id).Scan(
		&c.ID, &c.Title, &c.Issuer, &c.IssueDate, &c.ExpiryDate,
		&c.CredentialID, &c.CredentialURL, &c.ImageURL, &c.Skills,
		&c.OrderIndex, &c.CreatedAt, &c.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}

	return &c, nil
}

func (db *DB) CreateCertificate(ctx context.Context, cert *domain.Certificate) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	if cert.ID == uuid.Nil {
		cert.ID = uuid.New()
	}
	now := time.Now()
	cert.CreatedAt = now
	cert.UpdatedAt = now

	query := `
		INSERT INTO certificates (
			id, title, issuer, issue_date, expiry_date,
			credential_id, credential_url, image_url, skills,
			order_index, created_at, updated_at
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
	`
	_, err := db.Pool.Exec(
		ctx, query,
		cert.ID, cert.Title, cert.Issuer, cert.IssueDate, cert.ExpiryDate,
		cert.CredentialID, cert.CredentialURL, cert.ImageURL, cert.Skills,
		cert.OrderIndex, cert.CreatedAt, cert.UpdatedAt,
	)
	return err
}

func (db *DB) UpdateCertificate(ctx context.Context, cert *domain.Certificate) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	cert.UpdatedAt = time.Now()
	query := `
		UPDATE certificates
		SET title = $1, issuer = $2, issue_date = $3, expiry_date = $4,
		    credential_id = $5, credential_url = $6, image_url = $7,
		    skills = $8, order_index = $9, updated_at = $10
		WHERE id = $11
	`
	res, err := db.Pool.Exec(
		ctx, query,
		cert.Title, cert.Issuer, cert.IssueDate, cert.ExpiryDate,
		cert.CredentialID, cert.CredentialURL, cert.ImageURL,
		cert.Skills, cert.OrderIndex, cert.UpdatedAt, cert.ID,
	)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (db *DB) DeleteCertificate(ctx context.Context, id uuid.UUID) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	query := `DELETE FROM certificates WHERE id = $1`
	res, err := db.Pool.Exec(ctx, query, id)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}
