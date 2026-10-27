package postgres

import (
	"context"

	"portfolio/backend/internal/domain"

	"github.com/google/uuid"
)

func (db *DB) GetSkillCategoriesWithSkills(ctx context.Context) ([]domain.SkillCategory, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}

	catQuery := `SELECT id, name, order_index FROM skill_categories ORDER BY order_index ASC, name ASC`
	catRows, err := db.Pool.Query(ctx, catQuery)
	if err != nil {
		return nil, err
	}
	defer catRows.Close()

	var categories []domain.SkillCategory
	catIndexMap := make(map[uuid.UUID]int)

	for catRows.Next() {
		var c domain.SkillCategory
		if err := catRows.Scan(&c.ID, &c.Name, &c.OrderIndex); err != nil {
			return nil, err
		}
		c.Skills = []domain.Skill{}
		catIndexMap[c.ID] = len(categories)
		categories = append(categories, c)
	}

	if len(categories) == 0 {
		return []domain.SkillCategory{}, nil
	}

	skillQuery := `
		SELECT id, category_id, name, proficiency, COALESCE(tag, ''), COALESCE(icon_url, ''), COALESCE(description, ''), order_index 
		FROM skills 
		ORDER BY order_index ASC, name ASC
	`
	skillRows, err := db.Pool.Query(ctx, skillQuery)
	if err != nil {
		return nil, err
	}
	defer skillRows.Close()

	for skillRows.Next() {
		var s domain.Skill
		if err := skillRows.Scan(&s.ID, &s.CategoryID, &s.Name, &s.Proficiency, &s.Tag, &s.IconURL, &s.Description, &s.OrderIndex); err != nil {
			return nil, err
		}
		if s.CategoryID != nil {
			if idx, ok := catIndexMap[*s.CategoryID]; ok {
				categories[idx].Skills = append(categories[idx].Skills, s)
			}
		}
	}

	return categories, nil
}

// GetSkillCategories retrieves all skill categories sorted by order_index.
func (db *DB) GetSkillCategories(ctx context.Context) ([]domain.SkillCategory, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}

	query := `SELECT id, name, order_index FROM skill_categories ORDER BY order_index ASC, name ASC`
	rows, err := db.Pool.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var categories []domain.SkillCategory
	for rows.Next() {
		var c domain.SkillCategory
		if err := rows.Scan(&c.ID, &c.Name, &c.OrderIndex); err != nil {
			return nil, err
		}
		c.Skills = []domain.Skill{}
		categories = append(categories, c)
	}
	return categories, nil
}

// GetSkillCategoryByID retrieves a single skill category by its ID.
func (db *DB) GetSkillCategoryByID(ctx context.Context, id uuid.UUID) (*domain.SkillCategory, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}

	c := &domain.SkillCategory{Skills: []domain.Skill{}}
	query := `SELECT id, name, order_index FROM skill_categories WHERE id = $1`
	err := db.Pool.QueryRow(ctx, query, id).Scan(&c.ID, &c.Name, &c.OrderIndex)
	if err != nil {
		return nil, err
	}
	return c, nil
}

// CreateSkillCategory inserts a new skill category.
func (db *DB) CreateSkillCategory(ctx context.Context, c *domain.SkillCategory) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	query := `INSERT INTO skill_categories (name, order_index) VALUES ($1, $2) RETURNING id`
	return db.Pool.QueryRow(ctx, query, c.Name, c.OrderIndex).Scan(&c.ID)
}

// UpdateSkillCategory updates an existing skill category by ID.
func (db *DB) UpdateSkillCategory(ctx context.Context, c *domain.SkillCategory) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	query := `UPDATE skill_categories SET name = $1, order_index = $2 WHERE id = $3`
	tag, err := db.Pool.Exec(ctx, query, c.Name, c.OrderIndex, c.ID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

// DeleteSkillCategory deletes a skill category by ID.
func (db *DB) DeleteSkillCategory(ctx context.Context, id uuid.UUID) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	tag, err := db.Pool.Exec(ctx, `DELETE FROM skill_categories WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

// GetSkills retrieves all skills, optionally filtered by categoryID.
func (db *DB) GetSkills(ctx context.Context, categoryID *uuid.UUID) ([]domain.Skill, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}

	query := `
		SELECT id, category_id, name, proficiency, COALESCE(tag, ''), COALESCE(icon_url, ''), COALESCE(description, ''), order_index 
		FROM skills
	`
	var args []interface{}
	if categoryID != nil {
		query += ` WHERE category_id = $1`
		args = append(args, *categoryID)
	}
	query += ` ORDER BY order_index ASC, name ASC`

	rows, err := db.Pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var skills []domain.Skill
	for rows.Next() {
		var s domain.Skill
		if err := rows.Scan(&s.ID, &s.CategoryID, &s.Name, &s.Proficiency, &s.Tag, &s.IconURL, &s.Description, &s.OrderIndex); err != nil {
			return nil, err
		}
		skills = append(skills, s)
	}
	return skills, nil
}

// GetSkillByID retrieves a single skill by ID.
func (db *DB) GetSkillByID(ctx context.Context, id uuid.UUID) (*domain.Skill, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}

	s := &domain.Skill{}
	query := `
		SELECT id, category_id, name, proficiency, COALESCE(tag, ''), COALESCE(icon_url, ''), COALESCE(description, ''), order_index 
		FROM skills 
		WHERE id = $1
	`
	err := db.Pool.QueryRow(ctx, query, id).Scan(&s.ID, &s.CategoryID, &s.Name, &s.Proficiency, &s.Tag, &s.IconURL, &s.Description, &s.OrderIndex)
	if err != nil {
		return nil, err
	}
	return s, nil
}

// CreateSkill inserts a new skill record.
func (db *DB) CreateSkill(ctx context.Context, s *domain.Skill) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	query := `
		INSERT INTO skills (category_id, name, proficiency, tag, icon_url, description, order_index) 
		VALUES ($1, $2, $3, $4, $5, $6, $7) 
		RETURNING id
	`
	return db.Pool.QueryRow(ctx, query, s.CategoryID, s.Name, s.Proficiency, s.Tag, s.IconURL, s.Description, s.OrderIndex).Scan(&s.ID)
}

// UpdateSkill updates an existing skill by ID.
func (db *DB) UpdateSkill(ctx context.Context, s *domain.Skill) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	query := `
		UPDATE skills SET
			category_id = $1,
			name = $2,
			proficiency = $3,
			tag = $4,
			icon_url = $5,
			description = $6,
			order_index = $7
		WHERE id = $8
	`
	tag, err := db.Pool.Exec(ctx, query, s.CategoryID, s.Name, s.Proficiency, s.Tag, s.IconURL, s.Description, s.OrderIndex, s.ID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

// DeleteSkill deletes a skill by ID.
func (db *DB) DeleteSkill(ctx context.Context, id uuid.UUID) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}

	tag, err := db.Pool.Exec(ctx, `DELETE FROM skills WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}
