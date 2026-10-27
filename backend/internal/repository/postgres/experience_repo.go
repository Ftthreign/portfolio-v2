package postgres

import (
	"context"

	"portfolio/backend/internal/domain"

	"github.com/google/uuid"
)

func (db *DB) GetExperiences(ctx context.Context, limit, offset int) ([]domain.Experience, int, error) {
	if db.Pool == nil {
		return nil, 0, ErrDatabaseUnavailable
	}

	var total int
	countQuery := `SELECT COUNT(*) FROM experiences`
	if err := db.Pool.QueryRow(ctx, countQuery).Scan(&total); err != nil {
		return nil, 0, err
	}

	query := `
		SELECT 
			id, company, role, COALESCE(description, ''), 
			start_date, end_date, COALESCE(logo_url, ''), COALESCE(company_url, ''), 
			COALESCE(tech_stack, '{}'), order_index 
		FROM experiences 
		ORDER BY order_index ASC, start_date DESC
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

	var list []domain.Experience
	for rows.Next() {
		var e domain.Experience
		err := rows.Scan(
			&e.ID,
			&e.Company,
			&e.Role,
			&e.Description,
			&e.StartDate,
			&e.EndDate,
			&e.LogoURL,
			&e.CompanyURL,
			&e.TechStack,
			&e.OrderIndex,
		)
		if err != nil {
			return nil, 0, err
		}
		list = append(list, e)
	}

	if list == nil {
		list = []domain.Experience{}
	}

	return list, total, nil
}

// GetExperienceByID retrieves a single experience by ID.
func (db *DB) GetExperienceByID(ctx context.Context, id uuid.UUID) (*domain.Experience, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}

	e := &domain.Experience{}
	query := `
		SELECT 
			id, company, role, COALESCE(description, ''), 
			start_date, end_date, COALESCE(logo_url, ''), COALESCE(company_url, ''), 
			COALESCE(tech_stack, '{}'), order_index 
		FROM experiences 
		WHERE id = $1
	`

	err := db.Pool.QueryRow(ctx, query, id).Scan(
		&e.ID,
		&e.Company,
		&e.Role,
		&e.Description,
		&e.StartDate,
		&e.EndDate,
		&e.LogoURL,
		&e.CompanyURL,
		&e.TechStack,
		&e.OrderIndex,
	)
	if err != nil {
		return nil, err
	}

	return e, nil
}

// CreateExperience inserts a new experience record.
func (db *DB) CreateExperience(ctx context.Context, exp *domain.Experience) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	query := `
		INSERT INTO experiences (company, role, description, start_date, end_date, logo_url, company_url, tech_stack, order_index)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING id
	`

	return db.Pool.QueryRow(
		ctx,
		query,
		exp.Company,
		exp.Role,
		exp.Description,
		exp.StartDate,
		exp.EndDate,
		exp.LogoURL,
		exp.CompanyURL,
		exp.TechStack,
		exp.OrderIndex,
	).Scan(&exp.ID)
}

// UpdateExperience updates an existing experience record by ID.
func (db *DB) UpdateExperience(ctx context.Context, exp *domain.Experience) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	query := `
		UPDATE experiences SET
			company = $1,
			role = $2,
			description = $3,
			start_date = $4,
			end_date = $5,
			logo_url = $6,
			company_url = $7,
			tech_stack = $8,
			order_index = $9
		WHERE id = $10
	`

	tag, err := db.Pool.Exec(
		ctx,
		query,
		exp.Company,
		exp.Role,
		exp.Description,
		exp.StartDate,
		exp.EndDate,
		exp.LogoURL,
		exp.CompanyURL,
		exp.TechStack,
		exp.OrderIndex,
		exp.ID,
	)
	if err != nil {
		return err
	}

	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}

	return nil
}

// DeleteExperience removes an experience record by ID.
func (db *DB) DeleteExperience(ctx context.Context, id uuid.UUID) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	tag, err := db.Pool.Exec(ctx, `DELETE FROM experiences WHERE id = $1`, id)
	if err != nil {
		return err
	}

	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}

	return nil
}
