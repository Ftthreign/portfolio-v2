import { getGSAP, isClient } from '../utils/gsap-setup';
import { EASE_PRESETS, DURATIONS, SELECTORS, STAGGER } from '../config/constants';
import { motionConfig } from '../utils/motion-config';

export function initFullScreenNavbar(): (() => void) | undefined {
  if (!isClient()) return;
  const { gsap } = getGSAP();
  if (!gsap) return;

  const menuBtn = document.querySelector(SELECTORS.navbar.btn) as HTMLElement;
  const menuOverlay = document.querySelector(SELECTORS.navbar.overlay) as HTMLElement;
  const menuLinks = document.querySelectorAll(SELECTORS.navbar.links);
  const menuInfoItems = document.querySelectorAll(SELECTORS.navbar.infoItems);
  const lineTop = document.querySelector(SELECTORS.navbar.lineTop) as HTMLElement;
  const lineBottom = document.querySelector(SELECTORS.navbar.lineBottom) as HTMLElement;
  const menuLabel = document.querySelector(SELECTORS.navbar.label) as HTMLElement;

  if (!menuBtn || !menuOverlay) return;

  const mainNav = document.getElementById("main-nav") as HTMLElement | null;
  let wasScrolled: boolean | null = null;

  const updateNavScrolledState = () => {
    if (!mainNav) return;
    const isScrolled = window.scrollY > 40;
    if (wasScrolled === isScrolled) return;
    wasScrolled = isScrolled;

    if (isScrolled) {
      mainNav.classList.remove(
        "w-full",
        "max-w-container",
        "px-6",
        "sm:px-12",
        "py-4",
        "sm:py-5",
        "border-transparent",
        "bg-transparent"
      );
      mainNav.classList.add(
        "w-[94%]",
        "sm:w-[88%]",
        "max-w-3xl",
        "px-5",
        "sm:px-6",
        "py-2.5",
        "rounded-full",
        "border",
        "border-slate-200/80",
        "dark:border-slate-800/80",
        "bg-white/80",
        "dark:bg-slate-900/80",
        "backdrop-blur-xl",
        "shadow-xl",
        "translate-y-3.5"
      );
    } else {
      mainNav.classList.remove(
        "w-[94%]",
        "sm:w-[88%]",
        "max-w-3xl",
        "px-5",
        "sm:px-6",
        "py-2.5",
        "rounded-full",
        "border",
        "border-slate-200/80",
        "dark:border-slate-800/80",
        "bg-white/80",
        "dark:bg-slate-900/80",
        "backdrop-blur-xl",
        "shadow-xl",
        "translate-y-3.5"
      );
      mainNav.classList.add(
        "w-full",
        "max-w-container",
        "px-6",
        "sm:px-12",
        "py-4",
        "sm:py-5",
        "border-transparent",
        "bg-transparent"
      );
    }
  };

  let isOpen = false;
  const prefersReducedMotion = motionConfig.prefersReduced();
  const dur = (d: number) => motionConfig.duration(d);

  const getButtonCenter = () => {
    const rect = menuBtn.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
  };

  const openMenu = () => {
    isOpen = true;
    document.body.style.overflow = 'hidden';
    menuBtn.setAttribute('aria-expanded', 'true');
    menuOverlay.removeAttribute('inert');
    menuOverlay.setAttribute('aria-hidden', 'false');
    const { x, y } = getButtonCenter();

    gsap.set(menuOverlay, { clipPath: `circle(0px at ${x}px ${y}px)` });

    gsap.to(lineTop, { rotate: 45, y: 3.5, duration: dur(DURATIONS.fast + 0.1), ease: EASE_PRESETS.powerOut });
    gsap.to(lineBottom, { rotate: -45, y: -3.5, duration: dur(DURATIONS.fast + 0.1), ease: EASE_PRESETS.powerOut });
    if (menuLabel) menuLabel.innerText = 'Close';

    gsap.to(menuOverlay, {
      clipPath: `circle(150vmax at ${x}px ${y}px)`,
      pointerEvents: 'auto',
      duration: dur(0.65),
      ease: EASE_PRESETS.clipReveal,
    });

    if (menuLinks.length > 0) {
      gsap.fromTo(
        menuLinks,
        { opacity: prefersReducedMotion ? 1 : 0, y: prefersReducedMotion ? 0 : 32, rotateX: prefersReducedMotion ? 0 : -12 },
        {
          opacity: 1,
          y: 0,
          rotateX: 0,
          duration: dur(DURATIONS.medium),
          stagger: prefersReducedMotion ? 0 : STAGGER.normal,
          delay: prefersReducedMotion ? 0 : 0.2,
          ease: EASE_PRESETS.smoothOut,
        }
      );
    }

    if (menuInfoItems.length > 0) {
      gsap.fromTo(
        menuInfoItems,
        { opacity: prefersReducedMotion ? 1 : 0, y: prefersReducedMotion ? 0 : 20 },
        {
          opacity: 1,
          y: 0,
          duration: dur(DURATIONS.normal),
          stagger: prefersReducedMotion ? 0 : STAGGER.normal,
          delay: prefersReducedMotion ? 0 : 0.32,
          ease: EASE_PRESETS.smoothOut,
        }
      );
    }
  };

  const closeMenu = () => {
    isOpen = false;
    document.body.style.overflow = '';
    menuBtn.setAttribute('aria-expanded', 'false');
    menuOverlay.setAttribute('inert', '');
    menuOverlay.setAttribute('aria-hidden', 'true');
    const { x, y } = getButtonCenter();

    gsap.to(lineTop, { rotate: 0, y: 0, duration: dur(DURATIONS.fast), ease: EASE_PRESETS.powerOut });
    gsap.to(lineBottom, { rotate: 0, y: 0, duration: dur(DURATIONS.fast), ease: EASE_PRESETS.powerOut });
    if (menuLabel) menuLabel.innerText = 'Menu';

    gsap.to(menuOverlay, {
      clipPath: `circle(0px at ${x}px ${y}px)`,
      pointerEvents: 'none',
      duration: dur(0.4),
      ease: EASE_PRESETS.clipReveal,
    });
  };

  const onBtnClick = () => {
    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  };

  menuBtn.addEventListener('click', onBtnClick);

  const cleanups: Array<() => void> = [];
  cleanups.push(() => menuBtn.removeEventListener('click', onBtnClick));

  menuLinks.forEach((link) => {
    const onLinkClick = () => closeMenu();
    link.addEventListener('click', onLinkClick);
    cleanups.push(() => link.removeEventListener('click', onLinkClick));
  });

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isOpen) {
      closeMenu();
      menuBtn.focus();
    }
  };

  document.addEventListener('keydown', onKeyDown);
  cleanups.push(() => document.removeEventListener('keydown', onKeyDown));

  updateNavScrolledState();
  window.addEventListener('scroll', updateNavScrolledState, { passive: true });
  cleanups.push(() => window.removeEventListener('scroll', updateNavScrolledState));

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
