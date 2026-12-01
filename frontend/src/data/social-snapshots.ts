import type { SocialLink } from '../services/types';
import generatedSnapshots from './social-snapshots.generated.json';

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface SocialSnapshot {
  platform: string;
  key: 'github' | 'linkedin' | 'instagram' | 'threads' | 'x' | 'generic';
  displayName: string;
  handle: string;
  bio?: string;
  affiliation?: string;
  website?: string;
  location?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  bannerClass: string;
  badgeText?: string;
  stats?: Array<{ label: string; value: string }>;
  topics?: string[];
  contributions?: {
    total: number;
    year: number;
    weeks: HeatLevel[][];
  };
}

function extractHandle(url: string, fallback: string): string {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length > 0) {
      const last = parts[parts.length - 1];
      return last.startsWith('@') ? last : `@${last}`;
    }
  } catch {
    // fallback below
  }
  return fallback;
}

const SNAPSHOT_PRESETS: Record<string, Omit<SocialSnapshot, 'platform'>> = {
  github: {
    key: 'github',
    displayName: 'GitHub',
    handle: '@Ftthreign',
    bannerClass: 'from-slate-900 via-governor-bay-950 to-slate-900',
  },
  linkedin: {
    key: 'linkedin',
    displayName: 'LinkedIn',
    handle: 'in/fadhil-abdul-fattah',
    bannerClass: 'from-governor-bay-700 via-governor-bay-600 to-sky-500',
  },
  instagram: {
    key: 'instagram',
    displayName: 'Instagram',
    handle: '@ftthreign',
    bannerClass: 'from-fuchsia-600 via-rose-500 to-amber-400',
  },
  threads: {
    key: 'threads',
    displayName: 'Threads',
    handle: '@ftthreign',
    bannerClass: 'from-slate-900 via-slate-800 to-governor-bay-900',
  },
  x: {
    key: 'x',
    displayName: 'X',
    handle: '@ftthreign',
    bannerClass: 'from-slate-950 via-slate-900 to-governor-bay-950',
  },
};

export function getSocialSnapshot(link: SocialLink): SocialSnapshot {
  const lower = (link.platform || '').toLowerCase();
  let presetKey: SocialSnapshot['key'] = 'generic';

  if (lower.includes('github')) presetKey = 'github';
  else if (lower.includes('linkedin')) presetKey = 'linkedin';
  else if (lower.includes('instagram')) presetKey = 'instagram';
  else if (lower.includes('threads')) presetKey = 'threads';
  else if (lower === 'x' || lower.includes('twitter')) presetKey = 'x';

  const preset = SNAPSHOT_PRESETS[presetKey];
  const saved = (generatedSnapshots as Record<string, Partial<SocialSnapshot>>)[presetKey];
  if (preset) {
    const derivedHandle =
      presetKey === 'linkedin'
        ? extractHandle(link.url, preset.handle).replace(/^@/, 'in/')
        : extractHandle(link.url, preset.handle);
    return {
      platform: link.platform,
      ...preset,
      handle: derivedHandle,
      ...saved,
    };
  }

  return {
    platform: link.platform,
    key: 'generic',
    displayName: link.platform,
    handle: extractHandle(link.url, `@${lower || 'ftthreign'}`),
    bannerClass: 'from-governor-bay-700 via-governor-bay-600 to-slate-900',
  };
}
