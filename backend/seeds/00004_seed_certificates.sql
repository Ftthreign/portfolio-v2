-- Seed Showcase Certificates for Fadhil Abdul Fattah
INSERT INTO certificates (id, title, issuer, issue_date, expiry_date, credential_id, credential_url, image_url, skills, order_index)
VALUES
(
    '00000000-0000-0000-0000-000000000021',
    'AWS Certified Solutions Architect - Associate',
    'Amazon Web Services (AWS)',
    '2024-03-15',
    '2027-03-15',
    'AWS-ASA-994821',
    'https://aws.amazon.com/verification',
    'https://images.unsplash.com/photo-1607799279861-4dd421887fb3?q=80&w=800&auto=format&fit=crop',
    ARRAY['AWS', 'Cloud Architecture', 'S3', 'EC2', 'Docker'],
    1
),
(
    '00000000-0000-0000-0000-000000000022',
    'Google Cloud Certified Associate Cloud Engineer',
    'Google Cloud',
    '2024-07-20',
    '2027-07-20',
    'GCP-ACE-812049',
    'https://cloud.google.com/certification',
    'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?q=80&w=800&auto=format&fit=crop',
    ARRAY['GCP', 'Kubernetes', 'Cloud Run', 'Microservices'],
    2
),
(
    '00000000-0000-0000-0000-000000000023',
    'Meta Certified Front-End Developer Specialization',
    'Meta',
    '2023-11-10',
    NULL,
    'META-FE-553198',
    'https://coursera.org/verify/professional-cert/META5531',
    'https://images.unsplash.com/photo-1555066931-4365d14bab8c?q=80&w=800&auto=format&fit=crop',
    ARRAY['React', 'TypeScript', 'Design Systems', 'CSS Grid', 'UX/UI'],
    3
),
(
    '00000000-0000-0000-0000-000000000024',
    'Advanced Golang Microservices & Concurrency',
    'Coursera / Gopher Academy',
    '2024-01-25',
    NULL,
    'GO-ADV-310488',
    'https://coursera.org/verify/GO-CONC-99',
    'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?q=80&w=800&auto=format&fit=crop',
    ARRAY['Go', 'Goroutines', 'gRPC', 'PostgreSQL', 'Redis'],
    4
),
(
    '00000000-0000-0000-0000-000000000025',
    'Certified Kubernetes Administrator (CKA)',
    'Cloud Native Computing Foundation (CNCF)',
    '2024-08-14',
    '2027-08-14',
    'CKA-774021',
    'https://www.cncf.io/certification/cka/',
    'https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?q=80&w=800&auto=format&fit=crop',
    ARRAY['Kubernetes', 'K8s', 'Helm', 'CI/CD', 'DevOps'],
    5
),
(
    '00000000-0000-0000-0000-000000000026',
    'Enterprise Design Systems & Motion Architecture',
    'Interaction Design Foundation',
    '2023-09-05',
    NULL,
    'IDF-DS-109284',
    'https://interaction-design.org/certificates/109284',
    'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?q=80&w=800&auto=format&fit=crop',
    ARRAY['Design Tokens', 'Figma', 'GSAP', 'Accessibility', 'Astro'],
    6
)
ON CONFLICT (id) DO NOTHING;
