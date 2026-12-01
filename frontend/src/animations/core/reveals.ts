import { getGSAP, isClient } from '../utils/gsap-setup';
import { DISTANCES, DURATIONS, EASE_PRESETS, SELECTORS, STAGGER } from '../config/constants';
import { motionConfig } from '../utils/motion-config';

export function initScrollReveals(): (() => void) | undefined {
  if (!isClient()) return;
  const { gsap } = getGSAP();
  if (!gsap) return;

  if (!motionConfig.shouldAnimate({ essential: true })) {
    const reveals = document.querySelectorAll(SELECTORS.reveals.single);
    const staggerItems = document.querySelectorAll(SELECTORS.reveals.staggerChild);
    if (reveals.length) gsap.set(reveals, { opacity: 1, y: 0 });
    if (staggerItems.length) gsap.set(staggerItems, { opacity: 1, y: 0 });
    return;
  }

  const ctx = gsap.context(() => {
    const reveals = document.querySelectorAll(SELECTORS.reveals.single);
    reveals.forEach((el) => {
      gsap.fromTo(
        el,
        { opacity: 0, y: DISTANCES.lg },
        {
          opacity: 1,
          y: 0,
          duration: DURATIONS.slow,
          ease: EASE_PRESETS.smoothOut,
          scrollTrigger: {
            trigger: el,
            start: 'top 85%',
            once: true,
          },
        }
      );
    });

    const staggers = document.querySelectorAll(SELECTORS.reveals.staggerParent);
    staggers.forEach((parent) => {
      const children = parent.querySelectorAll(SELECTORS.reveals.staggerChild);
      if (children.length > 0) {
        const staggerVal = Math.min(STAGGER.relaxed, 0.48 / children.length);
        gsap.fromTo(
          children,
          { opacity: 0, y: DISTANCES.md },
          {
            opacity: 1,
            y: 0,
            duration: DURATIONS.medium,
            stagger: staggerVal,
            ease: EASE_PRESETS.smoothOut,
            scrollTrigger: {
              trigger: parent,
              start: 'top 82%',
              once: true,
            },
          }
        );
      }
    });
  });

  return () => {
    ctx.revert();
  };
}
