import { http } from '../httpClient';
import { buildAuthOptions } from './helpers';

export interface UploadedImageResult {
  key: string;
  url: string;
}

export async function uploadAdminImage(
  file: File,
  folder = 'general',
  token?: string,
): Promise<UploadedImageResult> {
  const formData = new FormData();
  formData.append('folder', folder);
  formData.append('file', file);
  return http.post<UploadedImageResult>('/api/v1/admin/upload', formData, {
    ...buildAuthOptions(token),
    timeoutMs: 60000,
  });
}
