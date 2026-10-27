export interface Profile {
  name: string;
  tagline: string;
  bio: string;
  avatar_url?: string;
  resume_url?: string;
  email?: string;
  location?: string;
}

export interface Project {
  id: string;
  title: string;
  slug: string;
  short_description: string;
  full_description: string;
  cover_image_url: string;
  tech_stack: string[];
  category?: string;
  client?: string;
  role?: string;
  year?: string;
  repo_url: string;
  live_url: string;
  featured: boolean;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_image_url: string;
  tags: string[];
  published: boolean;
  published_at?: string;
  reading_time_minutes: number;
}

const getApiBase = (): string => {
  if (typeof window !== "undefined") {
    return (
      (import.meta.env.PUBLIC_API_URL as string) ||
      (window.location.hostname === "localhost" ? "http://localhost:8080" : "")
    );
  }
  const procEnv =
    typeof process !== "undefined"
      ? process.env
      : ({} as Record<string, string | undefined>);
  return (
    procEnv.INTERNAL_API_URL ||
    (import.meta.env.INTERNAL_API_URL as string) ||
    procEnv.PUBLIC_API_URL ||
    (import.meta.env.PUBLIC_API_URL as string) ||
    "http://backend:8080"
  );
};

export async function fetchProfile(): Promise<Profile> {
  const res = await fetch(`${getApiBase()}/api/v1/profile`);
  if (!res.ok) {
    throw new Error(`Failed to fetch profile: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export async function fetchProjects(): Promise<Project[]> {
  const res = await fetch(`${getApiBase()}/api/v1/projects`);
  if (!res.ok) {
    throw new Error(
      `Failed to fetch projects: ${res.status} ${res.statusText}`,
    );
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function fetchProjectBySlug(
  slug: string,
): Promise<Project | null> {
  const res = await fetch(
    `${getApiBase()}/api/v1/projects/${encodeURIComponent(slug)}`,
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(
      `Failed to fetch project "${slug}": ${res.status} ${res.statusText}`,
    );
  }
  return res.json();
}

export async function fetchBlogPosts(): Promise<BlogPost[]> {
  const res = await fetch(`${getApiBase()}/api/v1/blog`);
  if (!res.ok) {
    throw new Error(
      `Failed to fetch blog posts: ${res.status} ${res.statusText}`,
    );
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function fetchBlogPostBySlug(
  slug: string,
): Promise<BlogPost | null> {
  const res = await fetch(
    `${getApiBase()}/api/v1/blog/${encodeURIComponent(slug)}`,
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(
      `Failed to fetch blog post "${slug}": ${res.status} ${res.statusText}`,
    );
  }
  return res.json();
}

export async function fetchTechStack(): Promise<string[]> {
  const res = await fetch(`${getApiBase()}/api/v1/tech-stack`);
  if (!res.ok) {
    throw new Error(
      `Failed to fetch tech stack: ${res.status} ${res.statusText}`,
    );
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}
