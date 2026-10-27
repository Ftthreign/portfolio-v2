-- 00005_add_experiences_index.sql
CREATE INDEX IF NOT EXISTS idx_experiences_order ON experiences(order_index ASC, start_date DESC);
