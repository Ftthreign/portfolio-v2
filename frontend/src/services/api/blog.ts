import { http, HttpError } from '../httpClient';
import type { ApiResult, BlogPost, PaginationParams, PaginatedResult } from '../types';
import { buildPaginationQuery, extractData, buildAuthOptions, parseApiError } from './helpers';

export async function fetchBlogPostsSafe(params?: PaginationParams): Promise<ApiResult<BlogPost[]>> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<unknown>(`/api/v1/blog${query}`);
    return { data: extractData<BlogPost>(data), error: null };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Unable to load articles from the server.');
    return { data: [], error, status };
  }
}

export async function fetchBlogPosts(params?: PaginationParams): Promise<BlogPost[]> {
  const result = await fetchBlogPostsSafe(params);
  return result.data;
}

export async function fetchBlogPostsPaginated(
  params: PaginationParams = { page: 1, limit: 10 }
): Promise<PaginatedResult<BlogPost>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(`/api/v1/blog${query}`);
    if (res && Array.isArray(res.data) && res.pagination) {
      return { ...(res as PaginatedResult<BlogPost>), error: null };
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
      error: null,
    };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Unable to load articles from the server.');
    return {
      data: [],
      pagination: {
        page: params.page || 1,
        limit: params.limit || 10,
        total: 0,
        total_pages: 1,
        has_more: false,
      },
      error,
      status,
    };
  }
}

export async function fetchBlogPostBySlugSafe(slug: string): Promise<ApiResult<BlogPost | null>> {
  try {
    const post = await http.get<BlogPost>(`/api/v1/blog/${encodeURIComponent(slug)}`);
    return { data: post, error: null };
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) {
      return { data: null, error: null, status: 404 };
    }
    const { error, status } = parseApiError(err, 'Unable to load this article right now.');
    return { data: null, error, status };
  }
}

export async function fetchBlogPostBySlug(slug: string): Promise<BlogPost | null> {
  const result = await fetchBlogPostBySlugSafe(slug);
  if (result.error) {
    throw new Error(result.error);
  }
  return result.data;
}

export async function fetchAdminBlogPostsSafe(
  token?: string,
  params?: PaginationParams
): Promise<ApiResult<BlogPost[]>> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<unknown>(`/api/v1/admin/blog${query}`, buildAuthOptions(token));
    return { data: extractData<BlogPost>(data), error: null };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Gagal memuat daftar artikel admin.');
    return { data: [], error, status };
  }
}

export async function fetchAdminBlogPosts(
  token?: string,
  params?: PaginationParams
): Promise<BlogPost[]> {
  const result = await fetchAdminBlogPostsSafe(token, params);
  return result.data;
}

export async function fetchAdminBlogPostsPaginated(
  token?: string,
  params: PaginationParams = { page: 1, limit: 10 }
): Promise<PaginatedResult<BlogPost>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(`/api/v1/admin/blog${query}`, buildAuthOptions(token));
    if (res && Array.isArray(res.data) && res.pagination) {
      return { ...(res as PaginatedResult<BlogPost>), error: null };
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
      error: null,
    };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Gagal memuat daftar artikel admin.');
    return {
      data: [],
      pagination: {
        page: params.page || 1,
        limit: params.limit || 10,
        total: 0,
        total_pages: 1,
        has_more: false,
      },
      error,
      status,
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
