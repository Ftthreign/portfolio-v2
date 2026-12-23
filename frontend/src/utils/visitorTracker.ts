import { getApiBase } from '../services/httpClient';

const SESSION_KEY = 'ftthreign_tracked_paths';

function getTrackedPaths(): string[] {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function markPathTracked(path: string, existing: string[]): void {
  try {
    const next = [...existing.slice(-24), path];
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function resolveTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

export function initVisitorTracker(): void {
  if (typeof window === 'undefined') return;
  if (navigator.webdriver) return;

  const path = window.location.pathname || '/';
  if (path.startsWith('/cms')) return;

  const tracked = getTrackedPaths();
  if (tracked.includes(path)) return;

  const dispatch = () => {
    const latestTracked = getTrackedPaths();
    if (latestTracked.includes(path)) return;
    markPathTracked(path, latestTracked);

    const apiBase = getApiBase().replace(/\/+$/, '');
    const endpoint = `${apiBase}/api/v1/track`;
    const isDark = document.documentElement.classList.contains('dark');
    const payload = JSON.stringify({
      url: window.location.href,
      path,
      title: document.title || '',
      referrer: document.referrer || '',
      screen: `${window.screen.width}x${window.screen.height}`,
      language: navigator.language || '',
      timezone: resolveTimezone(),
      theme: isDark ? 'Dark' : 'Light',
    });

    try {
      if (typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
        if (navigator.sendBeacon(endpoint, blob)) return;
      }
      void fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Non-critical analytics; fail silently
    }
  };

  // Defer well past LCP/Speed Index so Lighthouse scores stay unaffected
  const schedule = () => {
    window.setTimeout(dispatch, 2000);
  };

  if (document.readyState === 'complete') {
    schedule();
  } else {
    window.addEventListener('load', schedule, { once: true });
  }
}
