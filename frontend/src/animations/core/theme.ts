import { isClient } from '../utils/gsap-setup';
import { SELECTORS } from '../config/constants';

export function initThemeToggle(): (() => void) | undefined {
  if (!isClient()) return;

  const themeBtns = document.querySelectorAll<HTMLElement>(SELECTORS.theme.toggleBtn);
  const menuOverlay = document.querySelector(SELECTORS.theme.overlay) as HTMLElement | null;
  let shiftTimer: number | undefined;

  const syncThemeState = () => {
    const isDarkSite = document.documentElement.classList.contains('dark');

    if (menuOverlay) {
      if (isDarkSite) {
        menuOverlay.classList.remove('bg-slate-950/95', 'text-slate-100');
        menuOverlay.classList.add('bg-slate-50/95', 'text-slate-900', 'overlay-light-theme');
      } else {
        menuOverlay.classList.remove('bg-slate-50/95', 'text-slate-900', 'overlay-light-theme');
        menuOverlay.classList.add('bg-slate-950/95', 'text-slate-100');
      }
    }

    themeBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(isDarkSite));
      btn.setAttribute(
        'aria-label',
        isDarkSite ? 'Theme: Dark. Switch to light.' : 'Theme: Light. Switch to dark.',
      );
    });
  };

  let savedTheme: string | null = null;
  try {
    savedTheme = localStorage.getItem('theme');
  } catch {
    savedTheme = null;
  }

  if (
    savedTheme === 'dark' ||
    (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)
  ) {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }

  syncThemeState();

  const cleanups: Array<() => void> = [];

  themeBtns.forEach((btn) => {
    const onToggle = () => {
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const root = document.documentElement;

      if (!prefersReduced) {
        root.classList.add('theme-shifting');
        window.clearTimeout(shiftTimer);
        shiftTimer = window.setTimeout(() => {
          root.classList.remove('theme-shifting');
        }, 650);
      }

      root.classList.toggle('dark');
      const isDarkNow = root.classList.contains('dark');
      try {
        localStorage.setItem('theme', isDarkNow ? 'dark' : 'light');
      } catch {
        // Storage can be blocked in private browsing; choice still holds for this session
      }
      syncThemeState();
    };

    btn.addEventListener('click', onToggle);
    cleanups.push(() => btn.removeEventListener('click', onToggle));
  });

  return () => {
    window.clearTimeout(shiftTimer);
    cleanups.forEach((fn) => fn());
  };
}
