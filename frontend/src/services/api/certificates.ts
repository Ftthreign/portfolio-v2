import { http } from '../httpClient';
import type { Certificate, PaginationParams, PaginatedResult } from '../types';
import { buildPaginationQuery, extractData, buildAuthOptions, parseApiError } from './helpers';

export async function fetchCertificates(params?: PaginationParams): Promise<Certificate[]> {
  try {
    const query = buildPaginationQuery(params);
    const data = await http.get<unknown>(`/api/v1/certificates${query}`);
    return extractData<Certificate>(data);
  } catch {
    return [];
  }
}

export async function fetchCertificatesPaginated(
  params: PaginationParams = { page: 1, limit: 10 }
): Promise<PaginatedResult<Certificate>> {
  try {
    const query = buildPaginationQuery(params);
    const res = await http.get<any>(`/api/v1/certificates${query}`);
    if (res && Array.isArray(res.data) && res.pagination) {
      return { ...(res as PaginatedResult<Certificate>), error: null };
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
      error: null,
    };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Unable to load certifications from the server.');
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

export async function createCertificate(payload: Partial<Certificate>, token?: string): Promise<Certificate> {
  return http.post<Certificate>('/api/v1/admin/certificates', payload, buildAuthOptions(token));
}

export async function updateCertificate(id: string, payload: Partial<Certificate>, token?: string): Promise<Certificate> {
  return http.put<Certificate>(`/api/v1/admin/certificates/${encodeURIComponent(id)}`, payload, buildAuthOptions(token));
}

export async function deleteCertificate(id: string, token?: string): Promise<void> {
  return http.delete<void>(`/api/v1/admin/certificates/${encodeURIComponent(id)}`, buildAuthOptions(token));
}
