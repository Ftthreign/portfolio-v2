import { getGSAP, isClient } from "../utils/gsap-setup";
import { EASE_PRESETS, DURATIONS, DISTANCES, SELECTORS, STAGGER } from "../config/constants";
import { motionConfig } from "../utils/motion-config";

export function initFeaturedProjectsAnimations(): (() => void) | undefined {
  if (!isClient()) return;
  const { gsap, ScrollTrigger } = getGSAP();
  if (!gsap) return;

  const section = document.querySelector(
    SELECTORS.projects.section,
  ) as HTMLElement | null;
  if (!section) return;

  if (!motionConfig.shouldAnimate({ essential: true })) {
    const headerElements = section.querySelectorAll<HTMLElement>(".gsap-reveal");
    const cards = section.querySelectorAll<HTMLElement>(".project-card-anim");
    if (headerElements.length) gsap.set(headerElements, { opacity: 1, y: 0 });
    if (cards.length) gsap.set(cards, { opacity: 1, y: 0, scale: 1 });
    return;
  }

  const cleanups: Array<() => void> = [];

  const cards = section.querySelectorAll<HTMLElement>(".project-card-anim");
  if (cards.length > 0 && ScrollTrigger) {
    const staggerVal = Math.min(STAGGER.normal, 0.48 / cards.length);
    const cardsTween = gsap.fromTo(
      cards,
      { opacity: 0, y: DISTANCES.lg, scale: 0.96 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: DURATIONS.medium,
        stagger: staggerVal,
        ease: EASE_PRESETS.springGentle,
        scrollTrigger: {
          trigger: section,
          start: "top 78%",
          once: true,
        },
      },
    );
    if (cardsTween.scrollTrigger) {
      cleanups.push(() => cardsTween.scrollTrigger?.kill());
    }
  }

  if (
    window.innerWidth >= 1024 &&
    motionConfig.shouldAnimate() &&
    !motionConfig.isTouchPointer()
  ) {
    const cardElements =
      section.querySelectorAll<HTMLElement>(".project-card-tilt");
    cardElements.forEach((card) => {
      const img = card.querySelector<HTMLElement>(".project-tilt-target");
      if (!img) return;

      gsap.set(img, { transformPerspective: 1000 });
      const rotYTo = gsap.quickTo(img, "rotateY", {
        duration: DURATIONS.fast,
        ease: EASE_PRESETS.powerOut,
      });
      const rotXTo = gsap.quickTo(img, "rotateX", {
        duration: DURATIONS.fast,
        ease: EASE_PRESETS.powerOut,
      });
      const scaleTo = gsap.quickTo(img, "scale", {
        duration: DURATIONS.fast,
        ease: EASE_PRESETS.powerOut,
      });

      const onMouseMove = (e: MouseEvent) => {
        const rect = card.getBoundingClientRect();
        const normX = (e.clientX - rect.left) / rect.width - 0.5;
        const normY = (e.clientY - rect.top) / rect.height - 0.5;

        rotYTo(normX * 10);
        rotXTo(-normY * 10);
        scaleTo(1.04);
      };

      const onMouseLeave = () => {
        rotYTo(0);
        rotXTo(0);
        scaleTo(1);
      };

      card.addEventListener("mousemove", onMouseMove, { passive: true });
      card.addEventListener("mouseleave", onMouseLeave);
      cleanups.push(() => {
        card.removeEventListener("mousemove", onMouseMove);
        card.removeEventListener("mouseleave", onMouseLeave);
      });
    });
  }

  const ctaButtons = section.querySelectorAll<HTMLElement>(".project-cta-btn");
  ctaButtons.forEach((btn) => {
    const arrow = btn.querySelector<HTMLElement>(".project-cta-arrow");
    if (!arrow) return;

    const onEnter = () => {
      gsap.to(arrow, {
        x: 6,
        duration: DURATIONS.fast,
        ease: EASE_PRESETS.powerOut,
      });
    };

    const onLeave = () => {
      gsap.to(arrow, {
        x: 0,
        duration: DURATIONS.fast,
        ease: EASE_PRESETS.powerOut,
      });
    };

    btn.addEventListener("mouseenter", onEnter);
    btn.addEventListener("mouseleave", onLeave);
    cleanups.push(() => {
      btn.removeEventListener("mouseenter", onEnter);
      btn.removeEventListener("mouseleave", onLeave);
    });
  });

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
