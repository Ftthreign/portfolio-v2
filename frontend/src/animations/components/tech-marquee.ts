import { getGSAP, isClient } from "../utils/gsap-setup";
import { DURATIONS } from "../config/constants";
import { motionConfig } from "../utils/motion-config";

export function initTechMarquee(): (() => void) | undefined {
  if (!isClient()) return;
  const { gsap, ScrollTrigger } = getGSAP();
  if (!gsap || !ScrollTrigger) return;

  const marqueeContainer = document.querySelector(
    ".tech-marquee-container",
  ) as HTMLElement | null;
  const techTrack = document.querySelector(
    ".tech-marquee-track",
  ) as HTMLElement | null;
  const softTrack = document.querySelector(
    ".soft-marquee-track",
  ) as HTMLElement | null;
  const pauseBtn = document.querySelector(
    ".marquee-pause-btn",
  ) as HTMLButtonElement | null;
  const pauseIcon = pauseBtn?.querySelector(".marquee-pause-icon") as HTMLElement | null;
  const pauseLabel = pauseBtn?.querySelector(".marquee-pause-label") as HTMLElement | null;

  if (!marqueeContainer) return;

  const prefersReducedMotion = !motionConfig.shouldAnimate({ essential: true });

  let isPaused = prefersReducedMotion;
  let isInView = true;

  const syncPauseUI = () => {
    if (!pauseBtn) return;
    pauseBtn.setAttribute("aria-pressed", String(isPaused));
    pauseBtn.setAttribute(
      "aria-label",
      isPaused ? "Resume scrolling marquee" : "Pause scrolling marquee",
    );
    if (pauseIcon) pauseIcon.textContent = isPaused ? "▶" : "❚❚";
    if (pauseLabel) pauseLabel.textContent = isPaused ? "Play" : "Pause";
  };

  syncPauseUI();

  if (prefersReducedMotion) {
    return;
  }

  const cleanups: Array<() => void> = [];

  // Track 1: Tech Stack (Scrolls Left)
  let techTween: gsap.core.Tween | null = null;
  if (techTrack) {
    techTween = gsap.to(techTrack, {
      xPercent: -50,
      repeat: -1,
      duration: 26,
      ease: "none",
    });
  }

  // Track 2: Soft Skills (Scrolls Right / Opposite Direction for Dynamic Crossing Effect)
  let softTween: gsap.core.Tween | null = null;
  if (softTrack) {
    gsap.set(softTrack, { xPercent: -50 });
    softTween = gsap.to(softTrack, {
      xPercent: 0,
      repeat: -1,
      duration: 22,
      ease: "none",
    });
  }

  const st = ScrollTrigger.create({
    trigger: marqueeContainer,
    start: "top bottom",
    end: "bottom top",
    onUpdate: (self) => {
      if (isPaused) return;
      const vel = self.getVelocity();
      if (Math.abs(vel) > 10) {
        const speedFactor = 1 + Math.abs(vel) * 0.0012;
        if (techTween) {
          gsap.to(techTween, {
            timeScale: vel < 0 ? -speedFactor : speedFactor,
            duration: 0.25,
            overwrite: "auto",
          });
        }
        if (softTween) {
          gsap.to(softTween, {
            timeScale: vel < 0 ? speedFactor : -speedFactor,
            duration: 0.25,
            overwrite: "auto",
          });
        }
      }
    },
  });

  const onEnter = () => {
    if (isPaused) return;
    if (techTween) gsap.to(techTween, { timeScale: 0.2, duration: DURATIONS.normal, overwrite: "auto" });
    if (softTween) gsap.to(softTween, { timeScale: 0.2, duration: DURATIONS.normal, overwrite: "auto" });
  };

  const onLeave = () => {
    if (isPaused) return;
    if (techTween) gsap.to(techTween, { timeScale: 1, duration: DURATIONS.normal, overwrite: "auto" });
    if (softTween) gsap.to(softTween, { timeScale: 1, duration: DURATIONS.normal, overwrite: "auto" });
  };

  const applyPlaybackState = () => {
    const shouldPause = isPaused || !isInView || document.visibilityState === "hidden";
    if (techTween) techTween.paused(shouldPause);
    if (softTween) softTween.paused(shouldPause);
  };

  const onTogglePause = () => {
    isPaused = !isPaused;
    applyPlaybackState();
    syncPauseUI();
  };

  const onVisibilityChange = () => applyPlaybackState();

  marqueeContainer.addEventListener("mouseenter", onEnter);
  marqueeContainer.addEventListener("mouseleave", onLeave);
  pauseBtn?.addEventListener("click", onTogglePause);
  document.addEventListener("visibilitychange", onVisibilityChange);

  let observer: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(
      (entries) => {
        isInView = Boolean(entries[0]?.isIntersecting);
        applyPlaybackState();
      },
      { threshold: 0.05 },
    );
    observer.observe(marqueeContainer);
  }

  cleanups.push(() => {
    if (techTween) techTween.kill();
    if (softTween) softTween.kill();
    st.kill();
    observer?.disconnect();
    marqueeContainer.removeEventListener("mouseenter", onEnter);
    marqueeContainer.removeEventListener("mouseleave", onLeave);
    pauseBtn?.removeEventListener("click", onTogglePause);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  });

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
