package domain

import (
	"context"

	"github.com/google/uuid"
)

type UserRepository interface {
	GetUserByEmail(ctx context.Context, email string) (*User, error)
	CreateUser(ctx context.Context, email, passwordHash string) (*User, error)
}

type ProfileRepository interface {
	GetProfile(ctx context.Context) (*Profile, error)
	UpsertProfile(ctx context.Context, p *Profile) error
}

type ProjectRepository interface {
	GetProjects(ctx context.Context, publishedOnly bool) ([]Project, error)
	GetProjectBySlug(ctx context.Context, slug string) (*Project, error)
	CreateProject(ctx context.Context, p *Project) error
	UpdateProject(ctx context.Context, p *Project) error
	DeleteProject(ctx context.Context, id uuid.UUID) error
}

type BlogRepository interface {
	GetBlogPosts(ctx context.Context, publishedOnly bool) ([]BlogPost, error)
	GetBlogPostBySlug(ctx context.Context, slug string) (*BlogPost, error)
	CreateBlogPost(ctx context.Context, b *BlogPost) error
	UpdateBlogPost(ctx context.Context, b *BlogPost) error
	DeleteBlogPost(ctx context.Context, id uuid.UUID) error
}

type ContactRepository interface {
	SaveContactMessage(ctx context.Context, msg *ContactMessage) error
	GetContactMessages(ctx context.Context) ([]ContactMessage, error)
	MarkContactMessageAsRead(ctx context.Context, id uuid.UUID) error
}

type SkillRepository interface {
	GetSkillCategoriesWithSkills(ctx context.Context) ([]SkillCategory, error)
}

type Repository interface {
	UserRepository
	ProfileRepository
	ProjectRepository
	BlogRepository
	ContactRepository
	SkillRepository
}

