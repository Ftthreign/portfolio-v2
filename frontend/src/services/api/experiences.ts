import { http } from '../httpClient';
import type { ApiResult, Experience, PaginationParams, PaginatedResult } from '../types';
import { buildPaginationQuery, extractData, buildAuthOptions, parseApiError } from './helpers';

export async function fetchExperiencesSafe(params?: PaginationParams): Promise<ApiResult<Experience[]>> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<unknown>(`/api/v1/experiences${query}`);
    return { data: extractData<Experience>(data), error: null };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Unable to load career timeline from the server.');
    return { data: [], error, status };
  }
}

export async function fetchExperiences(params?: PaginationParams): Promise<Experience[]> {
  const result = await fetchExperiencesSafe(params);
  return result.data;
}

export async function fetchExperiencesPaginated(
  params: PaginationParams = { page: 1, limit: 10 }
): Promise<PaginatedResult<Experience>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(`/api/v1/experiences${query}`);
    if (res && Array.isArray(res.data) && res.pagination) {
      return { ...(res as PaginatedResult<Experience>), error: null };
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
      error: null,
    };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Unable to load career timeline from the server.');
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

export async function fetchExperienceByID(id: string, token?: string): Promise<Experience> {
  return http.get<Experience>(`/api/v1/admin/experiences/${encodeURIComponent(id)}`, buildAuthOptions(token));
}

export async function createExperience(payload: Partial<Experience>, token?: string): Promise<Experience> {
  return http.post<Experience>('/api/v1/admin/experiences', payload, buildAuthOptions(token));
}

export async function updateExperience(id: string, payload: Partial<Experience>, token?: string): Promise<Experience> {
  return http.put<Experience>(`/api/v1/admin/experiences/${encodeURIComponent(id)}`, payload, buildAuthOptions(token));
}

export async function deleteExperience(id: string, token?: string): Promise<void> {
  return http.delete<void>(`/api/v1/admin/experiences/${encodeURIComponent(id)}`, buildAuthOptions(token));
}
