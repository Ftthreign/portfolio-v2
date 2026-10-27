package postgres

import (
	"context"

	"portfolio/backend/internal/domain"
)

const ProfileSingletonID = "00000000-0000-0000-0000-000000000001"

func (db *DB) GetProfile(ctx context.Context) (*domain.Profile, error) {
	if db.Pool == nil {
		return nil, ErrDatabaseUnavailable
	}
	p := &domain.Profile{}
	query := `SELECT id, name, tagline, bio, COALESCE(avatar_url, ''), COALESCE(resume_url, ''), COALESCE(email, ''), COALESCE(location, ''), updated_at FROM profile ORDER BY (id = '00000000-0000-0000-0000-000000000001') DESC, updated_at DESC LIMIT 1`
	err := db.Pool.QueryRow(ctx, query).Scan(&p.ID, &p.Name, &p.Tagline, &p.Bio, &p.AvatarURL, &p.ResumeURL, &p.Email, &p.Location, &p.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return p, nil
}

// UpsertProfile inserts or updates the singleton profile.
func (db *DB) UpsertProfile(ctx context.Context, p *domain.Profile) error {
	if db.Pool == nil {
		return ErrDatabaseUnavailable
	}
	query := `
		INSERT INTO profile (id, name, tagline, bio, avatar_url, resume_url, email, location, updated_at)
		VALUES ('00000000-0000-0000-0000-000000000001', $1, $2, $3, $4, $5, $6, $7, NOW())
		ON CONFLICT (id) DO UPDATE SET
			name = EXCLUDED.name,
			tagline = EXCLUDED.tagline,
			bio = EXCLUDED.bio,
			avatar_url = EXCLUDED.avatar_url,
			resume_url = EXCLUDED.resume_url,
			email = EXCLUDED.email,
			location = EXCLUDED.location,
			updated_at = NOW()
	`
	_, err := db.Pool.Exec(ctx, query, p.Name, p.Tagline, p.Bio, p.AvatarURL, p.ResumeURL, p.Email, p.Location)
	return err
}
