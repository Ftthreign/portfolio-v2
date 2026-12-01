import { motionConfig } from '../utils/motion-config';
import { createAsciiGlyphRenderer } from './ascii-glyph-renderer';
import { createSkillsCoreScene } from './skills-core-scene';

const FRAME_INTERVAL_MS = 50; // ~20fps

export function initSkillsCoreAscii(): (() => void) | undefined {
  if (typeof window === 'undefined') return;

  const canvas = document.getElementById('skills-core-ascii-canvas') as HTMLCanvasElement | null;
  const sunCore = document.getElementById('solar-sun-core') as HTMLElement | null;
  if (!canvas || !sunCore) return;

  let isDisposed = false;
  let rafId: number | null = null;
  let resizeTimer: number | undefined;

  const renderer = createAsciiGlyphRenderer(canvas, () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  });

  if (!renderer) return;

  const rect = canvas.getBoundingClientRect();
  const initialGrid = renderer.resize(rect.width || 160, rect.height || 160);
  const scene = createSkillsCoreScene(initialGrid.cols, initialGrid.rows);

  const shouldAnimate = motionConfig.shouldAnimate({ essential: true });
  let isDark = document.documentElement.classList.contains('dark');
  let isInView = true;
  let isMenuOpen = false;
  let lastFrameTs = 0;
  let animTime = 0;

  const renderFrame = (time: number) => {
    const pixels = scene.paint(time, isDark);
    renderer.render(pixels, { isDark });
  };

  renderFrame(0);

  const loop = (now: number) => {
    if (isDisposed || !shouldAnimate) return;
    if (!isInView || isMenuOpen || document.visibilityState === 'hidden') {
      rafId = null;
      return;
    }

    if (now - lastFrameTs >= FRAME_INTERVAL_MS) {
      const dt = Math.min(0.1, (now - (lastFrameTs || now)) / 1000);
      lastFrameTs = now;
      animTime += dt;
      renderFrame(animTime);
    }

    rafId = requestAnimationFrame(loop);
  };

  const startLoop = () => {
    if (!shouldAnimate || isDisposed || rafId !== null) return;
    if (!isInView || isMenuOpen || document.visibilityState === 'hidden') return;
    lastFrameTs = performance.now();
    rafId = requestAnimationFrame(loop);
  };

  const stopLoop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') stopLoop();
    else startLoop();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  let intersectionObserver: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        isInView = Boolean(entries[0]?.isIntersecting);
        if (isInView) startLoop();
        else stopLoop();
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(sunCore);
  }

  const themeObserver = new MutationObserver(() => {
    const nextDark = document.documentElement.classList.contains('dark');
    if (nextDark !== isDark) {
      isDark = nextDark;
      renderFrame(animTime);
    }
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (isDisposed) return;
        const nextRect = canvas.getBoundingClientRect();
        if (nextRect.width <= 0 || nextRect.height <= 0) return;
        const nextGrid = renderer.resize(nextRect.width, nextRect.height);
        scene.resize(nextGrid.cols, nextGrid.rows);
        renderFrame(animTime);
      }, 150);
    });
    resizeObserver.observe(sunCore);
  }

  const navOverlay = document.getElementById('nav-fullscreen-overlay');
  let menuObserver: MutationObserver | null = null;
  if (navOverlay) {
    isMenuOpen = navOverlay.getAttribute('aria-hidden') === 'false';
    menuObserver = new MutationObserver(() => {
      const nextOpen = navOverlay.getAttribute('aria-hidden') === 'false';
      if (nextOpen !== isMenuOpen) {
        isMenuOpen = nextOpen;
        if (isMenuOpen) stopLoop();
        else startLoop();
      }
    });
    menuObserver.observe(navOverlay, { attributes: true, attributeFilter: ['aria-hidden'] });
  }

  if (shouldAnimate) {
    startLoop();
  }

  return () => {
    isDisposed = true;
    stopLoop();
    window.clearTimeout(resizeTimer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    intersectionObserver?.disconnect();
    themeObserver.disconnect();
    menuObserver?.disconnect();
    resizeObserver?.disconnect();
    renderer.destroy();
  };
}
