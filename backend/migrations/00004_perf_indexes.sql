-- 00004_perf_indexes.sql

CREATE INDEX IF NOT EXISTS idx_projects_order ON projects(order_index ASC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_blog_posts_created ON blog_posts(published, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_skill_categories_order_name ON skill_categories(order_index ASC, name ASC);
CREATE INDEX IF NOT EXISTS idx_skills_order_name ON skills(order_index ASC, name ASC);
