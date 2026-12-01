import { getGSAP, isClient } from "../utils/gsap-setup";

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

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  let isPaused = prefersReducedMotion;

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
    if (techTween) gsap.to(techTween, { timeScale: 0.2, duration: 0.4, overwrite: "auto" });
    if (softTween) gsap.to(softTween, { timeScale: 0.2, duration: 0.4, overwrite: "auto" });
  };

  const onLeave = () => {
    if (isPaused) return;
    if (techTween) gsap.to(techTween, { timeScale: 1, duration: 0.4, overwrite: "auto" });
    if (softTween) gsap.to(softTween, { timeScale: 1, duration: 0.4, overwrite: "auto" });
  };

  const onTogglePause = () => {
    isPaused = !isPaused;
    if (techTween) techTween.paused(isPaused);
    if (softTween) softTween.paused(isPaused);
    syncPauseUI();
  };

  marqueeContainer.addEventListener("mouseenter", onEnter);
  marqueeContainer.addEventListener("mouseleave", onLeave);
  pauseBtn?.addEventListener("click", onTogglePause);

  cleanups.push(() => {
    if (techTween) techTween.kill();
    if (softTween) softTween.kill();
    st.kill();
    marqueeContainer.removeEventListener("mouseenter", onEnter);
    marqueeContainer.removeEventListener("mouseleave", onLeave);
    pauseBtn?.removeEventListener("click", onTogglePause);
  });

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
