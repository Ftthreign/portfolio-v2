import { http } from '../httpClient';
import type { SocialLink } from '../types';
import { buildAuthOptions } from './helpers';

export async function fetchSocialLinks(): Promise<SocialLink[]> {
  try {
    const data = await http.get<SocialLink[]>('/api/v1/socials');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createSocialLink(payload: SocialLink, token?: string): Promise<SocialLink> {
  return http.post<SocialLink>('/api/v1/admin/socials', payload, buildAuthOptions(token));
}

export async function updateSocialLink(id: string, payload: SocialLink, token?: string): Promise<SocialLink> {
  return http.put<SocialLink>(`/api/v1/admin/socials/${encodeURIComponent(id)}`, payload, buildAuthOptions(token));
}

export async function deleteSocialLink(id: string, token?: string): Promise<void> {
  return http.delete<void>(`/api/v1/admin/socials/${encodeURIComponent(id)}`, buildAuthOptions(token));
}
