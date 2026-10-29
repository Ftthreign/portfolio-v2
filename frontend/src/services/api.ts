import {
  http,
  HttpError,
  getApiBase,
  request,
  type RequestOptions,
} from "./httpClient";

export { http, HttpError, getApiBase, request, type RequestOptions };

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

export interface SocialLink {
  id?: string;
  platform: string;
  url: string;
  icon?: string;
  order_index?: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
  has_more: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
}

function buildPaginationQuery(params?: PaginationParams): string {
  if (!params) return "";
  const searchParams = new URLSearchParams();
  if (params.page !== undefined && params.page > 0) {
    searchParams.set("page", params.page.toString());
  }
  if (params.limit !== undefined && params.limit > 0) {
    searchParams.set("limit", params.limit.toString());
  }
  const str = searchParams.toString();
  return str ? `?${str}` : "";
}

function extractData<T>(res: any): T[] {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.data)) return res.data;
  return [];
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

export async function fetchCertificates(
  params?: PaginationParams,
): Promise<Certificate[]> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<any>(`/api/v1/certificates${query}`);
    return extractData<Certificate>(data);
  } catch {
    return [];
  }
}

export async function fetchCertificatesPaginated(
  params: PaginationParams = { page: 1, limit: 10 },
): Promise<PaginatedResult<Certificate>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(`/api/v1/certificates${query}`);
    if (res && Array.isArray(res.data) && res.pagination) {
      return res as PaginatedResult<Certificate>;
    }
    const items = extractData<Certificate>(res);
    return {
      data: items,
      pagination: {
        page: params.page || 1,
        limit: params.limit || (items.length > 0 ? items.length : 10),
        total: items.length,
        total_pages: 1,
        has_more: false,
      },
    };
  } catch {
    return {
      data: [],
      pagination: {
        page: params.page || 1,
        limit: params.limit || 10,
        total: 0,
        total_pages: 1,
        has_more: false,
      },
    };
  }
}

export async function createCertificate(
  payload: Partial<Certificate>,
  token?: string,
): Promise<Certificate> {
  return http.post<Certificate>(
    "/api/v1/admin/certificates",
    payload,
    buildAuthOptions(token),
  );
}

export async function updateCertificate(
  id: string,
  payload: Partial<Certificate>,
  token?: string,
): Promise<Certificate> {
  return http.put<Certificate>(
    `/api/v1/admin/certificates/${encodeURIComponent(id)}`,
    payload,
    buildAuthOptions(token),
  );
}

export async function deleteCertificate(
  id: string,
  token?: string,
): Promise<void> {
  return http.delete<void>(
    `/api/v1/admin/certificates/${encodeURIComponent(id)}`,
    buildAuthOptions(token),
  );
}

export async function fetchSocialLinks(): Promise<SocialLink[]> {
  try {
    const data = await http.get<SocialLink[]>("/api/v1/socials");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createSocialLink(
  payload: SocialLink,
  token?: string,
): Promise<SocialLink> {
  return http.post<SocialLink>(
    "/api/v1/admin/socials",
    payload,
    buildAuthOptions(token),
  );
}

export async function updateSocialLink(
  id: string,
  payload: SocialLink,
  token?: string,
): Promise<SocialLink> {
  return http.put<SocialLink>(
    `/api/v1/admin/socials/${encodeURIComponent(id)}`,
    payload,
    buildAuthOptions(token),
  );
}

export async function deleteSocialLink(
  id: string,
  token?: string,
): Promise<void> {
  return http.delete<void>(
    `/api/v1/admin/socials/${encodeURIComponent(id)}`,
    buildAuthOptions(token),
  );
}

export async function fetchProfile(): Promise<Profile> {
  return http.get<Profile>("/api/v1/profile");
}

export async function fetchProjects(
  params?: PaginationParams,
): Promise<Project[]> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<any>(`/api/v1/projects${query}`);
    return extractData<Project>(data);
  } catch {
    return [];
  }
}

export async function fetchProjectsPaginated(
  params: PaginationParams = { page: 1, limit: 10 },
): Promise<PaginatedResult<Project>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(`/api/v1/projects${query}`);
    if (res && Array.isArray(res.data) && res.pagination) {
      return res as PaginatedResult<Project>;
    }
    const items = extractData<Project>(res);
    return {
      data: items,
      pagination: {
        page: params.page || 1,
        limit: params.limit || (items.length > 0 ? items.length : 10),
        total: items.length,
        total_pages: 1,
        has_more: false,
      },
    };
  } catch {
    return {
      data: [],
      pagination: {
        page: params.page || 1,
        limit: params.limit || 10,
        total: 0,
        total_pages: 1,
        has_more: false,
      },
    };
  }
}

export async function fetchProjectBySlug(
  slug: string,
): Promise<Project | null> {
  try {
    return await http.get<Project>(
      `/api/v1/projects/${encodeURIComponent(slug)}`,
    );
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

export async function fetchBlogPosts(
  params?: PaginationParams,
): Promise<BlogPost[]> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<any>(`/api/v1/blog${query}`);
    return extractData<BlogPost>(data);
  } catch {
    return [];
  }
}

export async function fetchBlogPostsPaginated(
  params: PaginationParams = { page: 1, limit: 10 },
): Promise<PaginatedResult<BlogPost>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(`/api/v1/blog${query}`);
    if (res && Array.isArray(res.data) && res.pagination) {
      return res as PaginatedResult<BlogPost>;
    }
    const items = extractData<BlogPost>(res);
    return {
      data: items,
      pagination: {
        page: params.page || 1,
        limit: params.limit || (items.length > 0 ? items.length : 10),
        total: items.length,
        total_pages: 1,
        has_more: false,
      },
    };
  } catch {
    return {
      data: [],
      pagination: {
        page: params.page || 1,
        limit: params.limit || 10,
        total: 0,
        total_pages: 1,
        has_more: false,
      },
    };
  }
}

export async function fetchBlogPostBySlug(
  slug: string,
): Promise<BlogPost | null> {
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
    const data = await http.get<string[]>("/api/v1/tech-stack");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchSkills(): Promise<SkillCategory[]> {
  try {
    const data = await http.get<SkillCategory[]>("/api/v1/skills");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchExperiences(
  params?: PaginationParams,
): Promise<Experience[]> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<any>(`/api/v1/experiences${query}`);
    return extractData<Experience>(data);
  } catch {
    return [];
  }
}

export async function fetchExperiencesPaginated(
  params: PaginationParams = { page: 1, limit: 10 },
): Promise<PaginatedResult<Experience>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(`/api/v1/experiences${query}`);
    if (res && Array.isArray(res.data) && res.pagination) {
      return res as PaginatedResult<Experience>;
    }
    const items = extractData<Experience>(res);
    return {
      data: items,
      pagination: {
        page: params.page || 1,
        limit: params.limit || (items.length > 0 ? items.length : 10),
        total: items.length,
        total_pages: 1,
        has_more: false,
      },
    };
  } catch {
    return {
      data: [],
      pagination: {
        page: params.page || 1,
        limit: params.limit || 10,
        total: 0,
        total_pages: 1,
        has_more: false,
      },
    };
  }
}

export async function sendContactMessage(
  payload: ContactMessagePayload,
): Promise<ContactMessageResponse> {
  return http.post<ContactMessageResponse>("/api/v1/contact", payload);
}

function buildAuthOptions(
  token?: string,
  options?: RequestOptions,
): RequestOptions {
  const headers: Record<string, string> = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return {
    ...options,
    credentials: "include",
    headers: {
      ...headers,
      ...options?.headers,
    },
  };
}

export async function fetchAdminProjects(
  token?: string,
  params?: PaginationParams,
): Promise<Project[]> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<any>(
      `/api/v1/admin/projects${query}`,
      buildAuthOptions(token),
    );
    return extractData<Project>(data);
  } catch {
    return [];
  }
}

export async function fetchAdminProjectsPaginated(
  token?: string,
  params: PaginationParams = { page: 1, limit: 10 },
): Promise<PaginatedResult<Project>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(
      `/api/v1/admin/projects${query}`,
      buildAuthOptions(token),
    );
    if (res && Array.isArray(res.data) && res.pagination) {
      return res as PaginatedResult<Project>;
    }
    const items = extractData<Project>(res);
    return {
      data: items,
      pagination: {
        page: params.page || 1,
        limit: params.limit || (items.length > 0 ? items.length : 10),
        total: items.length,
        total_pages: 1,
        has_more: false,
      },
    };
  } catch {
    return {
      data: [],
      pagination: {
        page: params.page || 1,
        limit: params.limit || 10,
        total: 0,
        total_pages: 1,
        has_more: false,
      },
    };
  }
}

export async function fetchAdminBlogPosts(
  token?: string,
  params?: PaginationParams,
): Promise<BlogPost[]> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<any>(
      `/api/v1/admin/blog${query}`,
      buildAuthOptions(token),
    );
    return extractData<BlogPost>(data);
  } catch {
    return [];
  }
}

export async function fetchAdminBlogPostsPaginated(
  token?: string,
  params: PaginationParams = { page: 1, limit: 10 },
): Promise<PaginatedResult<BlogPost>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(
      `/api/v1/admin/blog${query}`,
      buildAuthOptions(token),
    );
    if (res && Array.isArray(res.data) && res.pagination) {
      return res as PaginatedResult<BlogPost>;
    }
    const items = extractData<BlogPost>(res);
    return {
      data: items,
      pagination: {
        page: params.page || 1,
        limit: params.limit || (items.length > 0 ? items.length : 10),
        total: items.length,
        total_pages: 1,
        has_more: false,
      },
    };
  } catch {
    return {
      data: [],
      pagination: {
        page: params.page || 1,
        limit: params.limit || 10,
        total: 0,
        total_pages: 1,
        has_more: false,
      },
    };
  }
}

export async function fetchContactMessages(
  token?: string,
): Promise<ContactMessage[]> {
  try {
    const data = await http.get<any>(
      "/api/v1/admin/messages",
      buildAuthOptions(token),
    );
    return extractData<ContactMessage>(data);
  } catch {
    return [];
  }
}

export async function markContactMessageRead(
  id: string,
  token?: string,
): Promise<void> {
  return http.put<void>(
    `/api/v1/admin/messages/${encodeURIComponent(id)}/read`,
    {},
    buildAuthOptions(token),
  );
}

export async function deleteContactMessage(
  id: string,
  token?: string,
): Promise<void> {
  return http.delete<void>(
    `/api/v1/admin/messages/${encodeURIComponent(id)}`,
    buildAuthOptions(token),
  );
}

export async function updateProfile(
  payload: Partial<Profile>,
  token?: string,
): Promise<Profile> {
  return http.put<Profile>(
    "/api/v1/admin/profile",
    payload,
    buildAuthOptions(token),
  );
}

export async function fetchAdminProjectByID(
  id: string,
  token?: string,
): Promise<Project> {
  return http.get<Project>(
    `/api/v1/admin/projects/${encodeURIComponent(id)}`,
    buildAuthOptions(token),
  );
}

export async function createAdminProject(
  payload: Partial<Project>,
  token?: string,
): Promise<Project> {
  return http.post<Project>(
    "/api/v1/admin/projects",
    payload,
    buildAuthOptions(token),
  );
}

export async function updateAdminProject(
  id: string,
  payload: Partial<Project>,
  token?: string,
): Promise<Project> {
  return http.put<Project>(
    `/api/v1/admin/projects/${encodeURIComponent(id)}`,
    payload,
    buildAuthOptions(token),
  );
}

export async function deleteAdminProject(
  id: string,
  token?: string,
): Promise<void> {
  return http.delete<void>(
    `/api/v1/admin/projects/${encodeURIComponent(id)}`,
    buildAuthOptions(token),
  );
}

export async function fetchAdminBlogPostByID(
  id: string,
  token?: string,
): Promise<BlogPost> {
  return http.get<BlogPost>(
    `/api/v1/admin/blog/${encodeURIComponent(id)}`,
    buildAuthOptions(token),
  );
}

export async function createAdminBlogPost(
  payload: Partial<BlogPost>,
  token?: string,
): Promise<BlogPost> {
  return http.post<BlogPost>(
    "/api/v1/admin/blog",
    payload,
    buildAuthOptions(token),
  );
}

export async function updateAdminBlogPost(
  id: string,
  payload: Partial<BlogPost>,
  token?: string,
): Promise<BlogPost> {
  return http.put<BlogPost>(
    `/api/v1/admin/blog/${encodeURIComponent(id)}`,
    payload,
    buildAuthOptions(token),
  );
}

export async function deleteAdminBlogPost(
  id: string,
  token?: string,
): Promise<void> {
  return http.delete<void>(
    `/api/v1/admin/blog/${encodeURIComponent(id)}`,
    buildAuthOptions(token),
  );
}

export async function fetchExperienceByID(
  id: string,
  token?: string,
): Promise<Experience> {
  return http.get<Experience>(
    `/api/v1/admin/experiences/${encodeURIComponent(id)}`,
    buildAuthOptions(token),
  );
}

export async function createExperience(
  payload: Partial<Experience>,
  token?: string,
): Promise<Experience> {
  return http.post<Experience>(
    "/api/v1/admin/experiences",
    payload,
    buildAuthOptions(token),
  );
}

export async function updateExperience(
  id: string,
  payload: Partial<Experience>,
  token?: string,
): Promise<Experience> {
  return http.put<Experience>(
    `/api/v1/admin/experiences/${encodeURIComponent(id)}`,
    payload,
    buildAuthOptions(token),
  );
}

export async function deleteExperience(
  id: string,
  token?: string,
): Promise<void> {
  return http.delete<void>(
    `/api/v1/admin/experiences/${encodeURIComponent(id)}`,
    buildAuthOptions(token),
  );
}

export async function fetchSkillByID(
  id: string,
  token?: string,
): Promise<Skill> {
  return http.get<Skill>(
    `/api/v1/admin/skills/${encodeURIComponent(id)}`,
    buildAuthOptions(token),
  );
}

export async function createSkill(
  payload: Partial<Skill>,
  token?: string,
): Promise<Skill> {
  return http.post<Skill>(
    "/api/v1/admin/skills",
    payload,
    buildAuthOptions(token),
  );
}

export async function updateSkill(
  id: string,
  payload: Partial<Skill>,
  token?: string,
): Promise<Skill> {
  return http.put<Skill>(
    `/api/v1/admin/skills/${encodeURIComponent(id)}`,
    payload,
    buildAuthOptions(token),
  );
}

export async function deleteSkill(id: string, token?: string): Promise<void> {
  return http.delete<void>(
    `/api/v1/admin/skills/${encodeURIComponent(id)}`,
    buildAuthOptions(token),
  );
}

export async function fetchSkillCategories(
  token?: string,
): Promise<SkillCategory[]> {
  try {
    const data = await http.get<SkillCategory[]>(
      "/api/v1/admin/skill-categories",
      buildAuthOptions(token),
    );
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createSkillCategory(
  payload: Partial<SkillCategory>,
  token?: string,
): Promise<SkillCategory> {
  return http.post<SkillCategory>(
    "/api/v1/admin/skill-categories",
    payload,
    buildAuthOptions(token),
  );
}

export async function updateSkillCategory(
  id: string,
  payload: Partial<SkillCategory>,
  token?: string,
): Promise<SkillCategory> {
  return http.put<SkillCategory>(
    `/api/v1/admin/skill-categories/${encodeURIComponent(id)}`,
    payload,
    buildAuthOptions(token),
  );
}

export async function deleteSkillCategory(
  id: string,
  token?: string,
): Promise<void> {
  return http.delete<void>(
    `/api/v1/admin/skill-categories/${encodeURIComponent(id)}`,
    buildAuthOptions(token),
  );
}
