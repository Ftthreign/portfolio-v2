import { gsap, getGSAP, isClient } from "../utils/gsap-setup";
import { DURATIONS, EASE_PRESETS } from "../config/constants";
import { motionConfig } from "../utils/motion-config";

type GSAPInstance = typeof gsap;

interface SolarDOM {
  viewBtns: NodeListOf<HTMLElement>;
  variantOrbital: HTMLElement | null;
  variantGrid: HTMLElement | null;
  filterDock: HTMLElement | null;
  filterToggle: HTMLButtonElement | null;
  filterMenu: HTMLElement | null;
  filterActiveLabel: HTMLElement | null;
  filterChevron: HTMLElement | null;
  filterBtns: NodeListOf<HTMLElement>;
  planets: NodeListOf<HTMLElement>;
  rings: NodeListOf<HTMLElement>;
  rotators: NodeListOf<HTMLElement>;
  stageCol: HTMLElement | null;
  sideDetailWrap: HTMLElement | null;
  sideDetailCard: HTMLElement | null;
  sunTitle: HTMLElement | null;
  sunCount: HTMLElement | null;
  sunCore: HTMLElement | null;
  coreGyroRing: HTMLElement | null;
  detailIcon: HTMLImageElement | null;
  detailCategory: HTMLElement | null;
  detailName: HTMLElement | null;
  detailDesc: HTMLElement | null;
  orbitStage: HTMLElement | null;
}

interface SolarState {
  isPaused: boolean;
  isShifted: boolean;
  activePlanet: HTMLElement | null;
}

export class SkillsOrbitController {
  private readonly gsap: GSAPInstance;
  private dom!: SolarDOM;
  private state: SolarState = {
    isPaused: false,
    isShifted: false,
    activePlanet: null,
  };
  private cleanups: Array<() => void> = [];
  private observer: IntersectionObserver | null = null;
  private orbitAnimations: Animation[] = [];
  private rateRafId: number | null = null;
  private isInView = true;

  constructor(gsapInstance: GSAPInstance) {
    this.gsap = gsapInstance;
  }

  public init(): boolean {
    this.dom = this.queryDOM();
    if (!this.dom.stageCol && !this.dom.variantOrbital) {
      return false;
    }

    this.bindViewSwitcher();
    this.bindCategoryFilters();
    this.bindPlanetNodes();
    this.bindControls();

    if (!motionConfig.shouldAnimate({ essential: true })) {
      this.gsap.set([this.dom.rings, this.dom.planets], {
        opacity: 1,
        scale: 1,
      });
      this.pause();
    } else {
      this.playEntranceReveal();
      this.startOrbitAnimations();
      this.bindHoverSlowdown();
      this.bindStageTilt();
      this.initViewportObserver();
    }

    return true;
  }

  public destroy(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.rateRafId !== null) {
      cancelAnimationFrame(this.rateRafId);
      this.rateRafId = null;
    }

    this.orbitAnimations.forEach((anim) => anim.cancel());
    this.orbitAnimations = [];

    this.cleanups.forEach((cleanup) => cleanup());
    this.cleanups = [];

    if (this.dom.stageCol) {
      this.gsap.killTweensOf(this.dom.stageCol);
    }
    if (this.dom.sideDetailWrap) {
      this.gsap.killTweensOf(this.dom.sideDetailWrap);
    }
    if (this.dom.sideDetailCard) {
      this.gsap.killTweensOf(this.dom.sideDetailCard);
    }
  }

  public pause(): void {
    this.state.isPaused = true;
    this.syncOrbitPlayback();
  }

  public resume(): void {
    this.state.isPaused = false;
    this.state.isShifted = false;
    this.state.activePlanet = null;

    this.syncOrbitPlayback();

    this.dom.planets.forEach((p) => {
      p.classList.remove("active-planet");
      p.style.opacity = "1";
    });

    if (this.dom.sunTitle) this.dom.sunTitle.textContent = "Skills Core";
    if (this.dom.sunCount) {
      this.dom.sunCount.textContent = `${this.dom.planets.length} Planets`;
    }

    this.resetStagePosition();
    this.closeSideDetail();
  }

  public selectPlanet(planet: HTMLElement): void {
    this.pause();
    this.state.activePlanet = planet;

    const name = planet.dataset.name || "Skill";
    const categoryLabel = planet.dataset.categoryLabel || "Technology";
    const iconUrl = planet.dataset.icon;
    const desc = planet.dataset.desc || "";

    if (this.dom.sunTitle) this.dom.sunTitle.textContent = name;

    this.shiftStageForDetail();
    this.openSideDetail();
    this.highlightActivePlanet(planet);
    this.populateDetailContent(name, categoryLabel, iconUrl!, desc);

    const behavior: ScrollBehavior = motionConfig.shouldAnimate({ essential: true })
      ? "smooth"
      : "auto";
    if (window.innerWidth >= 1024) {
      this.dom.stageCol?.parentElement?.scrollIntoView({
        behavior,
        block: "center",
      });
    } else {
      this.dom.sideDetailWrap?.scrollIntoView({
        behavior,
        block: "nearest",
      });
    }
  }

  public filterCategory(filter: string, filterLabel?: string): void {
    if (this.dom.sunTitle) {
      this.dom.sunTitle.textContent =
        filter === "all" ? "Skills Core" : filterLabel?.trim() || "Category";
    }

    let visibleCount = 0;
    this.dom.planets.forEach((planet) => {
      const cat = planet.dataset.category;
      const visible = filter === "all" || filter === cat;
      this.gsap.to(planet, {
        opacity: visible ? 1 : 0.12,
        scale: visible ? 1 : 0.75,
        duration: 0.45,
        ease: EASE_PRESETS.smoothOut,
        overwrite: "auto",
      });
      planet.style.pointerEvents = visible ? "auto" : "none";
      if (visible) visibleCount++;
    });

    this.dom.rings.forEach((ring) => {
      const visible = filter === "all" || filter === ring.dataset.ringCategory;
      this.gsap.to(ring, {
        opacity: visible ? 1 : 0.2,
        scale: visible ? 1 : 0.96,
        duration: 0.5,
        ease: EASE_PRESETS.smoothOut,
        overwrite: "auto",
      });
    });

    const gridCards = document.querySelectorAll<HTMLElement>(
      "[data-grid-category]",
    );
    gridCards.forEach((card) => {
      const cat = card.dataset.gridCategory;
      const visible = filter === "all" || filter === cat;
      if (visible) {
        this.gsap.to(card, {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.45,
          ease: EASE_PRESETS.smoothOut,
          overwrite: "auto",
        });
      } else {
        this.gsap.to(card, {
          opacity: 0.25,
          scale: 0.96,
          y: 8,
          duration: 0.35,
          ease: EASE_PRESETS.powerOut,
          overwrite: "auto",
        });
      }
    });

    if (this.dom.sunCount) {
      this.dom.sunCount.textContent = `${visibleCount} Planets`;
    }
  }

  /**
   * Switches view mode between Solar Orbit and Traditional Grid.
   */
  public switchView(targetView: "orbital" | "grid"): void {
    if (targetView === "grid") {
      this.pause();
      if (this.dom.variantOrbital) {
        this.gsap.to(this.dom.variantOrbital, {
          opacity: 0,
          duration: 0.3,
          ease: EASE_PRESETS.powerOut,
          onComplete: () => {
            this.dom.variantOrbital?.classList.add("hidden");
            if (this.dom.variantGrid) {
              this.dom.variantGrid.classList.remove("hidden");
              this.gsap.fromTo(
                this.dom.variantGrid,
                { opacity: 0, y: 20 },
                {
                  opacity: 1,
                  y: 0,
                  duration: 0.4,
                  ease: EASE_PRESETS.smoothOut,
                },
              );
            }
          },
        });
      }
    } else {
      if (this.dom.variantGrid) {
        this.gsap.to(this.dom.variantGrid, {
          opacity: 0,
          duration: 0.3,
          ease: EASE_PRESETS.powerOut,
          onComplete: () => {
            this.dom.variantGrid?.classList.add("hidden");
            if (this.dom.variantOrbital) {
              this.dom.variantOrbital.classList.remove("hidden");
              this.gsap.fromTo(
                this.dom.variantOrbital,
                { opacity: 0, y: 20 },
                {
                  opacity: 1,
                  y: 0,
                  duration: 0.4,
                  ease: EASE_PRESETS.smoothOut,
                },
              );
              this.resume();
            }
          },
        });
      }
    }
  }

  private queryDOM(): SolarDOM {
    return {
      viewBtns: document.querySelectorAll<HTMLElement>(".skills-view-btn"),
      variantOrbital: document.getElementById("variant-orbital"),
      variantGrid: document.getElementById("variant-grid"),
      filterDock: document.getElementById("solar-filter-dock"),
      filterToggle: document.getElementById("solar-filter-toggle") as HTMLButtonElement | null,
      filterMenu: document.getElementById("solar-filter-menu"),
      filterActiveLabel: document.getElementById("solar-filter-active-label"),
      filterChevron: document.getElementById("solar-filter-chevron"),
      filterBtns: document.querySelectorAll<HTMLElement>(".solar-filter-btn"),
      planets: document.querySelectorAll<HTMLElement>(".solar-planet-node"),
      rings: document.querySelectorAll<HTMLElement>(".solar-orbit-ring"),
      rotators: document.querySelectorAll<HTMLElement>(".orbit-rotator"),
      stageCol: document.getElementById("solar-orbit-stage-col"),
      sideDetailWrap: document.getElementById("solar-side-detail-wrap"),
      sideDetailCard: document.getElementById("solar-side-detail"),
      sunTitle: document.getElementById("solar-sun-title"),
      sunCount: document.getElementById("solar-sun-count"),
      sunCore: document.getElementById("solar-sun-core"),
      coreGyroRing: document.querySelector<HTMLElement>(".core-gyro-ring"),
      detailIcon: document.getElementById(
        "solar-detail-icon",
      ) as HTMLImageElement | null,
      detailCategory: document.getElementById("solar-detail-category"),
      detailName: document.getElementById("solar-detail-name"),
      detailDesc: document.getElementById("solar-detail-desc"),
      orbitStage: document.querySelector<HTMLElement>(".solar-orbit-stage"),
    };
  }

  private shiftStageForDetail(): void {
    if (this.state.isShifted || !this.dom.stageCol) return;
    this.state.isShifted = true;

    // Orbit-aware filter dock: move to left on desktop so it doesn't collide with side detail card
    if (this.dom.filterDock) {
      this.dom.filterDock.classList.remove("justify-end");
      this.dom.filterDock.classList.add("justify-end", "lg:justify-start");
    }
    if (this.dom.filterMenu) {
      this.dom.filterMenu.classList.remove("right-0");
      this.dom.filterMenu.classList.add("right-0", "lg:left-0", "lg:right-auto");
    }

    const isDesktop = window.innerWidth >= 1024;
    if (isDesktop) {
      const containerWidth =
        this.dom.stageCol.parentElement?.getBoundingClientRect().width ||
        window.innerWidth;
      const deltaX = -Math.round(containerWidth * 0.25);
      this.gsap.to(this.dom.stageCol, {
        x: deltaX,
        y: 0,
        scale: 0.82,
        duration: 0.6,
        ease: EASE_PRESETS.smoothOut,
        force3D: true,
      });
    }
  }

  private resetStagePosition(): void {
    if (this.dom.filterDock) {
      this.dom.filterDock.classList.remove("lg:justify-start");
      this.dom.filterDock.classList.add("justify-end");
    }
    if (this.dom.filterMenu) {
      this.dom.filterMenu.classList.remove("lg:left-0", "lg:right-auto");
      this.dom.filterMenu.classList.add("right-0");
    }

    if (this.dom.stageCol) {
      this.gsap.to(this.dom.stageCol, {
        x: 0,
        y: 0,
        scale: 1,
        duration: 0.6,
        ease: EASE_PRESETS.smoothOut,
        force3D: true,
        clearProps: "scale",
      });
    }
  }

  private openSideDetail(): void {
    if (!this.dom.sideDetailWrap) return;
    this.dom.sideDetailWrap.classList.remove("hidden");
    this.dom.sideDetailWrap.style.pointerEvents = "auto";
    this.gsap.set(this.dom.sideDetailWrap, { opacity: 1 });

    const isDesktop = window.innerWidth >= 1024;
    const target = this.dom.sideDetailCard || this.dom.sideDetailWrap;
    this.gsap.fromTo(
      target,
      isDesktop
        ? { opacity: 0, x: 56, y: 0, scale: 0.95 }
        : { opacity: 0, x: 0, y: 24, scale: 0.97 },
      {
        opacity: 1,
        x: 0,
        y: 0,
        scale: 1,
        duration: 0.45,
        ease: EASE_PRESETS.smoothOut,
        overwrite: "auto",
      },
    );
  }

  private closeSideDetail(): void {
    if (
      !this.dom.sideDetailWrap ||
      this.dom.sideDetailWrap.classList.contains("hidden")
    ) {
      return;
    }

    const isDesktop = window.innerWidth >= 1024;
    const target = this.dom.sideDetailCard || this.dom.sideDetailWrap;
    this.gsap.to(target, {
      opacity: 0,
      x: isDesktop ? 48 : 0,
      y: isDesktop ? 0 : 64,
      scale: 0.96,
      duration: 0.28,
      ease: EASE_PRESETS.powerOut,
      overwrite: "auto",
      onComplete: () => {
        this.dom.sideDetailWrap?.classList.add("hidden");
        if (this.dom.sideDetailWrap) {
          this.dom.sideDetailWrap.style.pointerEvents = "none";
        }
      },
    });
  }

  private highlightActivePlanet(selectedPlanet: HTMLElement): void {
    this.dom.planets.forEach((p) => {
      if (p === selectedPlanet) {
        p.classList.add("active-planet");
        p.style.opacity = "1";
      } else {
        p.classList.remove("active-planet");
        p.style.opacity = "0.25";
      }
    });
  }

  private populateDetailContent(
    name: string,
    categoryLabel: string,
    iconUrl: string,
    desc: string,
  ): void {
    if (this.dom.detailCategory) {
      this.dom.detailCategory.textContent = categoryLabel;
    }
    if (this.dom.detailName) this.dom.detailName.textContent = name;
    if (this.dom.detailIcon) this.dom.detailIcon.src = iconUrl;
    if (this.dom.detailDesc) this.dom.detailDesc.textContent = desc;
  }

  private bindViewSwitcher(): void {
    this.dom.viewBtns.forEach((btn) => {
      const onViewClick = () => {
        const targetView = (btn.dataset.skillsView || "orbital") as
          "orbital" | "grid";

        this.dom.viewBtns.forEach((b) => {
          b.setAttribute("aria-pressed", "false");
          b.classList.remove(
            "bg-governor-bay-600",
            "text-white",
            "shadow-md",
            "active-skills-view",
          );
          b.classList.add(
            "text-slate-600",
            "dark:text-slate-300",
            "hover:text-slate-900",
            "dark:hover:text-white",
            "hover:bg-slate-200/50",
            "dark:hover:bg-slate-800/50",
          );
        });

        btn.setAttribute("aria-pressed", "true");
        btn.classList.add(
          "bg-governor-bay-600",
          "text-white",
          "shadow-md",
          "active-skills-view",
        );
        btn.classList.remove(
          "text-slate-600",
          "dark:text-slate-300",
          "hover:text-slate-900",
          "dark:hover:text-white",
          "hover:bg-slate-200/50",
          "dark:hover:bg-slate-800/50",
        );

        this.switchView(targetView);
      };

      btn.addEventListener("click", onViewClick);
      this.cleanups.push(() => btn.removeEventListener("click", onViewClick));
    });
  }

  private bindCategoryFilters(): void {
    const toggleBtn = this.dom.filterToggle;
    const menu = this.dom.filterMenu;
    const chevron = this.dom.filterChevron;
    const activeLabel = this.dom.filterActiveLabel;
    let isMenuOpen = false;

    const closeFilterMenu = () => {
      if (!isMenuOpen || !menu || !toggleBtn) return;
      isMenuOpen = false;
      menu.classList.add("hidden");
      menu.classList.remove("flex");
      toggleBtn.setAttribute("aria-expanded", "false");
      chevron?.classList.remove("rotate-180");
    };

    const openFilterMenu = () => {
      if (!menu || !toggleBtn) return;
      isMenuOpen = true;
      // Auto dropup vs dropdown based on viewport space
      const rect = toggleBtn.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < 240 && rect.top > spaceBelow) {
        menu.classList.remove("top-full", "mt-2");
        menu.classList.add("bottom-full", "mb-2");
      } else {
        menu.classList.remove("bottom-full", "mb-2");
        menu.classList.add("top-full", "mt-2");
      }
      menu.classList.remove("hidden");
      menu.classList.add("flex");
      toggleBtn.setAttribute("aria-expanded", "true");
      chevron?.classList.add("rotate-180");
    };

    if (toggleBtn && menu) {
      const onToggleClick = (e: Event) => {
        e.stopPropagation();
        if (isMenuOpen) closeFilterMenu();
        else openFilterMenu();
      };
      const onOutsideClick = (e: MouseEvent) => {
        const target = e.target as Node | null;
        if (isMenuOpen && target && !this.dom.filterDock?.contains(target)) {
          closeFilterMenu();
        }
      };
      const onEsc = (e: KeyboardEvent) => {
        if (e.key === "Escape" && isMenuOpen) {
          closeFilterMenu();
          toggleBtn.focus();
        }
      };

      toggleBtn.addEventListener("click", onToggleClick);
      document.addEventListener("click", onOutsideClick);
      document.addEventListener("keydown", onEsc);
      this.cleanups.push(() => {
        toggleBtn.removeEventListener("click", onToggleClick);
        document.removeEventListener("click", onOutsideClick);
        document.removeEventListener("keydown", onEsc);
      });
    }

    this.dom.filterBtns.forEach((btn) => {
      const onClick = () => {
        const filter = btn.dataset.solarFilter || "all";

        this.dom.filterBtns.forEach((b) => {
          b.setAttribute("aria-pressed", "false");
          b.classList.remove(
            "bg-governor-bay-600",
            "text-white",
            "shadow-sm",
            "shadow-md",
            "active-solar-filter",
          );
          b.classList.add(
            "text-slate-600",
            "dark:text-slate-300",
            "hover:text-slate-900",
            "dark:hover:text-slate-100",
            "hover:bg-slate-200/60",
            "dark:hover:bg-slate-800/60",
          );
        });

        btn.setAttribute("aria-pressed", "true");
        btn.classList.add(
          "bg-governor-bay-600",
          "text-white",
          "shadow-sm",
          "active-solar-filter",
        );
        btn.classList.remove(
          "text-slate-600",
          "dark:text-slate-300",
          "hover:text-slate-900",
          "dark:hover:text-slate-100",
          "hover:bg-slate-200/60",
          "dark:hover:bg-slate-800/60",
        );

        const labelText = (btn.textContent || "All Categories").trim();
        if (activeLabel) activeLabel.textContent = labelText;

        this.filterCategory(filter, labelText);
        closeFilterMenu();
      };

      btn.addEventListener("click", onClick);
      this.cleanups.push(() => btn.removeEventListener("click", onClick));
    });
  }

  private bindPlanetNodes(): void {
    this.dom.planets.forEach((planet) => {
      const activatePlanet = (e: Event) => {
        e.stopPropagation();
        if (planet.classList.contains("active-planet") && this.state.isPaused) {
          this.resume();
        } else {
          this.selectPlanet(planet);
        }
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activatePlanet(e);
        }
      };

      planet.addEventListener("click", activatePlanet);
      planet.addEventListener("keydown", onKeyDown);
      this.cleanups.push(() => {
        planet.removeEventListener("click", activatePlanet);
        planet.removeEventListener("keydown", onKeyDown);
      });
    });
  }

  private bindControls(): void {
    if (this.dom.variantOrbital) {
      const onStageOutsideClick = (e: MouseEvent) => {
        if (!this.state.isPaused) return;
        const target = e.target as HTMLElement | null;
        if (!target) return;
        if (
          target.closest("#solar-side-detail") ||
          target.closest(".solar-planet-node") ||
          target.closest("#solar-filter-dock")
        ) {
          return;
        }
        this.resume();
      };
      this.dom.variantOrbital.addEventListener("click", onStageOutsideClick);
      this.cleanups.push(() =>
        this.dom.variantOrbital?.removeEventListener(
          "click",
          onStageOutsideClick,
        ),
      );
    }

    const onEscape = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        this.dom.sideDetailWrap &&
        !this.dom.sideDetailWrap.classList.contains("hidden")
      ) {
        this.resume();
      }
    };
    document.addEventListener("keydown", onEscape);
    this.cleanups.push(() => document.removeEventListener("keydown", onEscape));

    if (this.dom.sunCore) {
      const onSunClick = () => this.resume();
      const onSunKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.resume();
        }
      };

      this.dom.sunCore.addEventListener("click", onSunClick);
      this.dom.sunCore.addEventListener("keydown", onSunKeyDown);
      this.cleanups.push(() => {
        this.dom.sunCore?.removeEventListener("click", onSunClick);
        this.dom.sunCore?.removeEventListener("keydown", onSunKeyDown);
      });
    }
  }

  private bindStageTilt(): void {
    if (
      !this.dom.orbitStage ||
      !motionConfig.shouldAnimate() ||
      motionConfig.isTouchPointer()
    ) {
      return;
    }
    const stage = this.dom.orbitStage;
    const rotXTo = this.gsap.quickTo(stage, "rotateX", {
      duration: DURATIONS.slow,
      ease: EASE_PRESETS.smoothOut,
    });
    const rotYTo = this.gsap.quickTo(stage, "rotateY", {
      duration: DURATIONS.slow,
      ease: EASE_PRESETS.smoothOut,
    });

    const onMouseMove = (e: MouseEvent) => {
      if (this.state.isPaused) return;
      const rect = stage.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;
      rotXTo((y / rect.height) * -5);
      rotYTo((x / rect.width) * 5);
    };

    const onMouseLeave = () => {
      rotXTo(0);
      rotYTo(0);
    };

    stage.addEventListener("mousemove", onMouseMove, { passive: true });
    stage.addEventListener("mouseleave", onMouseLeave);

    this.cleanups.push(() => {
      stage.removeEventListener("mousemove", onMouseMove);
      stage.removeEventListener("mouseleave", onMouseLeave);
    });
  }

  private playEntranceReveal(): void {
    this.gsap.fromTo(
      this.dom.rings,
      { opacity: 0, scale: 0.88 },
      {
        opacity: 1,
        scale: 1,
        duration: DURATIONS.normal,
        stagger: 0.08,
        ease: EASE_PRESETS.powerOut,
        clearProps: "transform",
      },
    );

    this.gsap.fromTo(
      this.dom.planets,
      { opacity: 0 },
      {
        opacity: 1,
        duration: DURATIONS.normal,
        stagger: 0.02,
        delay: 0.12,
        ease: EASE_PRESETS.powerOut,
      },
    );
  }

  private startOrbitAnimations(): void {
    this.orbitAnimations.forEach((anim) => anim.cancel());
    this.orbitAnimations = [];

    this.dom.rotators.forEach((rotator) => {
      const speedSec = parseFloat(rotator.dataset.orbitSpeed || "32");
      const dir = rotator.dataset.orbitDir === "ccw" ? -1 : 1;
      const durationMs = speedSec * 1000;
      const startDeg = dir === 1 ? 0 : 360;
      const endDeg = dir === 1 ? 360 : 0;

      const ringAnim = rotator.animate(
        [
          { transform: `rotate(${startDeg}deg)` },
          { transform: `rotate(${endDeg}deg)` },
        ],
        {
          duration: durationMs,
          iterations: Infinity,
          easing: "linear",
        },
      );
      this.orbitAnimations.push(ringAnim);

      // Counter-rotate planet icons so logos always stay upright
      rotator
        .querySelectorAll<HTMLElement>(".planet-counter")
        .forEach((counter) => {
          const counterAnim = counter.animate(
            [
              { transform: `rotate(${-startDeg}deg)` },
              { transform: `rotate(${-endDeg}deg)` },
            ],
            {
              duration: durationMs,
              iterations: Infinity,
              easing: "linear",
            },
          );
          this.orbitAnimations.push(counterAnim);
        });
    });

    if (this.dom.coreGyroRing) {
      const gyroAnim = this.dom.coreGyroRing.animate(
        [
          { transform: "rotate(0deg) translateZ(0)" },
          { transform: "rotate(360deg) translateZ(0)" },
        ],
        {
          duration: 40_000,
          iterations: Infinity,
          easing: "linear",
        },
      );
      this.orbitAnimations.push(gyroAnim);
    }

    this.syncOrbitPlayback();
  }

  private setOrbitPlaybackRate(targetRate: number): void {
    if (this.rateRafId !== null) {
      cancelAnimationFrame(this.rateRafId);
      this.rateRafId = null;
    }
    if (this.orbitAnimations.length === 0) return;

    const startRate = this.orbitAnimations[0]?.playbackRate ?? 1;
    const startTime = performance.now();
    const duration = 260;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const rate = startRate + (targetRate - startRate) * eased;
      this.orbitAnimations.forEach((anim) => {
        anim.playbackRate = rate;
      });
      if (progress < 1) {
        this.rateRafId = requestAnimationFrame(step);
      } else {
        this.rateRafId = null;
      }
    };

    this.rateRafId = requestAnimationFrame(step);
  }

  private bindHoverSlowdown(): void {
    if (!this.dom.stageCol || motionConfig.isTouchPointer()) return;

    const onEnter = () => {
      if (!this.state.isPaused) {
        this.setOrbitPlaybackRate(0.25);
      }
    };
    const onLeave = () => {
      if (!this.state.isPaused) {
        this.setOrbitPlaybackRate(1);
      }
    };

    this.dom.stageCol.addEventListener("mouseenter", onEnter);
    this.dom.stageCol.addEventListener("mouseleave", onLeave);
    this.cleanups.push(() => {
      this.dom.stageCol?.removeEventListener("mouseenter", onEnter);
      this.dom.stageCol?.removeEventListener("mouseleave", onLeave);
    });
  }

  private syncOrbitPlayback(): void {
    const shouldPause =
      !this.isInView ||
      this.state.isPaused ||
      document.visibilityState === "hidden";

    this.orbitAnimations.forEach((anim) => {
      if (shouldPause) {
        anim.pause();
      } else {
        anim.play();
      }
    });
  }

  private initViewportObserver(): void {
    if (
      !this.dom.variantOrbital ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        this.isInView = Boolean(entries[0]?.isIntersecting);
        this.syncOrbitPlayback();
      },
      { threshold: 0.05 },
    );

    this.observer.observe(this.dom.variantOrbital);

    const onVisibilityChange = () => this.syncOrbitPlayback();
    document.addEventListener("visibilitychange", onVisibilityChange);
    this.cleanups.push(() => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    });
  }
}

/**
 * Procedural facade function preserving 100% backward compatibility
 * for Astro pages and GSAP initializers.
 */
export function initSkillsSectionAnimations(): (() => void) | undefined {
  if (!isClient()) return;
  const { gsap } = getGSAP();
  if (!gsap) return;

  const controller = new SkillsOrbitController(gsap);
  const initialized = controller.init();
  if (!initialized) return undefined;

  return () => controller.destroy();
}
