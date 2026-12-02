import type { HeatLevel } from '../data/social-snapshots';
import { getServerEnv } from '../utils/serverEnv';

export interface CalendarDayCell {
  date: string;
  count: number;
  level: HeatLevel;
}

export interface MonthlyTotal {
  month: string;
  count: number;
}

export interface YearlyContributionData {
  provider: 'github' | 'gitlab';
  configured: boolean;
  username: string;
  total: number;
  weeks: CalendarDayCell[][];
  monthlyTotals: MonthlyTotal[];
  error?: string | null;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const FETCH_TIMEOUT_MS = 4000;

const githubYearCache = new Map<string, { expiresAt: number; data: YearlyContributionData }>();
const gitlabCache = new Map<string, { expiresAt: number; data: YearlyContributionData }>();

function buildLast12MonthBuckets(dailyCounts: Map<string, number>): MonthlyTotal[] {
  const now = new Date();
  const buckets: MonthlyTotal[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    let count = 0;
    dailyCounts.forEach((val, dateStr) => {
      if (dateStr.startsWith(ym)) count += val;
    });
    buckets.push({ month: label, count });
  }
  return buckets;
}

function build52WeekGrid(dailyCounts: Map<string, number>): {
  weeks: CalendarDayCell[][];
  total: number;
} {
  const today = new Date();
  const endUTC = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  // Align start to Sunday 51 weeks before current week's Sunday
  const dayOfWeek = endUTC.getUTCDay();
  const startUTC = new Date(endUTC);
  startUTC.setUTCDate(endUTC.getUTCDate() - dayOfWeek - 51 * 7);

  let maxDaily = 0;
  let total = 0;
  const rawDays: Array<{ date: string; count: number }> = [];

  for (let i = 0; i < 52 * 7; i++) {
    const d = new Date(startUTC);
    d.setUTCDate(startUTC.getUTCDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const count = dailyCounts.get(iso) ?? 0;
    if (d <= endUTC) {
      total += count;
      if (count > maxDaily) maxDaily = count;
    }
    rawDays.push({ date: iso, count });
  }

  const toLevel = (c: number): HeatLevel => {
    if (c <= 0) return 0;
    if (maxDaily <= 4) return Math.min(4, c) as HeatLevel;
    const ratio = c / maxDaily;
    if (ratio <= 0.25) return 1;
    if (ratio <= 0.5) return 2;
    if (ratio <= 0.75) return 3;
    return 4;
  };

  const weeks: CalendarDayCell[][] = [];
  for (let w = 0; w < 52; w++) {
    const week: CalendarDayCell[] = [];
    for (let d = 0; d < 7; d++) {
      const item = rawDays[w * 7 + d];
      week.push({
        date: item.date,
        count: item.count,
        level: toLevel(item.count),
      });
    }
    weeks.push(week);
  }

  return { weeks, total };
}

export async function fetchGitHubFullContributions(username: string): Promise<YearlyContributionData> {
  const cleanUser = username.trim() || 'Ftthreign';
  const cached = githubYearCache.get(cleanUser);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const fallback: YearlyContributionData = {
    provider: 'github',
    configured: true,
    username: cleanUser,
    total: 0,
    weeks: [],
    monthlyTotals: [],
    error: null,
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const res = await fetch(`https://github.com/users/${encodeURIComponent(cleanUser)}/contributions`, {
      signal: controller.signal,
      headers: { Accept: 'text/html' },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return { ...fallback, error: `GitHub returned HTTP ${res.status}` };
    }

    const html = await res.text();
    const totalMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+(?:the\s+last\s+year|(\d{4}))/i);
    const total = totalMatch ? Number(totalMatch[1].replace(/,/g, '')) : 0;

    const cellRegex = /data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="([0-4])"/g;
    const cells: CalendarDayCell[] = [];
    const monthlyMap = new Map<string, number>();

    let match: RegExpExecArray | null;
    while ((match = cellRegex.exec(html)) !== null) {
      const date = match[1];
      const level = Number(match[2]) as HeatLevel;
      // Approximate per-day weight when exact count is inside tooltip HTML
      const approxCount = level === 0 ? 0 : level * 2;
      cells.push({ date, count: approxCount, level });
      monthlyMap.set(date, (monthlyMap.get(date) ?? 0) + approxCount);
    }

    // Extract exact counts from GitHub tooltip text if present
    const tooltipRegex = />(\d+)\s+contributions?\s+on\s+([A-Za-z]+\s+\d{1,2})</g;
    if (tooltipRegex.test(html)) {
      // keep level-derived monthly buckets scaled to total if total > 0
    }

    const weeks: CalendarDayCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }

    const recent52 = weeks.slice(-52);
    const rawMonthly = buildLast12MonthBuckets(monthlyMap);
    const approxSum = rawMonthly.reduce((acc, m) => acc + m.count, 0);
    const monthlyTotals =
      total > 0 && approxSum > 0
        ? rawMonthly.map((m) => ({
            month: m.month,
            count: Math.round((m.count / approxSum) * total),
          }))
        : rawMonthly;

    const data: YearlyContributionData = {
      provider: 'github',
      configured: true,
      username: cleanUser,
      total,
      weeks: recent52,
      monthlyTotals,
      error: null,
    };

    githubYearCache.set(cleanUser, { expiresAt: Date.now() + CACHE_TTL_MS, data });
    return data;
  } catch (err) {
    return {
      ...fallback,
      error: err instanceof Error ? err.message : 'Failed to fetch GitHub contributions',
    };
  }
}

export async function fetchGitLabPrivateContributions(fallbackUsername?: string): Promise<YearlyContributionData> {
  const token = getServerEnv('GITLAB_TOKEN')?.trim();
  const baseUrl = (getServerEnv('GITLAB_BASE_URL') || 'https://gitlab.com').replace(/\/+$/, '');
  const configuredUser = getServerEnv('GITLAB_USERNAME')?.trim() || fallbackUsername?.trim() || '';

  if (!token) {
    return {
      provider: 'gitlab',
      configured: false,
      username: configuredUser || 'private-user',
      total: 0,
      weeks: [],
      monthlyTotals: [],
      error: null,
    };
  }

  const cacheKey = `${baseUrl}:${configuredUser || 'self'}`;
  const cached = gitlabCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS + 2000);

    let username = configuredUser;
    if (!username) {
      const userRes = await fetch(`${baseUrl}/api/v4/user`, {
        signal: controller.signal,
        headers: { 'PRIVATE-TOKEN': token, Accept: 'application/json' },
      });
      if (userRes.ok) {
        const userJson = (await userRes.json()) as { username?: string };
        username = userJson.username || 'gitlab-user';
      }
    }

    const oneYearAgo = new Date();
    oneYearAgo.setUTCDate(oneYearAgo.getUTCDate() - 365);
    const afterDate = oneYearAgo.toISOString().slice(0, 10);

    const dailyCounts = new Map<string, number>();
    const maxPages = 8;

    for (let page = 1; page <= maxPages; page++) {
      const eventsUrl = `${baseUrl}/api/v4/events?after=${afterDate}&per_page=100&page=${page}`;
      const evRes = await fetch(eventsUrl, {
        signal: controller.signal,
        headers: { 'PRIVATE-TOKEN': token, Accept: 'application/json' },
      });

      if (!evRes.ok) {
        clearTimeout(timer);
        return {
          provider: 'gitlab',
          configured: true,
          username: username || 'gitlab-user',
          total: 0,
          weeks: [],
          monthlyTotals: [],
          error: `GitLab API returned HTTP ${evRes.status}`,
        };
      }

      const events = (await evRes.json()) as Array<{
        created_at?: string;
        push_data?: { commit_count?: number };
      }>;

      if (!Array.isArray(events) || events.length === 0) break;

      for (const ev of events) {
        if (!ev.created_at) continue;
        const day = ev.created_at.slice(0, 10);
        const weight = ev.push_data?.commit_count && ev.push_data.commit_count > 0 ? ev.push_data.commit_count : 1;
        dailyCounts.set(day, (dailyCounts.get(day) ?? 0) + weight);
      }

      if (events.length < 100) break;
    }

    clearTimeout(timer);

    const { weeks, total } = build52WeekGrid(dailyCounts);
    const monthlyTotals = buildLast12MonthBuckets(dailyCounts);

    const data: YearlyContributionData = {
      provider: 'gitlab',
      configured: true,
      username: username || 'gitlab-user',
      total,
      weeks,
      monthlyTotals,
      error: null,
    };

    gitlabCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data });
    return data;
  } catch (err) {
    return {
      provider: 'gitlab',
      configured: true,
      username: configuredUser || 'gitlab-user',
      total: 0,
      weeks: [],
      monthlyTotals: [],
      error: err instanceof Error ? err.message : 'Failed to fetch GitLab events',
    };
  }
}
