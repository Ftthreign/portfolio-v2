import type { SocialLink } from './types';
import {
  getSocialSnapshot,
  type HeatLevel,
  type SocialSnapshot,
} from '../data/social-snapshots';

interface CacheEntry {
  expiresAt: number;
  snapshot: SocialSnapshot;
}

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour server-side cache
const FETCH_TIMEOUT_MS = 3000;
const cache = new Map<string, CacheEntry>();

function getGitHubToken(): string | undefined {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return (
    (typeof import.meta !== 'undefined' && import.meta.env?.GITHUB_TOKEN) ||
    proc?.env?.GITHUB_TOKEN
  );
}

function extractPathSegment(url: string): string | null {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split('/').filter(Boolean);
    return parts[0] || null;
  } catch {
    return null;
  }
}

function parseGitHubContributionsHtml(html: string): {
  total: number;
  year: number;
  weeks: HeatLevel[][];
} | null {
  const totalMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+(?:the\s+last\s+year|(\d{4}))/i);
  const total = totalMatch ? Number(totalMatch[1].replace(/,/g, '')) : 0;
  const year = totalMatch?.[2] ? Number(totalMatch[2]) : new Date().getFullYear();

  const cellRegex = /data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="([0-4])"/g;
  const cells: Array<{ date: string; level: HeatLevel }> = [];
  let match: RegExpExecArray | null;
  while ((match = cellRegex.exec(html)) !== null) {
    cells.push({
      date: match[1],
      level: Number(match[2]) as HeatLevel,
    });
  }

  if (cells.length === 0) return null;

  cells.sort((a, b) => a.date.localeCompare(b.date));

  const weeks: HeatLevel[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    const chunk = cells.slice(i, i + 7).map((c) => c.level);
    while (chunk.length < 7) chunk.push(0);
    weeks.push(chunk);
  }

  return {
    total: total || cells.filter((c) => c.level > 0).length,
    year,
    weeks: weeks.slice(-18),
  };
}

async function fetchGitHubLive(link: SocialLink, fallback: SocialSnapshot): Promise<SocialSnapshot> {
  const username = extractPathSegment(link.url);
  if (!username) return fallback;

  const token = getGitHubToken();
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'portfolio-v2-astro-ssr',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const [userRes, reposRes, contribRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
        headers,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }),
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=8`, {
        headers,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }).catch(() => null),
      fetch(`https://github.com/users/${encodeURIComponent(username)}/contributions`, {
        headers: { 'User-Agent': 'portfolio-v2-astro-ssr' },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }).catch(() => null),
    ]);

    if (!userRes.ok) return fallback;
    const user = (await userRes.json()) as {
      name?: string;
      login?: string;
      avatar_url?: string;
      bio?: string;
      company?: string;
      blog?: string;
      location?: string;
      created_at?: string;
      followers?: number;
      following?: number;
      public_repos?: number;
    };

    let topics = fallback.topics;
    if (reposRes && reposRes.ok) {
      const repos = (await reposRes.json()) as Array<{ language?: string | null }>;
      if (Array.isArray(repos)) {
        const langs = [...new Set(repos.map((r) => r.language).filter((l): l is string => Boolean(l)))].slice(0, 4);
        if (langs.length > 0) topics = langs;
      }
    }

    let contributions = fallback.contributions;
    if (contribRes && contribRes.ok) {
      const html = await contribRes.text();
      const parsed = parseGitHubContributionsHtml(html);
      if (parsed) {
        contributions = parsed;
      }
    }

    const joinedYear = user.created_at ? new Date(user.created_at).getUTCFullYear() : undefined;

    return {
      ...fallback,
      displayName: user.name || user.login || fallback.displayName,
      handle: user.login ? `@${user.login}` : fallback.handle,
      bio: user.bio || fallback.bio,
      affiliation: user.company || fallback.affiliation,
      website: user.blog || fallback.website,
      location: user.location || fallback.location,
      badgeText: joinedYear ? `Since ${joinedYear}` : fallback.badgeText,
      avatarUrl: user.avatar_url || fallback.avatarUrl,
      topics,
      stats: [
        { label: 'followers', value: String(user.followers ?? 0) },
        { label: 'following', value: String(user.following ?? 0) },
        { label: 'repos', value: String(user.public_repos ?? 0) },
      ],
      contributions,
    };
  } catch {
    return fallback;
  }
}

async function fetchOpenGraphMeta(link: SocialLink, fallback: SocialSnapshot): Promise<SocialSnapshot> {
  try {
    const res = await fetch(link.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; PortfolioPreviewBot/1.0)',
        Accept: 'text/html',
      },
      signal: AbortSignal.timeout(2200),
    });
    if (!res.ok) return fallback;

    const html = await res.text();
    const getMeta = (prop: string): string | undefined => {
      const m =
        html.match(new RegExp(`<meta[^>]+property=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i')) ||
        html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${prop}["']`, 'i'));
      return m?.[1];
    };

    const ogImage = getMeta('og:image');
    const ogTitle = getMeta('og:title');
    const ogDesc = getMeta('og:description');

    if (!ogImage && !ogTitle && !ogDesc) return fallback;

    return {
      ...fallback,
      displayName: ogTitle ? ogTitle.split('•')[0].split('|')[0].trim() : fallback.displayName,
      bio: ogDesc || fallback.bio,
      avatarUrl: ogImage && ogImage.startsWith('http') ? ogImage : fallback.avatarUrl,
    };
  } catch {
    return fallback;
  }
}

export async function resolveSocialSnapshots(
  links: SocialLink[],
): Promise<Map<string, SocialSnapshot>> {
  const result = new Map<string, SocialSnapshot>();
  const now = Date.now();

  await Promise.all(
    links.map(async (link) => {
      const cacheKey = `${link.platform}:${link.url}`;
      const cached = cache.get(cacheKey);
      if (cached && cached.expiresAt > now) {
        result.set(link.url, cached.snapshot);
        return;
      }

      const fallback = getSocialSnapshot(link);
      let snapshot = fallback;

      if (fallback.key === 'github') {
        snapshot = await fetchGitHubLive(link, fallback);
      } else if (
        link.url.startsWith('http') &&
        !fallback.avatarUrl?.startsWith('/socials/')
      ) {
        snapshot = await fetchOpenGraphMeta(link, fallback);
      }

      cache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, snapshot });
      result.set(link.url, snapshot);
    }),
  );

  return result;
}
