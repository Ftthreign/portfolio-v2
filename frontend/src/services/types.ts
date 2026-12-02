export interface Profile {
  name: string;
  tagline: string;
  bio: string;
  avatar_url?: string;
  resume_url?: string;
  email?: string;
  location?: string;
}

export interface ProjectImage {
  id?: string;
  project_id?: string;
  image_url: string;
  caption?: string;
  order_index?: number;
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
  published?: boolean;
  order_index?: number;
  created_at?: string;
  updated_at?: string;
  images?: ProjectImage[];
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
  seo_title?: string;
  seo_description?: string;
  created_at?: string;
  updated_at?: string;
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

export interface Certificate {
  id: string;
  title: string;
  issuer: string;
  issue_date: string;
  expiry_date?: string | null;
  credential_id?: string;
  credential_url?: string;
  image_url?: string;
  skills: string[];
  order_index: number;
  created_at?: string;
  updated_at?: string;
}

export interface SocialLink {
  id?: string;
  platform: string;
  url: string;
  icon?: string;
  order_index?: number;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  read?: boolean;
  created_at: string;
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

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
  has_more: boolean;
}

export interface ApiResult<T> {
  data: T;
  error: string | null;
  status?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: PaginationMeta;
  error?: string | null;
  status?: number;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
}
