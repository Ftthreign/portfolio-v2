import { http, HttpError } from '../httpClient';
import type { Project, PaginationParams, PaginatedResult } from '../types';
import { buildPaginationQuery, extractData, buildAuthOptions } from './helpers';

export async function fetchProjects(params?: PaginationParams): Promise<Project[]> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<any>(`/api/v1/projects${query}`);
    return extractData<Project>(data);
  } catch {
    return [];
  }
}

export async function fetchProjectsPaginated(
  params: PaginationParams = { page: 1, limit: 10 }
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

export async function fetchAdminProjects(
  token?: string,
  params?: PaginationParams
): Promise<Project[]> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<any>(`/api/v1/admin/projects${query}`, buildAuthOptions(token));
    return extractData<Project>(data);
  } catch {
    return [];
  }
}

export async function fetchAdminProjectsPaginated(
  token?: string,
  params: PaginationParams = { page: 1, limit: 10 }
): Promise<PaginatedResult<Project>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(`/api/v1/admin/projects${query}`, buildAuthOptions(token));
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
