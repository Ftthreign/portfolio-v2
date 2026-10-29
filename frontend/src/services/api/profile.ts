import { http } from '../httpClient';
import type { Profile } from '../types';
import { buildAuthOptions } from './helpers';

export async function fetchProfile(): Promise<Profile> {
  return http.get<Profile>('/api/v1/profile');
}

export async function updateProfile(payload: Partial<Profile>, token?: string): Promise<Profile> {
  return http.put<Profile>('/api/v1/admin/profile', payload, buildAuthOptions(token));
}
