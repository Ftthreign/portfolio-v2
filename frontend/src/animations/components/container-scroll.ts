import { getGSAP, isClient } from "../utils/gsap-setup";
import { EASE_PRESETS } from "../config/constants";

export function initContainerScrollAnimations(): (() => void) | undefined {
  if (!isClient()) return;
  const { gsap, ScrollTrigger } = getGSAP();
  if (!gsap || !ScrollTrigger) return;

  const wrappers = document.querySelectorAll<HTMLElement>(".container-scroll-wrapper");
  const stickyPreview = document.getElementById("project-sticky-preview");
  const overviewGrid = document.getElementById("project-overview-grid");
  if (!wrappers.length && !stickyPreview) return;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    wrappers.forEach((wrapper) => {
      const card = wrapper.querySelector<HTMLElement>(".container-scroll-card");
      if (card) gsap.set(card, { rotateX: 0, scale: 1 });
    });
    if (stickyPreview) {
      gsap.set(stickyPreview, { opacity: 1, y: 0, scale: 1 });
    }
    return;
  }

  const cleanups: Array<() => void> = [];

  wrappers.forEach((wrapper) => {
    const card = wrapper.querySelector<HTMLElement>(".container-scroll-card");
    const header = wrapper.querySelector<HTMLElement>(".container-scroll-header");

    if (!card) return;

    // Set initial 3D transform properties
    gsap.set(card, {
      rotateX: 25,
      scale: 0.82,
      transformPerspective: 1000,
      transformOrigin: "center top",
      force3D: true,
    });

    if (header) {
      gsap.set(header, {
        y: 0,
        force3D: true,
      });
    }

    // Create ScrollTrigger timeline for 3D unfold
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: wrapper,
        start: "top top+=80px",
        end: "bottom center",
        scrub: 0.8,
        invalidateOnRefresh: true,
      },
    });

    tl.to(
      card,
      {
        rotateX: 0,
        scale: 1,
        ease: EASE_PRESETS.smoothOut,
        force3D: true,
      },
      0
    );

    if (header) {
      tl.to(
        header,
        {
          y: -70,
          scale: 0.96,
          ease: EASE_PRESETS.smoothOut,
          force3D: true,
        },
        0
      );
    }

    if (tl.scrollTrigger) {
      cleanups.push(() => tl.scrollTrigger?.kill());
    }
  });

  // Desktop-only FLIP-style position transition from Hero card -> sticky left preview
  if (stickyPreview && overviewGrid && window.innerWidth >= 1024) {
    const heroCard = wrappers[0]?.querySelector<HTMLElement>(".container-scroll-card") || null;

    gsap.set(stickyPreview, {
      opacity: 0,
      x: 0,
      y: 0,
      scale: 1,
      transformOrigin: "center center",
      force3D: true,
    });

    const getHeroToStickyDelta = () => {
      if (!heroCard) return { dx: 0, dy: -120, scale: 1.2 };
      const from = heroCard.getBoundingClientRect();
      const to = stickyPreview.getBoundingClientRect();
      if (from.width === 0 || to.width === 0) return { dx: 0, dy: -120, scale: 1.2 };
      return {
        dx: from.left + from.width / 2 - (to.left + to.width / 2),
        dy: from.top + from.height / 2 - (to.top + to.height / 2),
        scale: Math.min(Math.max(from.width / to.width, 1), 2.4),
      };
    };

    const previewTrigger = ScrollTrigger.create({
      trigger: overviewGrid,
      start: "top 78%",
      onEnter: () => {
        gsap.set(stickyPreview, { x: 0, y: 0, scale: 1 });
        const { dx, dy, scale } = getHeroToStickyDelta();
        gsap.fromTo(
          stickyPreview,
          { x: dx, y: dy, scale, opacity: 0.75, force3D: true },
          {
            x: 0,
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.65,
            ease: EASE_PRESETS.powerOut,
            overwrite: "auto",
            force3D: true,
          }
        );
        if (heroCard) {
          gsap.to(heroCard, {
            opacity: 0.2,
            duration: 0.35,
            ease: EASE_PRESETS.powerOut,
            overwrite: "auto",
          });
        }
      },
      onLeaveBack: () => {
        gsap.set(stickyPreview, { x: 0, y: 0, scale: 1 });
        const { dx, dy, scale } = getHeroToStickyDelta();
        gsap.to(stickyPreview, {
          x: dx,
          y: dy,
          scale,
          opacity: 0,
          duration: 0.45,
          ease: EASE_PRESETS.powerOut,
          overwrite: "auto",
          force3D: true,
        });
        if (heroCard) {
          gsap.to(heroCard, {
            opacity: 1,
            duration: 0.35,
            ease: EASE_PRESETS.powerOut,
            overwrite: "auto",
          });
        }
      },
    });
    cleanups.push(() => previewTrigger.kill());
  }

  return () => {
    cleanups.forEach((cleanup) => cleanup());
  };
}
