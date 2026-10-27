package postgres

import (
	"context"

	"portfolio/backend/internal/domain"

	"github.com/google/uuid"
)

func (db *DB) SaveContactMessage(ctx context.Context, msg *domain.ContactMessage) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	query := `INSERT INTO contact_messages (name, email, subject, message) VALUES ($1, $2, $3, $4)`
	_, err := db.Pool.Exec(ctx, query, msg.Name, msg.Email, msg.Subject, msg.Message)
	return err
}

func (db *DB) GetContactMessages(ctx context.Context) ([]domain.ContactMessage, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}
	query := `SELECT id, name, email, COALESCE(subject, ''), message, read, created_at FROM contact_messages ORDER BY created_at DESC`
	rows, err := db.Pool.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []domain.ContactMessage
	for rows.Next() {
		var m domain.ContactMessage
		err := rows.Scan(&m.ID, &m.Name, &m.Email, &m.Subject, &m.Message, &m.Read, &m.CreatedAt)
		if err != nil {
			return nil, err
		}
		list = append(list, m)
	}
	return list, nil
}

func (db *DB) GetContactMessageByID(ctx context.Context, id uuid.UUID) (*domain.ContactMessage, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}
	m := &domain.ContactMessage{}
	query := `SELECT id, name, email, COALESCE(subject, ''), message, read, created_at FROM contact_messages WHERE id = $1`
	err := db.Pool.QueryRow(ctx, query, id).Scan(&m.ID, &m.Name, &m.Email, &m.Subject, &m.Message, &m.Read, &m.CreatedAt)
	if err != nil {
		return nil, err
	}
	return m, nil
}

func (db *DB) MarkContactMessageAsRead(ctx context.Context, id uuid.UUID) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	query := `UPDATE contact_messages SET read = true WHERE id = $1`
	tag, err := db.Pool.Exec(ctx, query, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (db *DB) DeleteContactMessage(ctx context.Context, id uuid.UUID) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	tag, err := db.Pool.Exec(ctx, `DELETE FROM contact_messages WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}
