export const motionTokens = {
  durations: {
    instant: 0.1,
    fast: 0.2,
    normal: 0.35,
    medium: 0.5,
    slow: 0.7,
    crawl: 1.2,
  },
  distances: {
    xs: 8,
    sm: 16,
    md: 24,
    lg: 36,
    xl: 56,
  },
  stagger: {
    tight: 0.04,
    normal: 0.06,
    relaxed: 0.08,
    maxItems: 8,
  },
} as const;

export const motionConfig = {
  prefersReduced(): boolean {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  },

  isLowEnd(): boolean {
    if (typeof navigator === "undefined") return false;
    return (
      typeof navigator.hardwareConcurrency === "number" &&
      navigator.hardwareConcurrency <= 4
    );
  },

  isTouchPointer(): boolean {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(pointer: coarse)").matches;
  },

  shouldAnimate(options: { essential?: boolean } = {}): boolean {
    if (this.prefersReduced()) return false;
    if (!options.essential && this.isLowEnd()) return false;
    return true;
  },

  duration(d: number): number {
    return this.prefersReduced() ? 0 : d;
  },
} as const;
