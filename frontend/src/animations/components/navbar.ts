import { getGSAP, isClient } from '../utils/gsap-setup';
import { EASE_PRESETS, DURATIONS, SELECTORS } from '../config/constants';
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
  const navBrandText = document.getElementById("nav-brand-text") as HTMLElement | null;
  let wasScrolled: boolean | null = null;

  const updateNavScrolledState = () => {
    if (!mainNav) return;
    const isScrolled = window.scrollY > 40;
    if (wasScrolled === isScrolled) return;
    wasScrolled = isScrolled;

    if (isScrolled) {
      mainNav.classList.remove("border-transparent", "bg-transparent");
      mainNav.classList.add(
        "border-slate-200/80",
        "dark:border-slate-800/80",
        "bg-white/95",
        "dark:bg-slate-900/95",
        "lg:backdrop-blur-md",
        "shadow-xl",
        "translate-y-3",
        "scale-[0.92]"
      );
    } else {
      mainNav.classList.remove(
        "border-slate-200/80",
        "dark:border-slate-800/80",
        "bg-white/95",
        "dark:bg-slate-900/95",
        "lg:backdrop-blur-md",
        "shadow-xl",
        "translate-y-3",
        "scale-[0.92]"
      );
      mainNav.classList.add("border-transparent", "bg-transparent");
    }
  };

  let isOpen = false;
  const prefersReducedMotion = motionConfig.prefersReduced();
  const dur = (d: number) => motionConfig.duration(d);

  const openMenu = () => {
    isOpen = true;
    document.body.style.overflow = 'hidden';
    menuBtn.setAttribute('aria-expanded', 'true');
    menuOverlay.removeAttribute('inert');
    menuOverlay.setAttribute('aria-hidden', 'false');
    menuOverlay.classList.remove('invisible');

    if (mainNav) {
      mainNav.classList.add('!bg-transparent', '!border-transparent', '!shadow-none');
    }

    if (navBrandText) {
      if (document.documentElement.classList.contains('dark')) {
        navBrandText.classList.add('!text-slate-900');
      } else {
        navBrandText.classList.add('!text-white');
      }
    }

    gsap.killTweensOf([menuOverlay, menuLinks, menuInfoItems]);
    gsap.to(lineTop, { rotate: 45, y: 5, duration: dur(DURATIONS.fast), ease: EASE_PRESETS.powerOut });
    gsap.to(lineBottom, { rotate: -45, y: -5, duration: dur(DURATIONS.fast), ease: EASE_PRESETS.powerOut });
    if (menuLabel) menuLabel.innerText = 'Close';

    gsap.fromTo(
      menuOverlay,
      {
        opacity: 0,
        scale: prefersReducedMotion ? 1 : 0.95,
        transformOrigin: '92% 4%',
      },
      {
        opacity: 1,
        scale: 1,
        pointerEvents: 'auto',
        duration: dur(0.32),
        ease: EASE_PRESETS.powerOut,
      }
    );

    if (menuLinks.length > 0) {
      gsap.fromTo(
        menuLinks,
        { opacity: prefersReducedMotion ? 1 : 0, y: prefersReducedMotion ? 0 : 28 },
        {
          opacity: 1,
          y: 0,
          duration: dur(0.38),
          stagger: prefersReducedMotion ? 0 : 0.04,
          delay: prefersReducedMotion ? 0 : 0.06,
          ease: EASE_PRESETS.powerOut,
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
          duration: dur(0.35),
          stagger: prefersReducedMotion ? 0 : 0.06,
          delay: prefersReducedMotion ? 0 : 0.12,
          ease: EASE_PRESETS.powerOut,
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
    mainNav?.classList.remove('!bg-transparent', '!border-transparent', '!shadow-none');
    navBrandText?.classList.remove('!text-white', '!text-slate-900');

    gsap.killTweensOf([menuOverlay, menuLinks, menuInfoItems]);
    gsap.to(lineTop, { rotate: 0, y: 0, duration: dur(DURATIONS.fast), ease: EASE_PRESETS.powerOut });
    gsap.to(lineBottom, { rotate: 0, y: 0, duration: dur(DURATIONS.fast), ease: EASE_PRESETS.powerOut });
    if (menuLabel) menuLabel.innerText = 'Menu';

    gsap.to(menuOverlay, {
      opacity: 0,
      scale: prefersReducedMotion ? 1 : 0.96,
      transformOrigin: '92% 4%',
      pointerEvents: 'none',
      duration: dur(0.24),
      ease: EASE_PRESETS.powerOut,
      onComplete: () => {
        if (!isOpen) {
          menuOverlay.classList.add('invisible');
        }
      },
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
