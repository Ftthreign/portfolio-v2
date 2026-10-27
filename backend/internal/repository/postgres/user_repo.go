package postgres

import (
	"context"

	"portfolio/backend/internal/domain"
)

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
