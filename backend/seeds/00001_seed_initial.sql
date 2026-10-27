-- Seed Default Admin User (Password: admin123)
INSERT INTO users (email, password_hash)
VALUES ('admin@example.com', '$2a$10$BV.3WAFEKBifEuN3qUsSTenKbJQGhfVVyx4TRo4PgfTq6RHev9KwS')
ON CONFLICT (email) DO NOTHING;

-- Seed Profile Singleton for Fadhil Abdul Fattah
INSERT INTO profile (id, name, tagline, bio, email, location, updated_at)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'Fadhil Abdul Fattah',
    'Product Designer & Fullstack Engineer',
    'Passionate about creating intuitive digital experiences that connect users with value.',
    'fadhil@example.com',
    'Indonesia / Remote',
    NOW()
)
ON CONFLICT (id) DO NOTHING;

-- Seed Sample Showcase Projects
INSERT INTO projects (title, slug, short_description, full_description, cover_image_url, tech_stack, repo_url, live_url, featured, published, order_index)
VALUES
(
    'Aether Design System',
    'aether-design-system',
    'A multi-platform enterprise design system powering 20+ web and mobile applications with 120+ fluid components.',
    'Aether is an end-to-end design system created for cloud platforms. Built with accessibility, dark/light dynamic tokens, and motion guidelines.',
    'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1200&auto=format&fit=crop',
    ARRAY['Figma', 'Design Tokens', 'React', 'TailwindCSS', 'Storybook'],
    'https://github.com/elianross/aether-ds',
    'https://aether-ds.elianross.design',
    true,
    true,
    1
),
(
    'Apex Fintech Analytics',
    'apex-fintech-analytics',
    'Next-gen real-time financial intelligence dashboard for enterprise traders and wealth managers.',
    'Comprehensive UI/UX overhaul of complex financial visualization dashboards, reducing cognitive load and accelerating execution speed by 40%.',
    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=1200&auto=format&fit=crop',
    ARRAY['Product Design', 'TypeScript', 'D3.js', 'TailwindCSS', 'GSAP'],
    'https://github.com/elianross/apex-analytics',
    'https://apex.elianross.design',
    true,
    true,
    2
),
(
    'Lumina AI Workspace',
    'lumina-ai-workspace',
    'Generative AI workspace interface optimizing prompt iteration, canvas collaboration, and asset management.',
    'Designed human-in-the-loop AI interactions and canvas workflows for over 150,000 creative professionals.',
    'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?q=80&w=1200&auto=format&fit=crop',
    ARRAY['UX Research', 'Figma', 'Next.js', 'WebSockets', 'GSAP'],
    'https://github.com/elianross/lumina-ai',
    'https://lumina.elianross.design',
    true,
    true,
    3
)
ON CONFLICT (slug) DO NOTHING;

-- Seed Sample Blog Posts
INSERT INTO blog_posts (title, slug, excerpt, content, cover_image_url, tags, published, reading_time_minutes, seo_title, seo_description)
VALUES
(
    'Designing for Scale: Building Systems That Evolve With Teams',
    'designing-for-scale-in-2025',
    'How we created a resilient token structure and component hierarchy that scaled across 15 engineering squads without fragmentation.',
    '<p>Design systems are culture first, technology second. When scaling across dozens of engineers, key architectural decisions determine whether components stay consistent or fracture.</p><h3>1. Token Foundation</h3><p>Establish semantic color and spatial tokens instead of hardcoded hex values...</p>',
    'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?q=80&w=1200&auto=format&fit=crop',
    ARRAY['Design System', 'Architecture', 'UX'],
    true,
    6,
    'Designing for Scale in 2025 — Elian Ross',
    'Best practices for building scalable design systems across product teams.'
),
(
    'The Art of Micro-Interactions: Enhancing Perception & Delight',
    'the-art-of-micro-interactions',
    'Exploring how subtle motion, feedback loops, and spring physics elevate user interfaces from functional to memorable.',
    '<p>Great interface animation is invisible—it guides attention, builds spatial intuition, and creates emotional resonance without delaying user actions.</p>',
    'https://images.unsplash.com/photo-1550745165-9bc0b252726f?q=80&w=1200&auto=format&fit=crop',
    ARRAY['Motion', 'GSAP', 'UI Design'],
    true,
    4,
    'The Art of Micro-Interactions — Elian Ross',
    'How motion and micro-interactions improve user experience.'
)
ON CONFLICT (slug) DO NOTHING;

-- Seed Social Links
INSERT INTO social_links (id, platform, url, icon, order_index)
VALUES
(
    '00000000-0000-0000-0000-000000000011',
    'GitHub',
    'https://github.com/Ftthreign',
    'github',
    1
),
(
    '00000000-0000-0000-0000-000000000012',
    'LinkedIn',
    'https://www.linkedin.com/in/fadhil-abdul-fattah',
    'linkedin',
    2
),
(
    '00000000-0000-0000-0000-000000000013',
    'Instagram',
    'https://instagram.com/fadhil_fattah',
    'instagram',
    3
)
ON CONFLICT (id) DO NOTHING;
