import { http, HttpError, getApiBase, request } from './httpClient';

export { http, HttpError, getApiBase, request };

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

export interface Skill {
  id: string;
  category_id?: string;
  name: string;
  proficiency: number;
  tag: string;
  icon_url: string;
  description: string;
  order_index: number;
}

export interface SkillCategory {
  id: string;
  name: string;
  order_index: number;
  skills: Skill[];
}

export interface Experience {
  id: string;
  company: string;
  role: string;
  description: string;
  start_date: string;
  end_date?: string | null;
  logo_url?: string;
  company_url?: string;
  tech_stack: string[];
  order_index: number;
}

export interface ContactMessagePayload {
  name: string;
  email: string;
  subject?: string;
  message: string;
}

export interface ContactMessageResponse {
  success: boolean;
  message: string;
}

export async function fetchProfile(): Promise<Profile> {
  return http.get<Profile>('/api/v1/profile');
}

export async function fetchProjects(): Promise<Project[]> {
  try {
    const data = await http.get<Project[]>('/api/v1/projects');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchProjectBySlug(slug: string): Promise<Project | null> {
  try {
    return await http.get<Project>(`/api/v1/projects/${encodeURIComponent(slug)}`);
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

export async function fetchBlogPosts(): Promise<BlogPost[]> {
  try {
    const data = await http.get<BlogPost[]>('/api/v1/blog');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchBlogPostBySlug(slug: string): Promise<BlogPost | null> {
  try {
    return await http.get<BlogPost>(`/api/v1/blog/${encodeURIComponent(slug)}`);
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

export async function fetchTechStack(): Promise<string[]> {
  try {
    const data = await http.get<string[]>('/api/v1/tech-stack');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchSkills(): Promise<SkillCategory[]> {
  try {
    const data = await http.get<SkillCategory[]>('/api/v1/skills');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchExperiences(): Promise<Experience[]> {
  try {
    const data = await http.get<Experience[]>('/api/v1/experiences');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function sendContactMessage(
  payload: ContactMessagePayload
): Promise<ContactMessageResponse> {
  return http.post<ContactMessageResponse>('/api/v1/contact', payload);
}
