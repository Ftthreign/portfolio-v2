import { motionConfig } from '../utils/motion-config';
import { createAsciiGlyphRenderer } from './ascii-glyph-renderer';
import {
  createMountainObservatoryScene,
  getJakartaHour,
  getTimePalette,
} from './ascii-scene';

const DESKTOP_FRAME_MS = 50; // ~20fps
const MOBILE_FRAME_MS = 66; // ~15fps for low mobile CPU/GPU load

export function initHeroAsciiBackdrop(): (() => void) | undefined {
  if (typeof window === 'undefined') return;

  const canvas = document.getElementById('hero-ascii-canvas') as HTMLCanvasElement | null;
  const heroSection = document.querySelector('.hero-section') as HTMLElement | null;
  if (!canvas || !heroSection) return;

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
  const initialGrid = renderer.resize(rect.width, rect.height);
  const scene = createMountainObservatoryScene(initialGrid.cols, initialGrid.rows);

  const syncQuietZone = (canvasRect: DOMRect) => {
    const headlineBlock = heroSection.querySelector('.hero-content > .hero-anim-item') as HTMLElement | null;
    if (!headlineBlock || canvasRect.width <= 0 || canvasRect.height <= 0) return;
    const hRect = headlineBlock.getBoundingClientRect();
    const cx = (hRect.left + hRect.width * 0.5 - canvasRect.left) / canvasRect.width;
    const cy = (hRect.top + hRect.height * 0.5 - canvasRect.top) / canvasRect.height;
    const rx = Math.max(0.16, Math.min(0.28, (hRect.width * 0.34) / canvasRect.width));
    const ry = Math.max(0.10, Math.min(0.18, (hRect.height * 0.48) / canvasRect.height));
    renderer.setQuietZone(cx, cy, rx, ry);
  };
  syncQuietZone(rect);

  const shouldAnimate = !renderer.isSoftware && motionConfig.shouldAnimate({ essential: true });
  const isTouch = motionConfig.isTouchPointer();
  const frameIntervalMs = isTouch || rect.width < 768 ? MOBILE_FRAME_MS : DESKTOP_FRAME_MS;

  let isDark = document.documentElement.classList.contains('dark');
  let isInView = true;
  let isMenuOpen = false;
  let lastFrameTs = 0;
  let animTime = 0;
  let startDelayTimer: number | undefined;

  let palette = getTimePalette(getJakartaHour());
  const paletteTimer = window.setInterval(() => {
    palette = getTimePalette(getJakartaHour());
  }, 60_000);

  const renderFrame = (time: number) => {
    const pixels = scene.paint(time, isDark, palette);
    renderer.render(pixels, {
      isDark,
    });
  };

  // Initial static frame immediately
  renderFrame(0);

  const loop = (now: number) => {
    if (isDisposed || !shouldAnimate) return;
    if (!isInView || isMenuOpen || document.visibilityState === 'hidden') {
      rafId = null;
      return;
    }

    if (now - lastFrameTs >= frameIntervalMs) {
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

  // Visibility pause
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      stopLoop();
    } else {
      startLoop();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  // Viewport intersection pause
  let intersectionObserver: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        isInView = Boolean(entries[0]?.isIntersecting);
        if (isInView) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.02 },
    );
    intersectionObserver.observe(heroSection);
  }

  // Theme change sync
  const themeObserver = new MutationObserver(() => {
    const nextDark = document.documentElement.classList.contains('dark');
    if (nextDark !== isDark) {
      isDark = nextDark;
      if (!shouldAnimate || rafId === null) {
        renderFrame(animTime);
      }
    }
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });

  // 150ms debounced ResizeObserver
  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (isDisposed) return;
        const nextRect = canvas.getBoundingClientRect();
        const nextGrid = renderer.resize(nextRect.width, nextRect.height);
        scene.resize(nextGrid.cols, nextGrid.rows);
        syncQuietZone(nextRect);
        renderFrame(animTime);
      }, 150);
    });
    resizeObserver.observe(heroSection);
  }

  // Pause ASCII canvas while fullscreen menu overlay is open (prevents mobile GPU contention)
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

  // Defer continuous loop until first user interaction (or post-TTI window) so TBT stays near zero
  const interactionEvents = ['pointerdown', 'pointermove', 'scroll', 'keydown', 'touchstart'] as const;
  let onInteract: (() => void) | undefined;

  if (shouldAnimate) {
    const activateLoop = () => {
      window.clearTimeout(startDelayTimer);
      if (onInteract) {
        interactionEvents.forEach((evt) => window.removeEventListener(evt, onInteract!));
        onInteract = undefined;
      }
      if (!isDisposed) startLoop();
    };
    onInteract = activateLoop;
    interactionEvents.forEach((evt) => window.addEventListener(evt, activateLoop, { once: true, passive: true }));
    startDelayTimer = window.setTimeout(activateLoop, 4500);
  }

  return () => {
    isDisposed = true;
    stopLoop();
    if (onInteract) {
      interactionEvents.forEach((evt) => window.removeEventListener(evt, onInteract!));
      onInteract = undefined;
    }
    window.clearInterval(paletteTimer);
    window.clearTimeout(resizeTimer);
    window.clearTimeout(startDelayTimer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    intersectionObserver?.disconnect();
    themeObserver.disconnect();
    menuObserver?.disconnect();
    resizeObserver?.disconnect();
    renderer.destroy();
  };
}
