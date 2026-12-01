import { getGSAP, isClient } from "../utils/gsap-setup";
import {
  EASE_PRESETS,
  DURATIONS,
  SELECTORS,
  ROLES_LIST,
} from "../config/constants";
import { motionConfig } from "../utils/motion-config";

export function initHeroInteractiveAnimations(): (() => void) | undefined {
  if (!isClient()) return;
  const { gsap } = getGSAP();
  if (!gsap) return;

  const heroSection = document.querySelector(
    SELECTORS.hero.section,
  ) as HTMLElement | null;
  const heroPortrait = document.querySelector(
    SELECTORS.hero.portrait,
  ) as HTMLElement | null;
  const ambientGlow = document.querySelector(
    SELECTORS.hero.glow,
  ) as HTMLElement | null;
  const animItems = document.querySelectorAll(SELECTORS.hero.animItems);

  if (!heroSection) return;

  if (!motionConfig.shouldAnimate({ essential: true })) {
    gsap.set(animItems, { opacity: 1, y: 0 });
    return;
  }

  const cleanups: Array<() => void> = [];

  const heroTitle = document.querySelector(
    SELECTORS.hero.titleSplit,
  ) as HTMLElement | null;
  if (heroTitle && !heroTitle.dataset.splitDone) {
    const originalHtml = heroTitle.innerHTML;
    const originalText = (heroTitle.textContent || "").trim();
    if (originalText) {
      heroTitle.setAttribute("aria-label", originalText);
    }
    heroTitle.dataset.splitDone = "true";

    const result: string[] = [];
    const processNode = (node: Node, parentClasses: string = "") => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent || "";
        for (const char of text) {
          const classAttr = parentClasses
            ? `char-span inline-block ${parentClasses}`
            : "char-span inline-block";
          result.push(
            `<span class="${classAttr}" aria-hidden="true">${char === " " ? "&nbsp;" : char}</span>`,
          );
        }
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as HTMLElement;
        const classes = el.className || "";
        el.childNodes.forEach((child) => processNode(child, classes));
      }
    };

    heroTitle.childNodes.forEach((child) => processNode(child));
    heroTitle.innerHTML = result.join("");

    const charSpans = heroTitle.querySelectorAll(".char-span");
    gsap.fromTo(
      charSpans,
      { opacity: 0.3, y: 15, rotateX: -20 },
      {
        opacity: 1,
        y: 0,
        rotateX: 0,
        duration: DURATIONS.normal,
        stagger: 0.015,
        ease: EASE_PRESETS.powerOut,
        delay: 0.05,
      },
    );

    cleanups.push(() => {
      heroTitle.innerHTML = originalHtml;
      delete heroTitle.dataset.splitDone;
      heroTitle.removeAttribute("aria-label");
    });
  }

  const rotatingTarget = document.querySelector(
    SELECTORS.hero.roleTarget,
  ) as HTMLElement | null;
  let intervalId: ReturnType<typeof setInterval> | null = null;
  let isHeroVisible = true;

  if (rotatingTarget && !rotatingTarget.dataset.rotatingActive) {
    rotatingTarget.dataset.rotatingActive = "true";
    let roleIndex = 0;

    const cycleRole = () => {
      if (document.visibilityState === "hidden" || !isHeroVisible) return;
      roleIndex = (roleIndex + 1) % ROLES_LIST.length;
      const nextRole = ROLES_LIST[roleIndex];

      gsap.to(rotatingTarget, {
        y: -36,
        opacity: 0,
        filter: "blur(8px)",
        duration: DURATIONS.normal,
        ease: EASE_PRESETS.powerIn,
        onComplete: () => {
          rotatingTarget.innerText = nextRole;
          gsap.set(rotatingTarget, { y: 36, opacity: 0, filter: "blur(8px)" });
          gsap.to(rotatingTarget, {
            y: 0,
            opacity: 1,
            filter: "blur(0px)",
            duration: DURATIONS.medium,
            ease: EASE_PRESETS.springGentle,
          });
        },
      });
    };

    const startCarousel = () => {
      if (intervalId) return;
      intervalId = setInterval(cycleRole, DURATIONS.carouselInterval);
    };

    const stopCarousel = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        stopCarousel();
      } else if (isHeroVisible) {
        startCarousel();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    cleanups.push(() => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stopCarousel();
      delete rotatingTarget.dataset.rotatingActive;
    });

    if (typeof IntersectionObserver !== "undefined") {
      const obs = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isHeroVisible = Boolean(entry?.isIntersecting);
          if (isHeroVisible && document.visibilityState !== "hidden") {
            startCarousel();
          } else {
            stopCarousel();
          }
        },
        { threshold: 0.05 },
      );
      obs.observe(heroSection);
      cleanups.push(() => obs.disconnect());
    }

    startCarousel();
  }

  if (animItems.length > 0) {
    gsap.fromTo(
      animItems,
      { opacity: 0.5, y: 15 },
      {
        opacity: 1,
        y: 0,
        duration: DURATIONS.normal,
        stagger: 0.05,
        ease: EASE_PRESETS.smoothOut,
      },
    );
  }

  if (
    window.innerWidth >= 1024 &&
    motionConfig.shouldAnimate() &&
    !motionConfig.isTouchPointer()
  ) {
    if (heroPortrait) {
      gsap.set(heroPortrait, { transformPerspective: 1000 });
    }

    const portraitRotY = heroPortrait
      ? gsap.quickTo(heroPortrait, "rotateY", {
          duration: DURATIONS.medium,
          ease: EASE_PRESETS.powerOut,
        })
      : null;
    const portraitRotX = heroPortrait
      ? gsap.quickTo(heroPortrait, "rotateX", {
          duration: DURATIONS.medium,
          ease: EASE_PRESETS.powerOut,
        })
      : null;
    const portraitX = heroPortrait
      ? gsap.quickTo(heroPortrait, "x", {
          duration: DURATIONS.medium,
          ease: EASE_PRESETS.powerOut,
        })
      : null;
    const portraitY = heroPortrait
      ? gsap.quickTo(heroPortrait, "y", {
          duration: DURATIONS.medium,
          ease: EASE_PRESETS.powerOut,
        })
      : null;

    const glowX = ambientGlow
      ? gsap.quickTo(ambientGlow, "x", {
          duration: DURATIONS.lag,
          ease: EASE_PRESETS.softLag,
        })
      : null;
    const glowY = ambientGlow
      ? gsap.quickTo(ambientGlow, "y", {
          duration: DURATIONS.lag,
          ease: EASE_PRESETS.softLag,
        })
      : null;

    const onMouseMove = (e: MouseEvent) => {
      const rect = heroSection.getBoundingClientRect();
      const normX = (e.clientX - rect.left) / rect.width - 0.5;
      const normY = (e.clientY - rect.top) / rect.height - 0.5;

      if (portraitRotY && portraitRotX && portraitX && portraitY) {
        portraitRotY(normX * 12);
        portraitRotX(-normY * 10);
        portraitX(normX * 20);
        portraitY(normY * 15);
      }

      if (glowX && glowY) {
        glowX(normX * 45);
        glowY(normY * 35);
      }
    };

    const onMouseLeave = () => {
      if (portraitRotY && portraitRotX && portraitX && portraitY) {
        portraitRotY(0);
        portraitRotX(0);
        portraitX(0);
        portraitY(0);
      }
      if (glowX && glowY) {
        glowX(0);
        glowY(0);
      }
    };

    heroSection.addEventListener("mousemove", onMouseMove, { passive: true });
    heroSection.addEventListener("mouseleave", onMouseLeave);
    cleanups.push(() => {
      heroSection.removeEventListener("mousemove", onMouseMove);
      heroSection.removeEventListener("mouseleave", onMouseLeave);
    });
  }

  const heroContent = document.querySelector(
    SELECTORS.hero.content,
  ) as HTMLElement | null;
  if (heroContent) {
    const heroTween = gsap.to(heroContent, {
      scale: 0.94,
      opacity: 0.65,
      y: -40,
      ease: "none",
      scrollTrigger: {
        trigger: heroSection,
        start: "top top",
        end: "bottom top",
        scrub: true,
      },
    });
    if (heroTween.scrollTrigger) {
      cleanups.push(() => heroTween.scrollTrigger?.kill());
    }
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
