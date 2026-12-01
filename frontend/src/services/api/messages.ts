import { http } from '../httpClient';
import type { ApiResult, ContactMessage, ContactMessagePayload, ContactMessageResponse } from '../types';
import { extractData, buildAuthOptions, parseApiError } from './helpers';

export async function sendContactMessage(
  payload: ContactMessagePayload
): Promise<ContactMessageResponse> {
  return http.post<ContactMessageResponse>('/api/v1/contact', payload);
}

export async function fetchContactMessagesSafe(token?: string): Promise<ApiResult<ContactMessage[]>> {
  try {
    const data = await http.get<unknown>('/api/v1/admin/messages', buildAuthOptions(token));
    return { data: extractData<ContactMessage>(data), error: null };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Gagal memuat pesan kontak masuk.');
    return { data: [], error, status };
  }
}

export async function fetchContactMessages(token?: string): Promise<ContactMessage[]> {
  const result = await fetchContactMessagesSafe(token);
  return result.data;
}

export async function markContactMessageRead(id: string, token?: string): Promise<void> {
  return http.put<void>(`/api/v1/admin/messages/${encodeURIComponent(id)}/read`, {}, buildAuthOptions(token));
}

export async function deleteContactMessage(id: string, token?: string): Promise<void> {
  return http.delete<void>(`/api/v1/admin/messages/${encodeURIComponent(id)}`, buildAuthOptions(token));
}
