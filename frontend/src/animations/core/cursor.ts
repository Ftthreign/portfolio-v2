import { getGSAP, isClient } from '../utils/gsap-setup';
import { DURATIONS, EASE_PRESETS, SELECTORS } from '../config/constants';
import { motionConfig } from '../utils/motion-config';

export function initCustomCursor(): (() => void) | undefined {
  if (!isClient()) return;
  if (!motionConfig.shouldAnimate() || motionConfig.isTouchPointer()) return;

  const { gsap } = getGSAP();
  if (!gsap) return;

  const cursor = document.querySelector(SELECTORS.cursor.point) as HTMLElement | null;
  const follower = document.querySelector(SELECTORS.cursor.follower) as HTMLElement | null;

  if (!cursor || !follower) return;

  const cursorXTo = gsap.quickTo(cursor, 'x', { duration: DURATIONS.instant, ease: EASE_PRESETS.powerOut });
  const cursorYTo = gsap.quickTo(cursor, 'y', { duration: DURATIONS.instant, ease: EASE_PRESETS.powerOut });
  const followerXTo = gsap.quickTo(follower, 'x', { duration: DURATIONS.normal, ease: EASE_PRESETS.powerOut });
  const followerYTo = gsap.quickTo(follower, 'y', { duration: DURATIONS.normal, ease: EASE_PRESETS.powerOut });

  const onMouseMove = (e: MouseEvent) => {
    cursorXTo(e.clientX);
    cursorYTo(e.clientY);
    followerXTo(e.clientX);
    followerYTo(e.clientY);
  };

  window.addEventListener('mousemove', onMouseMove, { passive: true });

  const interactiveElements = document.querySelectorAll(SELECTORS.cursor.interactive);
  const cleanups: Array<() => void> = [];

  interactiveElements.forEach((el) => {
    const isMagnetic = el.classList.contains('magnetic');
    const magXTo = isMagnetic
      ? gsap.quickTo(el, 'x', { duration: DURATIONS.fast, ease: EASE_PRESETS.powerOut })
      : null;
    const magYTo = isMagnetic
      ? gsap.quickTo(el, 'y', { duration: DURATIONS.fast, ease: EASE_PRESETS.powerOut })
      : null;

    const onEnter = () => document.body.classList.add('cursor-hover');
    const onLeave = () => {
      document.body.classList.remove('cursor-hover');
      if (isMagnetic && magXTo && magYTo) {
        magXTo(0);
        magYTo(0);
      }
    };

    el.addEventListener('mouseenter', onEnter);
    el.addEventListener('mouseleave', onLeave);
    cleanups.push(() => {
      el.removeEventListener('mouseenter', onEnter);
      el.removeEventListener('mouseleave', onLeave);
    });

    if (isMagnetic && magXTo && magYTo) {
      const onMagneticMove = (e: Event) => {
        const mouseEvent = e as MouseEvent;
        const rect = (el as HTMLElement).getBoundingClientRect();
        const elX = mouseEvent.clientX - rect.left - rect.width / 2;
        const elY = mouseEvent.clientY - rect.top - rect.height / 2;
        magXTo(elX * 0.28);
        magYTo(elY * 0.28);
      };

      el.addEventListener('mousemove', onMagneticMove, { passive: true });
      cleanups.push(() => el.removeEventListener('mousemove', onMagneticMove));
    }
  });

  return () => {
    window.removeEventListener('mousemove', onMouseMove);
    document.body.classList.remove('cursor-hover');
    cleanups.forEach((fn) => fn());
  };
}
