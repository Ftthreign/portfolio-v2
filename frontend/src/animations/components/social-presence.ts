const HOVER_INTENT_MS = 150;
const CLOSE_GRACE_MS = 120;
const VIEWPORT_GUTTER = 16;

export function initSocialPresence(): (() => void) | undefined {
  if (typeof window === 'undefined') return;

  const items = document.querySelectorAll<HTMLElement>('[data-presence-item]');
  if (items.length === 0) return;

  const cleanups: Array<() => void> = [];

  items.forEach((item) => {
    const trigger = item.querySelector<HTMLElement>('.social-presence-trigger');
    const popover = item.querySelector<HTMLElement>('[data-presence-popover]');
    if (!trigger || !popover || item.dataset.presenceBound === 'true') return;
    item.dataset.presenceBound = 'true';

    let openTimer: number | undefined;
    let closeTimer: number | undefined;
    let isOpen = false;

    const clampToViewport = () => {
      popover.style.setProperty('--shift', '0px');
      popover.dataset.placement = 'top';

      // Measure in hidden-opacity visible layout frame
      const triggerRect = trigger.getBoundingClientRect();
      const popRect = popover.getBoundingClientRect();

      const spaceAbove = triggerRect.top - VIEWPORT_GUTTER;
      const spaceBelow = window.innerHeight - triggerRect.bottom - VIEWPORT_GUTTER;

      if (popRect.height > spaceAbove && spaceBelow > spaceAbove) {
        popover.dataset.placement = 'bottom';
      } else {
        popover.dataset.placement = 'top';
      }

      let shift = 0;
      if (popRect.left < VIEWPORT_GUTTER) {
        shift = VIEWPORT_GUTTER - popRect.left;
      } else if (popRect.right > window.innerWidth - VIEWPORT_GUTTER) {
        shift = window.innerWidth - VIEWPORT_GUTTER - popRect.right;
      }
      popover.style.setProperty('--shift', `${Math.round(shift)}px`);
    };

    const open = () => {
      window.clearTimeout(closeTimer);
      if (isOpen) return;
      isOpen = true;
      popover.classList.remove('hidden');
      clampToViewport();
      requestAnimationFrame(() => {
        if (isOpen) {
          popover.setAttribute('data-open', 'true');
        }
      });
    };

    const close = () => {
      window.clearTimeout(openTimer);
      window.clearTimeout(closeTimer);
      if (!isOpen) return;
      isOpen = false;
      popover.removeAttribute('data-open');
      popover.classList.add('hidden');
    };

    const onPointerEnter = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      window.clearTimeout(closeTimer);
      window.clearTimeout(openTimer);
      if (isOpen) return;
      openTimer = window.setTimeout(open, HOVER_INTENT_MS);
    };

    const onPointerLeave = () => {
      window.clearTimeout(openTimer);
      closeTimer = window.setTimeout(close, CLOSE_GRACE_MS);
    };

    const onFocusIn = () => {
      if (trigger.matches(':focus-visible')) {
        open();
      }
    };

    const onFocusOut = () => {
      close();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        close();
      }
    };

    item.addEventListener('pointerenter', onPointerEnter);
    item.addEventListener('pointerleave', onPointerLeave);
    trigger.addEventListener('focusin', onFocusIn);
    trigger.addEventListener('focusout', onFocusOut);
    trigger.addEventListener('keydown', onKeyDown);

    cleanups.push(() => {
      window.clearTimeout(openTimer);
      window.clearTimeout(closeTimer);
      delete item.dataset.presenceBound;
      item.removeEventListener('pointerenter', onPointerEnter);
      item.removeEventListener('pointerleave', onPointerLeave);
      trigger.removeEventListener('focusin', onFocusIn);
      trigger.removeEventListener('focusout', onFocusOut);
      trigger.removeEventListener('keydown', onKeyDown);
    });
  });

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
