import { http, HttpError } from '../httpClient';
import type { ApiResult, Project, PaginationParams, PaginatedResult } from '../types';
import { buildPaginationQuery, extractData, buildAuthOptions, parseApiError } from './helpers';

export async function fetchProjectsSafe(params?: PaginationParams): Promise<ApiResult<Project[]>> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<unknown>(`/api/v1/projects${query}`);
    return { data: extractData<Project>(data), error: null };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Unable to load projects from the server.');
    return { data: [], error, status };
  }
}

export async function fetchProjects(params?: PaginationParams): Promise<Project[]> {
  const result = await fetchProjectsSafe(params);
  return result.data;
}

export async function fetchProjectsPaginated(
  params: PaginationParams = { page: 1, limit: 10 }
): Promise<PaginatedResult<Project>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(`/api/v1/projects${query}`);
    if (res && Array.isArray(res.data) && res.pagination) {
      return { ...(res as PaginatedResult<Project>), error: null };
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
      error: null,
    };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Unable to load projects from the server.');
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

export async function fetchProjectBySlugSafe(slug: string): Promise<ApiResult<Project | null>> {
  try {
    const project = await http.get<Project>(`/api/v1/projects/${encodeURIComponent(slug)}`);
    return { data: project, error: null };
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) {
      return { data: null, error: null, status: 404 };
    }
    const { error, status } = parseApiError(err, 'Unable to load this case study right now.');
    return { data: null, error, status };
  }
}

export async function fetchProjectBySlug(slug: string): Promise<Project | null> {
  const result = await fetchProjectBySlugSafe(slug);
  if (result.error) {
    throw new Error(result.error);
  }
  return result.data;
}

export async function fetchAdminProjectsSafe(
  token?: string,
  params?: PaginationParams
): Promise<ApiResult<Project[]>> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<unknown>(`/api/v1/admin/projects${query}`, buildAuthOptions(token));
    return { data: extractData<Project>(data), error: null };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Gagal memuat daftar proyek admin.');
    return { data: [], error, status };
  }
}

export async function fetchAdminProjects(
  token?: string,
  params?: PaginationParams
): Promise<Project[]> {
  const result = await fetchAdminProjectsSafe(token, params);
  return result.data;
}

export async function fetchAdminProjectsPaginated(
  token?: string,
  params: PaginationParams = { page: 1, limit: 10 }
): Promise<PaginatedResult<Project>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(`/api/v1/admin/projects${query}`, buildAuthOptions(token));
    if (res && Array.isArray(res.data) && res.pagination) {
      return { ...(res as PaginatedResult<Project>), error: null };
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
      error: null,
    };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Gagal memuat daftar proyek admin.');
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

export async function fetchAdminProjectByID(id: string, token?: string): Promise<Project> {
  return http.get<Project>(`/api/v1/admin/projects/${encodeURIComponent(id)}`, buildAuthOptions(token));
}

export async function createAdminProject(payload: Partial<Project>, token?: string): Promise<Project> {
  return http.post<Project>('/api/v1/admin/projects', payload, buildAuthOptions(token));
}

export async function updateAdminProject(id: string, payload: Partial<Project>, token?: string): Promise<Project> {
  return http.put<Project>(`/api/v1/admin/projects/${encodeURIComponent(id)}`, payload, buildAuthOptions(token));
}

export async function deleteAdminProject(id: string, token?: string): Promise<void> {
  return http.delete<void>(`/api/v1/admin/projects/${encodeURIComponent(id)}`, buildAuthOptions(token));
}
