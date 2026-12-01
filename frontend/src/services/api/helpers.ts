import { HttpError, type RequestOptions } from '../httpClient';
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

export function extractData<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object' && 'data' in res && Array.isArray((res as { data: unknown }).data)) {
    return (res as { data: T[] }).data;
  }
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

export function parseApiError(
  err: unknown,
  fallbackMessage = 'Unable to load data from the server. Please try again shortly.'
): { error: string; status?: number } {
  if (err instanceof HttpError) {
    return {
      error: err.friendlyMessage || fallbackMessage,
      status: err.status,
    };
  }
  if (err instanceof Error && err.message) {
    return { error: err.message };
  }
  return { error: fallbackMessage };
}
