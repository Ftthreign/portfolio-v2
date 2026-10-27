package postgres

import (
	"portfolio/backend/internal/domain"
)

var (
	_ domain.Repository        = (*DB)(nil)
	_ domain.UserRepository    = (*DB)(nil)
	_ domain.ProfileRepository = (*DB)(nil)
	_ domain.ProjectRepository = (*DB)(nil)
	_ domain.BlogRepository    = (*DB)(nil)
	_ domain.ContactRepository = (*DB)(nil)
	_ domain.SkillRepository      = (*DB)(nil)
	_ domain.ExperienceRepository = (*DB)(nil)
	_ domain.SocialLinkRepository = (*DB)(nil)
	_ domain.CertificateRepository = (*DB)(nil)
)
