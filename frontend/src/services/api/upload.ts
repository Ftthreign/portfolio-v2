import { http } from '../httpClient';
import { buildAuthOptions } from './helpers';

export interface UploadedImageResult {
  key: string;
  url: string;
}

export async function uploadAdminImage(file: File, token?: string): Promise<UploadedImageResult> {
  const formData = new FormData();
  formData.append('file', file);
  return http.post<UploadedImageResult>('/api/v1/admin/upload', formData, buildAuthOptions(token));
}
