import type { RequestOptions } from '../httpClient';
import type { PaginationParams } from '../types';

export function buildPaginationQuery(params?: PaginationParams): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  if (params.page !== undefined && params.page > 0) {
    searchParams.set('page', params.page.toString());
  }
  if (params.limit !== undefined && params.limit > 0) {
    searchParams.set('limit', params.limit.toString());
  }
  const str = searchParams.toString();
  return str ? `?${str}` : '';
}

export function extractData<T>(res: any): T[] {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.data)) return res.data;
  return [];
}

export function buildAuthOptions(token?: string, options?: RequestOptions): RequestOptions {
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return {
    ...options,
    credentials: 'include',
    headers: {
      ...headers,
      ...options?.headers,
    },
  };
}
