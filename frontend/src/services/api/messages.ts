import { http } from '../httpClient';
import type { ContactMessage, ContactMessagePayload, ContactMessageResponse } from '../types';
import { extractData, buildAuthOptions } from './helpers';

export async function sendContactMessage(
  payload: ContactMessagePayload
): Promise<ContactMessageResponse> {
  return http.post<ContactMessageResponse>('/api/v1/contact', payload);
}

export async function fetchContactMessages(token?: string): Promise<ContactMessage[]> {
  try {
    const data = await http.get<any>('/api/v1/admin/messages', buildAuthOptions(token));
    return extractData<ContactMessage>(data);
  } catch {
    return [];
  }
}

export async function markContactMessageRead(id: string, token?: string): Promise<void> {
  return http.put<void>(`/api/v1/admin/messages/${encodeURIComponent(id)}/read`, {}, buildAuthOptions(token));
}

export async function deleteContactMessage(id: string, token?: string): Promise<void> {
  return http.delete<void>(`/api/v1/admin/messages/${encodeURIComponent(id)}`, buildAuthOptions(token));
}
