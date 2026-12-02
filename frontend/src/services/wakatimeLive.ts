import { getServerEnv } from "../utils/serverEnv";

export interface WakaDailyHours {
  date: string;
  label: string;
  hours: number;
}

export interface WakaMetricSlice {
  name: string;
  percent: number;
  text: string;
}

export interface WakaTimeDashboardData {
  configured: boolean;
  totalHuman: string;
  dailyAvgHuman: string;
  bestDay: { date: string; text: string } | null;
  dailyHours: WakaDailyHours[];
  topLanguages: WakaMetricSlice[];
  topEditors: WakaMetricSlice[];
  topProjects: WakaMetricSlice[];
  categories: WakaMetricSlice[];
  error?: string | null;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const FETCH_TIMEOUT_MS = 4000;
let cachedWaka: { expiresAt: number; data: WakaTimeDashboardData } | null =
  null;

function getLast7DaysRange(): { start: string; end: string } {
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(end.getUTCDate() - 6);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

export async function fetchWakaTimeDashboard(): Promise<WakaTimeDashboardData> {
  const token =
    getServerEnv("WAKATIME_TOKEN") || getServerEnv("WAKATIME_API_KEY");
  if (!token) {
    return {
      configured: false,
      totalHuman: "0 hrs",
      dailyAvgHuman: "0 mins",
      bestDay: null,
      dailyHours: [],
      topLanguages: [],
      topEditors: [],
      topProjects: [],
      categories: [],
      error: null,
    };
  }

  if (cachedWaka && cachedWaka.expiresAt > Date.now()) {
    return cachedWaka.data;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const headers = {
      Accept: "application/json",
      "User-Agent": "portfolio-v2-cms/1.0",
    };
    const { start, end } = getLast7DaysRange();
    const encodedKey = encodeURIComponent(token);

    const [statsRes, summariesRes, allTimeRes] = await Promise.all([
      fetch(
        `https://api.wakatime.com/api/v1/users/current/stats/last_7_days?api_key=${encodedKey}`,
        {
          signal: controller.signal,
          headers,
        },
      ),
      fetch(
        `https://api.wakatime.com/api/v1/users/current/summaries?start=${start}&end=${end}&api_key=${encodedKey}`,
        {
          signal: controller.signal,
          headers,
        },
      ),
      fetch(
        `https://api.wakatime.com/api/v1/users/current/all_time_since_today?api_key=${encodedKey}`,
        {
          signal: controller.signal,
          headers,
        },
      ),
    ]);

    clearTimeout(timer);

    if (!statsRes.ok && !summariesRes.ok) {
      let detail = "";
      try {
        const errJson = (await statsRes.json()) as {
          error?: string;
          message?: string;
        };
        detail = errJson.error || errJson.message || "";
      } catch {
        // ignore non-JSON body
      }
      return {
        configured: true,
        totalHuman: "0 hrs",
        dailyAvgHuman: "0 mins",
        bestDay: null,
        dailyHours: [],
        topLanguages: [],
        topEditors: [],
        topProjects: [],
        categories: [],
        error: `WakaTime returned HTTP ${statsRes.status}${detail ? ` (${detail})` : ""}`,
      };
    }

    let totalHuman = "0 hrs";
    let dailyAvgHuman = "0 mins";
    let allTimeHuman = "";
    let bestDay: { date: string; text: string } | null = null;
    let topLanguages: WakaMetricSlice[] = [];
    let topEditors: WakaMetricSlice[] = [];
    let topProjects: WakaMetricSlice[] = [];
    let categories: WakaMetricSlice[] = [];

    const mapSlices = (
      arr: Array<{ name: string; percent: number; text: string }> | undefined,
      limit: number,
    ): WakaMetricSlice[] =>
      (arr || []).slice(0, limit).map((item) => ({
        name: item.name,
        percent: Math.round(item.percent * 10) / 10,
        text: item.text,
      }));

    if (statsRes.ok) {
      const statsJson = (await statsRes.json()) as {
        data?: {
          human_readable_total_including_other_language?: string;
          human_readable_total?: string;
          human_readable_daily_average?: string;
          best_day?: { date?: string; text?: string };
          languages?: Array<{ name: string; percent: number; text: string }>;
          editors?: Array<{ name: string; percent: number; text: string }>;
          projects?: Array<{ name: string; percent: number; text: string }>;
          categories?: Array<{ name: string; percent: number; text: string }>;
        };
      };
      const d = statsJson.data;
      if (d) {
        totalHuman =
          d.human_readable_total_including_other_language ||
          d.human_readable_total ||
          "0 hrs";
        dailyAvgHuman = d.human_readable_daily_average || "0 mins";
        if (d.best_day?.date && d.best_day?.text) {
          bestDay = { date: d.best_day.date, text: d.best_day.text };
        }
        topLanguages = mapSlices(d.languages, 6);
        topEditors = mapSlices(d.editors, 4);
        topProjects = mapSlices(d.projects, 5);
        categories = mapSlices(d.categories, 4);
      }
    }

    if (allTimeRes.ok) {
      const allTimeJson = (await allTimeRes.json()) as {
        data?: { text?: string };
      };
      allTimeHuman = allTimeJson.data?.text || "";
    }

    let dailyHours: WakaDailyHours[] = [];
    if (summariesRes.ok) {
      const sumJson = (await summariesRes.json()) as {
        data?: Array<{
          range?: { date?: string };
          grand_total?: { total_seconds?: number };
        }>;
      };
      dailyHours = (sumJson.data || []).map((day) => {
        const dateStr = day.range?.date || "";
        const secs = day.grand_total?.total_seconds || 0;
        const parsed = dateStr ? new Date(`${dateStr}T00:00:00Z`) : new Date();
        const label = parsed.toLocaleDateString("en-US", {
          weekday: "short",
          timeZone: "UTC",
        });
        return {
          date: dateStr,
          label,
          hours: Math.round((secs / 3600) * 100) / 100,
        };
      });
    }

    const result: WakaTimeDashboardData = {
      configured: true,
      totalHuman,
      dailyAvgHuman,
      bestDay,
      dailyHours,
      topLanguages,
      topEditors,
      topProjects,
      categories,
      error: null,
    };

    cachedWaka = { expiresAt: Date.now() + CACHE_TTL_MS, data: result };
    return result;
  } catch (err) {
    return {
      configured: true,
      totalHuman: "0 hrs",
      dailyAvgHuman: "0 mins",
      bestDay: null,
      dailyHours: [],
      topLanguages: [],
      topEditors: [],
      topProjects: [],
      categories: [],
      error:
        err instanceof Error ? err.message : "Failed to fetch WakaTime stats",
    };
  }
}
