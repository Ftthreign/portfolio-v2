package postgres

import (
	"context"

	"github.com/google/uuid"
	"portfolio/backend/internal/domain"
)

// CountUsers returns the total number of registered users.
func (db *DB) CountUsers(ctx context.Context) (int, error) {
	if db.Pool == nil {
		return 0, ErrDatabaseUnavailable
	}
	var count int
	if err := db.Pool.QueryRow(ctx, `SELECT COUNT(*) FROM users`).Scan(&count); err != nil {
		return 0, err
	}
	return count, nil
}

// GetUserByID retrieves a user by their UUID.
func (db *DB) GetUserByID(ctx context.Context, id uuid.UUID) (*domain.User, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}
	user := &domain.User{}
	query := `SELECT id, email, password_hash, created_at FROM users WHERE id = $1`
	err := db.Pool.QueryRow(ctx, query, id).Scan(&user.ID, &user.Email, &user.PasswordHash, &user.CreatedAt)
	if err != nil {
		return nil, err
	}
	return user, nil
}

// GetUserByEmail retrieves a user by their email address.
func (db *DB) GetUserByEmail(ctx context.Context, email string) (*domain.User, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}
	user := &domain.User{}
	query := `SELECT id, email, password_hash, created_at FROM users WHERE email = $1`
	err := db.Pool.QueryRow(ctx, query, email).Scan(&user.ID, &user.Email, &user.PasswordHash, &user.CreatedAt)
	if err != nil {
		return nil, err
	}
	return user, nil
}

// CreateUser inserts a new user record.
func (db *DB) CreateUser(ctx context.Context, email, passwordHash string) (*domain.User, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}
	user := &domain.User{}
	query := `INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, password_hash, created_at`
	err := db.Pool.QueryRow(ctx, query, email, passwordHash).Scan(&user.ID, &user.Email, &user.PasswordHash, &user.CreatedAt)
	if err != nil {
		return nil, err
	}
	return user, nil
}

// UpdateUserPassword updates the bcrypt password hash for an existing user.
func (db *DB) UpdateUserPassword(ctx context.Context, id uuid.UUID, passwordHash string) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	_, err := db.Pool.Exec(ctx, `UPDATE users SET password_hash = $1 WHERE id = $2`, passwordHash, id)
	return err
}
