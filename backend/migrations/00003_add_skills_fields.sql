-- 00003_add_skills_fields.sql
-- Add tag and description fields to skills table
ALTER TABLE skills ADD COLUMN IF NOT EXISTS tag TEXT;
ALTER TABLE skills ADD COLUMN IF NOT EXISTS description TEXT;

-- Indexes for skill categories and skills
CREATE INDEX IF NOT EXISTS idx_skill_categories_order ON skill_categories(order_index ASC);
CREATE INDEX IF NOT EXISTS idx_skills_category_order ON skills(category_id, order_index ASC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_skills_category_name ON skills(category_id, name);
