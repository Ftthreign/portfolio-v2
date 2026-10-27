-- 00003_seed_experiences.sql
INSERT INTO experiences (id, company, role, description, start_date, end_date, logo_url, company_url, tech_stack, order_index)
VALUES
(
    'e0000000-0000-0000-0000-000000000001',
    'GiNK TECHNOLOGY',
    'Full Stack Developer',
    'Architecting and building full-stack web applications, payment gateway integrations (Paylabs), developing robust REST APIs, and maintaining production cPanel & database servers.',
    '2025-12-01',
    NULL,
    'https://cdn.simpleicons.org/typescript/3178C6',
    'https://www.linkedin.com/company/13667436/',
    ARRAY['TypeScript', 'Laravel', 'REST APIs', 'Paylabs', 'cPanel', 'PostgreSQL'],
    1
),
(
    'e0000000-0000-0000-0000-000000000002',
    'Freelance / Self-Employed',
    'Freelance Software Engineer',
    'Delivering tailored web and mobile applications for clients. Implementing clean architecture, custom backends, RESTful services, and modern responsive interfaces.',
    '2025-01-01',
    NULL,
    'https://cdn.simpleicons.org/go/00ADD8',
    'https://github.com/Ftthreign',
    ARRAY['TypeScript', 'Go', 'Laravel', 'Kotlin', 'TailwindCSS', 'PostgreSQL'],
    2
),
(
    'e0000000-0000-0000-0000-000000000003',
    'Dinas Komunikasi dan Informatika Kab. Serang',
    'Frontend Developer Intern',
    'Engineered municipal web interfaces and public information systems with strong emphasis on responsive layouts, clean code, accessibility, and modern UI engineering.',
    '2025-06-01',
    '2025-08-31',
    'https://cdn.simpleicons.org/gov/005A9C',
    'https://serangkab.go.id',
    ARRAY['Laravel', 'Tailwind CSS', 'JavaScript', 'HTML5 & CSS3'],
    3
),
(
    'e0000000-0000-0000-0000-000000000004',
    'Braincore.id',
    'Frontend Developer Intern',
    'Developed high-performance user interfaces using Next.js and TypeScript. Implemented modular UI component structures, responsive styling, and client-server state flows.',
    '2025-03-01',
    '2025-05-31',
    'https://cdn.simpleicons.org/nextdotjs/000000',
    'https://braincore.id',
    ARRAY['Next.js', 'TypeScript', 'React', 'Tailwind CSS'],
    4
),
(
    'e0000000-0000-0000-0000-000000000005',
    'Laboratorium Teknik Komputer Unila',
    'Computer Lab Assistant',
    'Delivered lectures and practical guidance on Operating Systems, Data Structures, Algorithms, and Software Engineering. Provided technical assistance for smooth computer lab operations.',
    '2024-09-01',
    '2026-08-31',
    'https://cdn.simpleicons.org/cplusplus/00599C',
    'https://unila.ac.id',
    ARRAY['C++', 'Algorithms', 'Data Structures', 'Operating Systems', 'Linux'],
    5
),
(
    'e0000000-0000-0000-0000-000000000006',
    'Bangkit Academy (Google, GoTo, Traveloka)',
    'Mobile Development Cohort',
    'Engaged in advanced native mobile development training focusing on Android app development with Kotlin. Collaborated on cross-functional team capstone delivering innovative mobile solutions.',
    '2024-09-01',
    '2024-12-31',
    'https://cdn.simpleicons.org/android/34A853',
    'https://grow.google/intl/id_id/bangkit/',
    ARRAY['Kotlin', 'Android Studio', 'Jetpack', 'Git & GitHub', 'REST APIs'],
    6
)
ON CONFLICT (id) DO UPDATE SET
    company = EXCLUDED.company,
    role = EXCLUDED.role,
    description = EXCLUDED.description,
    start_date = EXCLUDED.start_date,
    end_date = EXCLUDED.end_date,
    logo_url = EXCLUDED.logo_url,
    company_url = EXCLUDED.company_url,
    tech_stack = EXCLUDED.tech_stack,
    order_index = EXCLUDED.order_index;
