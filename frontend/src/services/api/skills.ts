import { http } from '../httpClient';
import type { ApiResult, Skill, SkillCategory } from '../types';
import { buildAuthOptions, parseApiError } from './helpers';

export async function fetchTechStackSafe(): Promise<ApiResult<string[]>> {
  try {
    const data = await http.get<string[]>('/api/v1/tech-stack');
    return { data: Array.isArray(data) ? data : [], error: null };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Unable to load tech stack from the server.');
    return { data: [], error, status };
  }
}

export async function fetchTechStack(): Promise<string[]> {
  const result = await fetchTechStackSafe();
  return result.data;
}

export async function fetchSkillsSafe(): Promise<ApiResult<SkillCategory[]>> {
  try {
    const data = await http.get<SkillCategory[]>('/api/v1/skills');
    return { data: Array.isArray(data) ? data : [], error: null };
  } catch (err) {
    const { error, status } = parseApiError(err, 'Unable to load technical skills from the server.');
    return { data: [], error, status };
  }
}

export async function fetchSkills(): Promise<SkillCategory[]> {
  const result = await fetchSkillsSafe();
  return result.data;
}

export async function fetchSkillByID(id: string, token?: string): Promise<Skill> {
  return http.get<Skill>(`/api/v1/admin/skills/${encodeURIComponent(id)}`, buildAuthOptions(token));
}

export async function createSkill(payload: Partial<Skill>, token?: string): Promise<Skill> {
  return http.post<Skill>('/api/v1/admin/skills', payload, buildAuthOptions(token));
}

export async function updateSkill(id: string, payload: Partial<Skill>, token?: string): Promise<Skill> {
  return http.put<Skill>(`/api/v1/admin/skills/${encodeURIComponent(id)}`, payload, buildAuthOptions(token));
}

export async function deleteSkill(id: string, token?: string): Promise<void> {
  return http.delete<void>(`/api/v1/admin/skills/${encodeURIComponent(id)}`, buildAuthOptions(token));
}

export async function fetchSkillCategories(token?: string): Promise<SkillCategory[]> {
  try {
    const data = await http.get<SkillCategory[]>('/api/v1/admin/skill-categories', buildAuthOptions(token));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createSkillCategory(payload: Partial<SkillCategory>, token?: string): Promise<SkillCategory> {
  return http.post<SkillCategory>('/api/v1/admin/skill-categories', payload, buildAuthOptions(token));
}

export async function updateSkillCategory(id: string, payload: Partial<SkillCategory>, token?: string): Promise<SkillCategory> {
  return http.put<SkillCategory>(`/api/v1/admin/skill-categories/${encodeURIComponent(id)}`, payload, buildAuthOptions(token));
}

export async function deleteSkillCategory(id: string, token?: string): Promise<void> {
  return http.delete<void>(`/api/v1/admin/skill-categories/${encodeURIComponent(id)}`, buildAuthOptions(token));
}
