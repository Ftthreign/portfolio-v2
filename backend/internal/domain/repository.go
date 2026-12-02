package domain

import (
	"context"

	"github.com/google/uuid"
)

type UserRepository interface {
	CountUsers(ctx context.Context) (int, error)
	GetUserByID(ctx context.Context, id uuid.UUID) (*User, error)
	GetUserByEmail(ctx context.Context, email string) (*User, error)
	CreateUser(ctx context.Context, email, passwordHash string) (*User, error)
	UpdateUserPassword(ctx context.Context, id uuid.UUID, passwordHash string) error
}

type ProfileRepository interface {
	GetProfile(ctx context.Context) (*Profile, error)
	UpsertProfile(ctx context.Context, p *Profile) error
}

type ProjectRepository interface {
	GetProjects(ctx context.Context, publishedOnly bool, limit, offset int) ([]Project, int, error)
	GetProjectBySlug(ctx context.Context, slug string) (*Project, error)
	GetProjectByID(ctx context.Context, id uuid.UUID) (*Project, error)
	CreateProject(ctx context.Context, p *Project) error
	UpdateProject(ctx context.Context, p *Project) error
	DeleteProject(ctx context.Context, id uuid.UUID) error
}

type BlogRepository interface {
	GetBlogPosts(ctx context.Context, publishedOnly bool, limit, offset int) ([]BlogPost, int, error)
	GetBlogPostBySlug(ctx context.Context, slug string) (*BlogPost, error)
	GetBlogPostByID(ctx context.Context, id uuid.UUID) (*BlogPost, error)
	CreateBlogPost(ctx context.Context, b *BlogPost) error
	UpdateBlogPost(ctx context.Context, b *BlogPost) error
	DeleteBlogPost(ctx context.Context, id uuid.UUID) error
}

type ContactRepository interface {
	SaveContactMessage(ctx context.Context, msg *ContactMessage) error
	GetContactMessages(ctx context.Context) ([]ContactMessage, error)
	GetContactMessageByID(ctx context.Context, id uuid.UUID) (*ContactMessage, error)
	MarkContactMessageAsRead(ctx context.Context, id uuid.UUID) error
	DeleteContactMessage(ctx context.Context, id uuid.UUID) error
}

type SkillRepository interface {
	GetSkillCategoriesWithSkills(ctx context.Context) ([]SkillCategory, error)
	GetSkillCategories(ctx context.Context) ([]SkillCategory, error)
	GetSkillCategoryByID(ctx context.Context, id uuid.UUID) (*SkillCategory, error)
	CreateSkillCategory(ctx context.Context, c *SkillCategory) error
	UpdateSkillCategory(ctx context.Context, c *SkillCategory) error
	DeleteSkillCategory(ctx context.Context, id uuid.UUID) error
	GetSkills(ctx context.Context, categoryID *uuid.UUID) ([]Skill, error)
	GetSkillByID(ctx context.Context, id uuid.UUID) (*Skill, error)
	CreateSkill(ctx context.Context, s *Skill) error
	UpdateSkill(ctx context.Context, s *Skill) error
	DeleteSkill(ctx context.Context, id uuid.UUID) error
}

type ExperienceRepository interface {
	GetExperiences(ctx context.Context, limit, offset int) ([]Experience, int, error)
	GetExperienceByID(ctx context.Context, id uuid.UUID) (*Experience, error)
	CreateExperience(ctx context.Context, exp *Experience) error
	UpdateExperience(ctx context.Context, exp *Experience) error
	DeleteExperience(ctx context.Context, id uuid.UUID) error
}

type SocialLinkRepository interface {
	GetSocialLinks(ctx context.Context) ([]SocialLink, error)
	GetSocialLinkByID(ctx context.Context, id uuid.UUID) (*SocialLink, error)
	CreateSocialLink(ctx context.Context, link *SocialLink) error
	UpdateSocialLink(ctx context.Context, link *SocialLink) error
	DeleteSocialLink(ctx context.Context, id uuid.UUID) error
}

type CertificateRepository interface {
	GetCertificates(ctx context.Context, limit, offset int) ([]Certificate, int, error)
	GetCertificateByID(ctx context.Context, id uuid.UUID) (*Certificate, error)
	CreateCertificate(ctx context.Context, cert *Certificate) error
	UpdateCertificate(ctx context.Context, cert *Certificate) error
	DeleteCertificate(ctx context.Context, id uuid.UUID) error
}

type Repository interface {
	UserRepository
	ProfileRepository
	ProjectRepository
	BlogRepository
	ContactRepository
	SkillRepository
	ExperienceRepository
	SocialLinkRepository
	CertificateRepository
}

