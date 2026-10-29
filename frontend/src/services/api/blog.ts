import { http, HttpError } from '../httpClient';
import type { BlogPost, PaginationParams, PaginatedResult } from '../types';
import { buildPaginationQuery, extractData, buildAuthOptions } from './helpers';

export async function fetchBlogPosts(params?: PaginationParams): Promise<BlogPost[]> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<any>(`/api/v1/blog${query}`);
    return extractData<BlogPost>(data);
  } catch {
    return [];
  }
}

export async function fetchBlogPostsPaginated(
  params: PaginationParams = { page: 1, limit: 10 }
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

export async function fetchAdminBlogPosts(
  token?: string,
  params?: PaginationParams
): Promise<BlogPost[]> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<any>(`/api/v1/admin/blog${query}`, buildAuthOptions(token));
    return extractData<BlogPost>(data);
  } catch {
    return [];
  }
}

export async function fetchAdminBlogPostsPaginated(
  token?: string,
  params: PaginationParams = { page: 1, limit: 10 }
): Promise<PaginatedResult<BlogPost>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(`/api/v1/admin/blog${query}`, buildAuthOptions(token));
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

export async function fetchAdminBlogPostByID(id: string, token?: string): Promise<BlogPost> {
  return http.get<BlogPost>(`/api/v1/admin/blog/${encodeURIComponent(id)}`, buildAuthOptions(token));
}

export async function createAdminBlogPost(payload: Partial<BlogPost>, token?: string): Promise<BlogPost> {
  return http.post<BlogPost>('/api/v1/admin/blog', payload, buildAuthOptions(token));
}

export async function updateAdminBlogPost(id: string, payload: Partial<BlogPost>, token?: string): Promise<BlogPost> {
  return http.put<BlogPost>(`/api/v1/admin/blog/${encodeURIComponent(id)}`, payload, buildAuthOptions(token));
}

export async function deleteAdminBlogPost(id: string, token?: string): Promise<void> {
  return http.delete<void>(`/api/v1/admin/blog/${encodeURIComponent(id)}`, buildAuthOptions(token));
}
