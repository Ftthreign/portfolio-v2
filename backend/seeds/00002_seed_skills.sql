-- 00002_seed_skills.sql
-- Seed Skill Categories: Programming Languages, Infrastructure, Database, Tools
INSERT INTO skill_categories (id, name, order_index)
VALUES 
    ('c0000000-0000-0000-0000-000000000001', 'Programming Languages', 1),
    ('c0000000-0000-0000-0000-000000000002', 'Infrastructure', 2),
    ('c0000000-0000-0000-0000-000000000003', 'Database', 3),
    ('c0000000-0000-0000-0000-000000000004', 'Tools', 4)
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    order_index = EXCLUDED.order_index;

-- Clean existing skills for these categories to avoid orphaned/mixed skills
DELETE FROM skills WHERE category_id IN (
    'c0000000-0000-0000-0000-000000000001',
    'c0000000-0000-0000-0000-000000000002',
    'c0000000-0000-0000-0000-000000000003',
    'c0000000-0000-0000-0000-000000000004'
);

-- Seed Skills for Category 1: Programming Languages
INSERT INTO skills (category_id, name, proficiency, tag, icon_url, description, order_index)
VALUES
    ('c0000000-0000-0000-0000-000000000001', 'TypeScript', 95, 'Expert', 'https://cdn.simpleicons.org/typescript/3178C6', 'Primary language for type-safe fullstack and web architecture', 1),
    ('c0000000-0000-0000-0000-000000000001', 'Go (Golang)', 88, 'Advanced', 'https://cdn.simpleicons.org/go/00ADD8', 'High-concurrency microservices, Chi routing, and robust REST APIs', 2),
    ('c0000000-0000-0000-0000-000000000001', 'JavaScript (ESNext)', 94, 'Expert', 'https://cdn.simpleicons.org/javascript/F7DF1E', 'Modern asynchronous programming, DOM APIs, and Node/Bun runtimes', 3),
    ('c0000000-0000-0000-0000-000000000001', 'SQL', 90, 'Expert', 'https://cdn.simpleicons.org/postgresql/4169E1', 'Complex relational queries, indexing, CTEs, and schema transactions', 4),
    ('c0000000-0000-0000-0000-000000000001', 'HTML5 & CSS3', 96, 'Expert', 'https://cdn.simpleicons.org/html5/E34F26', 'Semantic web structure, fluid layouts, and accessibility standards', 5);

-- Seed Skills for Category 2: Infrastructure
INSERT INTO skills (category_id, name, proficiency, tag, icon_url, description, order_index)
VALUES
    ('c0000000-0000-0000-0000-000000000002', 'Docker', 84, 'Advanced', 'https://cdn.simpleicons.org/docker/2496ED', 'Multi-stage container packaging, Compose networks, and orchestration', 1),
    ('c0000000-0000-0000-0000-000000000002', 'Cloudflare R2', 86, 'Advanced', 'https://cdn.simpleicons.org/cloudflare/F38020', 'S3-compatible global edge object storage for assets and user uploads', 2),
    ('c0000000-0000-0000-0000-000000000002', 'Linux & VPS', 85, 'Advanced', 'https://cdn.simpleicons.org/linux/FCC624', 'Debian/Ubuntu system administration, service security, and SSH workflows', 3),
    ('c0000000-0000-0000-0000-000000000002', 'Caddy & Nginx', 82, 'Proficient', 'https://cdn.simpleicons.org/caddy/1F88C0', 'Reverse proxying, automated Let''s Encrypt SSL, and header security', 4),
    ('c0000000-0000-0000-0000-000000000002', 'GitHub Actions (CI/CD)', 85, 'Advanced', 'https://cdn.simpleicons.org/githubactions/2088FF', 'Automated test suites, container builds, and SSH deploy pipelines', 5);

-- Seed Skills for Category 3: Database
INSERT INTO skills (category_id, name, proficiency, tag, icon_url, description, order_index)
VALUES
    ('c0000000-0000-0000-0000-000000000003', 'PostgreSQL', 90, 'Expert', 'https://cdn.simpleicons.org/postgresql/4169E1', 'Relational data modeling, pgx connection pooling, and B-Tree indexes', 1),
    ('c0000000-0000-0000-0000-000000000003', 'Redis', 82, 'Advanced', 'https://cdn.simpleicons.org/redis/FF4438', 'In-memory caching, rate limit counters, and session state management', 2),
    ('c0000000-0000-0000-0000-000000000003', 'Database Migrations', 88, 'Advanced', 'https://cdn.simpleicons.org/databricks/FF3621', 'Declarative SQL migration versioning and automated test seeders', 3);

-- Seed Skills for Category 4: Tools
INSERT INTO skills (category_id, name, proficiency, tag, icon_url, description, order_index)
VALUES
    ('c0000000-0000-0000-0000-000000000004', 'Figma', 95, 'Expert', 'https://cdn.simpleicons.org/figma/F24E1E', 'UI/UX interface prototyping, component libraries, and variable tokens', 1),
    ('c0000000-0000-0000-0000-000000000004', 'Tailwind CSS', 97, 'Expert', 'https://cdn.simpleicons.org/tailwindcss/06B6D4', 'Utility-first styling, design token systems, and responsive theme design', 2),
    ('c0000000-0000-0000-0000-000000000004', 'Git & GitHub', 92, 'Expert', 'https://cdn.simpleicons.org/git/F05032', 'Branching strategy, semantic versioning, code reviews, and releases', 3),
    ('c0000000-0000-0000-0000-000000000004', 'GSAP Motion', 88, 'Advanced', 'https://cdn.simpleicons.org/greensock/88CE02', 'High-performance 60fps web animations and ScrollTrigger timelines', 4),
    ('c0000000-0000-0000-0000-000000000004', 'Postman / Bruno', 89, 'Advanced', 'https://cdn.simpleicons.org/postman/FF6C37', 'HTTP endpoint verification, payload testing, and OpenAPI documentation', 5);
