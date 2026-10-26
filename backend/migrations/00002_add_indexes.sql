-- 00002_add_indexes.sql
-- Indexes for projects lookup and ordering
CREATE INDEX IF NOT EXISTS idx_projects_slug ON projects(slug);
CREATE INDEX IF NOT EXISTS idx_projects_published_order ON projects(published, order_index ASC, created_at DESC);

-- Indexes for blog posts lookup and date ordering
CREATE INDEX IF NOT EXISTS idx_blog_posts_slug ON blog_posts(slug);
CREATE INDEX IF NOT EXISTS idx_blog_posts_published_date ON blog_posts(published, published_at DESC, created_at DESC);

-- Indexes for contact messages sorting & status
CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON contact_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_messages_read ON contact_messages(read);
