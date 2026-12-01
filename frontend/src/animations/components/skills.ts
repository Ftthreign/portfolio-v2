import { gsap, getGSAP, isClient } from "../utils/gsap-setup";
import { DURATIONS, EASE_PRESETS } from "../config/constants";
import { motionConfig } from "../utils/motion-config";

type GSAPInstance = typeof gsap;

interface SolarDOM {
  viewBtns: NodeListOf<HTMLElement>;
  variantOrbital: HTMLElement | null;
  variantGrid: HTMLElement | null;
  filterBtns: NodeListOf<HTMLElement>;
  planets: NodeListOf<HTMLElement>;
  rings: NodeListOf<HTMLElement>;
  rotators: NodeListOf<HTMLElement>;
  stageCol: HTMLElement | null;
  sideDetailWrap: HTMLElement | null;
  sunTitle: HTMLElement | null;
  sunCount: HTMLElement | null;
  sunCore: HTMLElement | null;
  coreGyroRing: HTMLElement | null;
  detailIcon: HTMLImageElement | null;
  detailName: HTMLElement | null;
  detailTag: HTMLElement | null;
  detailDesc: HTMLElement | null;
  resumeBtn: HTMLElement | null;
  resumeText: HTMLElement | null;
  statusDot: HTMLElement | null;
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
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.pause();
    } else {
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

    this.cleanups.forEach((cleanup) => cleanup());
    this.cleanups = [];

    if (this.dom.stageCol) {
      this.gsap.killTweensOf(this.dom.stageCol);
    }
    if (this.dom.sideDetailWrap) {
      this.gsap.killTweensOf(this.dom.sideDetailWrap);
    }
  }

  public pause(): void {
    this.state.isPaused = true;
    this.dom.rotators.forEach((rotator) => {
      rotator.style.animationPlayState = "paused";
    });
    if (this.dom.coreGyroRing) {
      this.dom.coreGyroRing.style.animationPlayState = "paused";
    }
    if (this.dom.statusDot) {
      this.dom.statusDot.classList.replace("bg-emerald-500", "bg-amber-500");
    }
    if (this.dom.resumeText) {
      this.dom.resumeText.textContent = "▶ Close & Resume Orbit";
    }
  }

  public resume(): void {
    this.state.isPaused = false;
    this.state.isShifted = false;
    this.state.activePlanet = null;

    this.dom.rotators.forEach((rotator) => {
      rotator.style.animationPlayState = "running";
    });
    if (this.dom.coreGyroRing) {
      this.dom.coreGyroRing.style.animationPlayState = "running";
    }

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

    if (this.dom.statusDot) {
      this.dom.statusDot.classList.replace("bg-amber-500", "bg-emerald-500");
    }
    if (this.dom.resumeText) {
      this.dom.resumeText.textContent = "▶ Close & Resume Solar Orbit";
    }
  }

  /**
   * Selects an individual skill planet node, pauses the system,
   * rotates the parent ring to the planet's coordinate, and slides in the detail card.
   */
  public selectPlanet(planet: HTMLElement): void {
    this.pause();
    this.state.activePlanet = planet;

    const name = planet.dataset.name || "Skill";
    const iconUrl =
      planet.dataset.icon || "https://cdn.simpleicons.org/typescript/3178C6";
    const desc = planet.dataset.desc || "";
    const level = planet.dataset.level || "90";
    const tag = planet.dataset.tag || "Expert";

    if (this.dom.sunTitle) this.dom.sunTitle.textContent = name;
    if (this.dom.sunCount) this.dom.sunCount.textContent = `${level}% · ${tag}`;

    this.rotateRingToPlanet(planet);
    this.shiftStageForDetail();
    this.openSideDetail();
    this.highlightActivePlanet(planet);
    this.populateDetailContent(name, iconUrl, tag, desc);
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
      filterBtns: document.querySelectorAll<HTMLElement>(".solar-filter-btn"),
      planets: document.querySelectorAll<HTMLElement>(".solar-planet-node"),
      rings: document.querySelectorAll<HTMLElement>(".solar-orbit-ring"),
      rotators: document.querySelectorAll<HTMLElement>(".orbit-rotator"),
      stageCol: document.getElementById("solar-orbit-stage-col"),
      sideDetailWrap: document.getElementById("solar-side-detail-wrap"),
      sunTitle: document.getElementById("solar-sun-title"),
      sunCount: document.getElementById("solar-sun-count"),
      sunCore: document.getElementById("solar-sun-core"),
      coreGyroRing: document.querySelector<HTMLElement>(".core-gyro-ring"),
      detailIcon: document.getElementById(
        "solar-detail-icon",
      ) as HTMLImageElement | null,
      detailName: document.getElementById("solar-detail-name"),
      detailTag: document.getElementById("solar-detail-tag"),
      detailDesc: document.getElementById("solar-detail-desc"),
      resumeBtn: document.getElementById("solar-resume-btn"),
      resumeText: document.getElementById("solar-resume-text"),
      statusDot: document.getElementById("solar-status-dot"),
      orbitStage: document.querySelector<HTMLElement>(".solar-orbit-stage"),
    };
  }

  private rotateRingToPlanet(planet: HTMLElement): void {
    const planetAngle = parseFloat(planet.dataset.angle || "0");
    const parentRotator = planet.closest<HTMLElement>(".orbit-rotator");
    if (parentRotator) {
      this.gsap.to(parentRotator, {
        rotate: -planetAngle,
        duration: 0.65,
        ease: EASE_PRESETS.smoothOut,
        overwrite: "auto",
        force3D: true,
      });
    }
  }

  private shiftStageForDetail(): void {
    if (!this.state.isShifted) {
      this.state.isShifted = true;
      const isDesktop = window.innerWidth >= 1024;
      if (this.dom.stageCol && isDesktop) {
        const rect = this.dom.stageCol.getBoundingClientRect();
        const desiredCenterX = Math.max(380, window.innerWidth * 0.22);
        const currentCenterX = rect.left + rect.width / 2;
        const deltaX = desiredCenterX - currentCenterX;

        this.gsap.to(this.dom.stageCol, {
          x: deltaX,
          y: 0,
          duration: 0.65,
          ease: EASE_PRESETS.smoothOut,
          force3D: true,
        });
      } else if (this.dom.stageCol) {
        this.gsap.to(this.dom.stageCol, {
          x: 0,
          y: -35,
          duration: 0.5,
          ease: EASE_PRESETS.smoothOut,
          force3D: true,
        });
      }
    }
  }

  private resetStagePosition(): void {
    if (this.dom.stageCol) {
      this.gsap.to(this.dom.stageCol, {
        x: 0,
        y: 0,
        duration: 0.6,
        ease: EASE_PRESETS.smoothOut,
        force3D: true,
      });
    }
  }

  private openSideDetail(): void {
    if (!this.dom.sideDetailWrap) return;
    this.dom.sideDetailWrap.classList.remove("hidden");
    this.dom.sideDetailWrap.style.pointerEvents = "auto";

    const isDesktop = window.innerWidth >= 1024;
    if (isDesktop) {
      this.gsap.fromTo(
        this.dom.sideDetailWrap,
        { opacity: 0, x: 80, y: 0, scale: 0.9 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.55,
          ease: EASE_PRESETS.smoothOut,
          overwrite: "auto",
        },
      );
    } else {
      this.gsap.fromTo(
        this.dom.sideDetailWrap,
        { opacity: 0, x: 0, y: 100, scale: 0.95 },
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
  }

  private closeSideDetail(): void {
    if (!this.dom.sideDetailWrap) return;
    const isDesktop = window.innerWidth >= 1024;
    this.gsap.to(this.dom.sideDetailWrap, {
      opacity: 0,
      x: isDesktop ? 70 : 0,
      y: isDesktop ? 0 : 80,
      scale: 0.95,
      duration: 0.35,
      ease: EASE_PRESETS.powerOut,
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
    iconUrl: string,
    tag: string,
    desc: string,
  ): void {
    if (this.dom.detailName) this.dom.detailName.textContent = name;
    if (this.dom.detailIcon) this.dom.detailIcon.src = iconUrl;
    if (this.dom.detailTag) this.dom.detailTag.textContent = tag;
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
    this.dom.filterBtns.forEach((btn) => {
      const onClick = () => {
        const filter = btn.dataset.solarFilter || "all";

        this.dom.filterBtns.forEach((b) => {
          b.setAttribute("aria-pressed", "false");
          b.classList.remove(
            "bg-governor-bay-600",
            "text-white",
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
          "shadow-md",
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

        this.filterCategory(filter, btn.textContent || undefined);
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
    if (this.dom.resumeBtn) {
      const onResume = (e: MouseEvent) => {
        e.stopPropagation();
        this.state.isPaused ? this.resume() : this.pause();
      };
      this.dom.resumeBtn.addEventListener("click", onResume);
      this.cleanups.push(() =>
        this.dom.resumeBtn?.removeEventListener("click", onResume),
      );
    }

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

  private initViewportObserver(): void {
    if (
      !this.dom.variantOrbital ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    let isIntersecting = true;

    const syncOrbitPlayback = () => {
      const playState =
        !isIntersecting ||
        this.state.isPaused ||
        document.visibilityState === "hidden"
          ? "paused"
          : "running";
      this.dom.rotators.forEach((r) => {
        r.style.animationPlayState = playState;
      });
      if (this.dom.coreGyroRing) {
        this.dom.coreGyroRing.style.animationPlayState = playState;
      }
    };

    this.observer = new IntersectionObserver(
      (entries) => {
        isIntersecting = Boolean(entries[0]?.isIntersecting);
        syncOrbitPlayback();
      },
      { threshold: 0.05 },
    );

    this.observer.observe(this.dom.variantOrbital);

    const onVisibilityChange = () => syncOrbitPlayback();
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
