import type { SkillCategory } from '../services/types';

export function normalizeTechKey(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export function buildSkillIconMap(categories: SkillCategory[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const cat of categories) {
    for (const skill of cat.skills || []) {
      if (!skill.icon_url) continue;
      map.set(skill.name.trim().toLowerCase(), skill.icon_url);
      map.set(normalizeTechKey(skill.name), skill.icon_url);
    }
  }
  return map;
}

export function getSkillIconUrl(map: Map<string, string>, tech: string): string | undefined {
  const trimmed = tech.trim().toLowerCase();
  return map.get(trimmed) ?? map.get(normalizeTechKey(tech));
}
