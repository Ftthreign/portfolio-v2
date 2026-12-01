export interface TimePalette {
  hour: number;
  skyTop: readonly [number, number, number];
  skyHorizon: readonly [number, number, number];
  landTint: readonly [number, number, number];
  night: number;
  starsA: number;
  lightsA: number;
}

type Rgb = readonly [number, number, number];

interface SkyKeyframe {
  readonly hour: number;
  readonly skyTop: Rgb;
  readonly skyHorizon: Rgb;
  readonly landTint: Rgb;
  readonly night: number;
}

const CELL_W = 5;
const CELL_H = 8;

const CellKind = {
  Sky: 0,
  Lake: 1,
  FarMountain: 2,
  SnowCap: 3,
  SnowRidgeEdge: 4,
  MidMountain: 5,
  Rock: 6,
  Foliage: 7,
  Viaduct: 8,
  ObservatoryWall: 9,
  ObservatoryDome: 10,
  DomeSlit: 11,
  Window: 12,
  CabinWood: 13,
  CabinRoof: 14,
  Beacon: 15,
  SteelMast: 16,
} as const;

const KEYFRAMES: readonly SkyKeyframe[] = [
  {
    hour: 0,
    skyTop: [8, 13, 34],
    skyHorizon: [20, 32, 72],
    landTint: [0.58, 0.66, 0.96],
    night: 1,
  },
  {
    hour: 5,
    skyTop: [10, 15, 40],
    skyHorizon: [28, 40, 84],
    landTint: [0.6, 0.68, 0.96],
    night: 1,
  },
  {
    hour: 6.2,
    skyTop: [56, 64, 132],
    skyHorizon: [252, 148, 114],
    landTint: [1.08, 0.84, 0.8],
    night: 0.58,
  },
  {
    hour: 7.6,
    skyTop: [62, 120, 216],
    skyHorizon: [255, 206, 158],
    landTint: [1.06, 0.96, 0.9],
    night: 0.12,
  },
  {
    hour: 9.5,
    skyTop: [40, 108, 226],
    skyHorizon: [148, 200, 255],
    landTint: [1, 1, 1],
    night: 0,
  },
  {
    hour: 16.0,
    skyTop: [40, 108, 226],
    skyHorizon: [148, 200, 255],
    landTint: [1, 1, 1],
    night: 0,
  },
  {
    hour: 17.7,
    skyTop: [62, 90, 190],
    skyHorizon: [255, 172, 94],
    landTint: [1.15, 0.92, 0.74],
    night: 0.16,
  },
  {
    hour: 19.0,
    skyTop: [48, 38, 110],
    skyHorizon: [244, 102, 78],
    landTint: [1.06, 0.72, 0.68],
    night: 0.62,
  },
  {
    hour: 20.3,
    skyTop: [8, 13, 34],
    skyHorizon: [20, 32, 72],
    landTint: [0.58, 0.66, 0.96],
    night: 1,
  },
  {
    hour: 24,
    skyTop: [8, 13, 34],
    skyHorizon: [20, 32, 72],
    landTint: [0.58, 0.66, 0.96],
    night: 1,
  },
];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number): number {
  return (
    0.55 * valueNoise(x, y) +
    0.3 * valueNoise(x * 2.03 + 5.2, y * 2.01 + 1.7) +
    0.15 * valueNoise(x * 4.07 + 9.1, y * 4.05 + 3.4)
  );
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function getJakartaHour(): number {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Jakarta",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    }).formatToParts(new Date());

    const h = Number(parts.find((p) => p.type === "hour")?.value ?? 20);
    const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
    return (h % 24) + m / 60;
  } catch {
    return 20;
  }
}

export function getTimePalette(hour: number): TimePalette {
  let k = 1;
  while (k < KEYFRAMES.length - 1 && KEYFRAMES[k].hour <= hour) k++;
  const a = KEYFRAMES[k - 1];
  const b = KEYFRAMES[k];
  const e = smoothstep(
    0,
    1,
    (hour - a.hour) / Math.max(0.001, b.hour - a.hour),
  );
  const night = a.night + (b.night - a.night) * e;
  return {
    hour,
    skyTop: mixRgb(a.skyTop, b.skyTop, e),
    skyHorizon: mixRgb(a.skyHorizon, b.skyHorizon, e),
    landTint: mixRgb(a.landTint, b.landTint, e),
    night,
    starsA: clamp((night - 0.22) / 0.65, 0, 1),
    lightsA: smoothstep(0.15, 0.68, night),
  };
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface Firefly {
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  phase: number;
  speed: number;
}

const FIREFLY_COUNT = 30;

export function createMountainObservatoryScene(
  initialCols: number,
  initialRows: number,
) {
  let cols = initialCols;
  let rows = initialRows;

  // Responsive isotropic layout metrics (recomputed on resize)
  let widthPx = cols * CELL_W;
  let heightPx = rows * CELL_H;
  let unitPx = Math.min(heightPx, widthPx * 1.32);
  let isCompact = widthPx / Math.max(1, heightPx) < 1.05;
  let horizonV = isCompact ? 0.72 : 0.65;
  let horizonRow = Math.round(horizonV * rows);
  let viaductRow =
    horizonRow - Math.max(5, Math.round((0.072 * unitPx) / CELL_H));
  let viaductEndCol = Math.round((isCompact ? 0.44 : 0.43) * cols);

  let kind = new Uint8Array(cols * rows);
  let baseR = new Float32Array(cols * rows);
  let baseG = new Float32Array(cols * rows);
  let baseB = new Float32Array(cols * rows);
  let baseD = new Float32Array(cols * rows);

  // Light Mode dedicated high-contrast ink palette per static cell
  let lightR = new Float32Array(cols * rows);
  let lightG = new Float32Array(cols * rows);
  let lightB = new Float32Array(cols * rows);
  let lightD = new Float32Array(cols * rows);

  let reflectR = new Float32Array(cols);
  let reflectG = new Float32Array(cols);
  let reflectB = new Float32Array(cols);
  let reflectStrength = new Float32Array(cols);

  let foliageCells: number[] = [];
  let flies: Firefly[] = [];
  let smoke: Particle[] = [];
  let meteors: Particle[] = [];

  let domeOrigin = { x: 0, y: 0 };
  let chimneyCell = { col: -1, row: -1 };
  let staticDark = new Uint8ClampedArray(cols * rows * 4);
  let staticLight = new Uint8ClampedArray(cols * rows * 4);
  let pixels = new Uint8ClampedArray(cols * rows * 4);

  /**
   * Right-wing ridge elevation above horizon, measured in isotropic `unitPx` units
   * (`rx` = distance inward from right edge in `unitPx`).
   */
  const rightRidgeHeight = (rx: number, maxSpanRx: number): number => {
    if (rx > maxSpanRx) return -0.04;
    const t = 1 - smoothstep(0.0, maxSpanRx, rx);
    const plateau = smoothstep(0.35, 0.85, t) * 0.165;
    const crown = smoothstep(0.75, 1.0, t) * 0.035;
    const jag = (valueNoise(rx * 16, 4.1) - 0.5) * 0.022;
    return -0.012 + plateau + crown + jag;
  };

  /**
   * Left-wing alpine peaks elevation above horizon, measured in isotropic `unitPx` units
   * (`lx` = distance from left edge in `unitPx`).
   */
  const leftMountainsHeight = (
    lx: number,
    maxLeftLx: number,
    tunnelCenterLx: number,
  ) => {
    const fadeOut = 1 - smoothstep(maxLeftLx * 0.72, maxLeftLx * 1.05, lx);
    const p1Center = isCompact ? 0.15 : 0.22;
    const p1Width = isCompact ? 0.026 : 0.036;
    const p1Amp = isCompact ? 0.27 : 0.33;

    const p2Center = isCompact ? 0.34 : 0.52;
    const p2Width = isCompact ? 0.018 : 0.028;
    const p2Amp = isCompact ? 0.18 : 0.24;

    const peak1 = Math.exp(-((lx - p1Center) ** 2) / p1Width) * p1Amp;
    const peak2 = Math.exp(-((lx - p2Center) ** 2) / p2Width) * p2Amp;
    const baseRidge = fadeOut * 0.055;
    const jag = (fbm(lx * 14, 1.7) - 0.5) * 0.042 * fadeOut;
    const farH = (peak1 + peak2 + baseRidge + jag) * fadeOut;

    const tunnelHill = Math.exp(-((lx - tunnelCenterLx) ** 2) / 0.008) * 0.115;
    const leftShore = (1 - smoothstep(0.0, 0.22, lx)) * 0.095;
    const midNoise = (valueNoise(lx * 20, 8.3) - 0.5) * 0.016;
    const midH = Math.max(0, tunnelHill + leftShore + midNoise);

    return { farH, midH };
  };

  const buildStaticScene = () => {
    const total = cols * rows;
    widthPx = Math.max(1, cols * CELL_W);
    heightPx = Math.max(1, rows * CELL_H);
    const aspect = widthPx / heightPx;
    isCompact = aspect < 1.05;
    // Isotropic scale prevents vertical stretching ("gepeng") on portrait phones
    unitPx = Math.min(heightPx, widthPx * (isCompact ? 1.25 : 1.35));

    horizonV = isCompact ? 0.72 : 0.65;
    horizonRow = Math.round(horizonV * rows);
    const horizonPxY = horizonRow * CELL_H;

    const viaductHeightPx = 0.074 * unitPx;
    viaductRow = Math.max(
      4,
      horizonRow - Math.max(5, Math.round(viaductHeightPx / CELL_H)),
    );
    viaductEndCol = Math.round((isCompact ? 0.44 : 0.43) * cols);

    kind = new Uint8Array(total);
    baseR = new Float32Array(total);
    baseG = new Float32Array(total);
    baseB = new Float32Array(total);
    baseD = new Float32Array(total);
    lightR = new Float32Array(total);
    lightG = new Float32Array(total);
    lightB = new Float32Array(total);
    lightD = new Float32Array(total);
    reflectR = new Float32Array(cols);
    reflectG = new Float32Array(cols);
    reflectB = new Float32Array(cols);
    reflectStrength = new Float32Array(cols);
    foliageCells = [];
    smoke = [];
    staticDark = new Uint8ClampedArray(total * 4);
    staticLight = new Uint8ClampedArray(total * 4);
    pixels = new Uint8ClampedArray(total * 4);

    const put = (
      idx: number,
      k: number,
      dr: number,
      dg: number,
      db: number,
      dd: number,
      lr: number,
      lg: number,
      lb: number,
      ld: number,
    ) => {
      kind[idx] = k;
      baseR[idx] = dr;
      baseG[idx] = dg;
      baseB[idx] = db;
      baseD[idx] = dd;
      lightR[idx] = lr;
      lightG[idx] = lg;
      lightB[idx] = lb;
      lightD[idx] = ld;
    };

    const maxRightSpanRx = isCompact ? 0.4 : (widthPx * 0.46) / unitPx;
    const maxLeftLx = (viaductEndCol * CELL_W) / unitPx;
    const tunnelCenterLx = maxLeftLx * 0.97;

    const ridgeTopPxByCol = new Float32Array(cols);
    for (let x = 0; x < cols; x++) {
      const rx = (widthPx - (x + 0.5) * CELL_W) / unitPx;
      ridgeTopPxByCol[x] =
        horizonPxY - rightRidgeHeight(rx, maxRightSpanRx) * unitPx;
    }

    // 1. Sky, Lake, Left Isotropic Twin Peaks & Right Rocky Ridge
    for (let y = 0; y < rows; y++) {
      const py = (y + 0.5) * CELL_H;
      const elevAboveHorizon = (horizonPxY - py) / unitPx;

      for (let x = 0; x < cols; x++) {
        const px = (x + 0.5) * CELL_W;
        const lx = px / unitPx;
        const wx = px / unitPx;
        const wy = py / unitPx;
        const idx = y * cols + x;

        kind[idx] = y < horizonRow ? CellKind.Sky : CellKind.Lake;

        // Left Twin Mountains (measured in isotropic `unitPx` so slopes never squish!)
        if (x < viaductEndCol + Math.round(cols * 0.05) && y < horizonRow) {
          const { farH, midH } = leftMountainsHeight(
            lx,
            maxLeftLx,
            tunnelCenterLx,
          );
          if (farH > 0.005 && elevAboveHorizon <= farH) {
            const distFromPeak = farH - elevAboveHorizon;
            const snowDepth =
              0.052 + (valueNoise(wx * 28, wy * 24) - 0.5) * 0.022;
            const isHighPeak = farH > (isCompact ? 0.16 : 0.18);

            if (isHighPeak && distFromPeak < 0.011) {
              // Crisp mountain ridge outline so snow cap pops against white paper sky in Light Mode!
              put(
                idx,
                CellKind.SnowRidgeEdge,
                232,
                240,
                255,
                0.88,
                38,
                72,
                138,
                0.72,
              );
            } else if (isHighPeak && distFromPeak < snowDepth) {
              // Negative-space bright snow cap in Light Mode, luminous white in Dark Mode
              put(
                idx,
                CellKind.SnowCap,
                216,
                228,
                252,
                0.82,
                168,
                198,
                240,
                0.16,
              );
            } else {
              const depth = clamp(distFromPeak / 0.26, 0, 1);
              put(
                idx,
                CellKind.FarMountain,
                48 + 20 * (1 - depth),
                68 + 26 * (1 - depth),
                118 + 36 * (1 - depth),
                0.58 - 0.1 * depth,
                30 + 14 * depth,
                56 + 18 * depth,
                116 + 24 * (1 - depth),
                0.78 - 0.12 * depth,
              );
            }
          }

          if (midH > 0.005 && elevAboveHorizon <= midH) {
            const n = valueNoise(wx * 38, wy * 38);
            put(
              idx,
              CellKind.MidMountain,
              32 + 18 * n,
              72 + 28 * n,
              64 + 18 * n,
              0.7,
              20 + 14 * n,
              76 + 24 * n,
              58 + 16 * n,
              0.82,
            );
          }
        }

        // Right Rocky Headland & Grass Cap
        const ridgeTopPx = ridgeTopPxByCol[x];
        if (py >= ridgeTopPx && y <= horizonRow + 2) {
          const depth = clamp((py - ridgeTopPx) / (0.24 * unitPx), 0, 1);
          const n = valueNoise(wx * 38, wy * 42);
          const strata =
            0.84 + 0.16 * Math.sin(wy * 88 + valueNoise(wx * 8, wy * 8) * 3.5);
          const m = (0.74 + 0.44 * n) * (1 - 0.34 * depth) * strata;

          if (py - ridgeTopPx < 0.018 * unitPx) {
            put(
              idx,
              CellKind.Foliage,
              36 + 24 * n,
              114 + 36 * n,
              52 + 18 * n,
              0.78,
              18 + 14 * n,
              96 + 28 * n,
              46 + 14 * n,
              0.84,
            );
          } else {
            put(
              idx,
              CellKind.Rock,
              102 * m,
              92 * m,
              86 * m,
              0.72 * (1 - 0.18 * depth),
              64 * m,
              56 * m,
              54 * m,
              0.78 * (1 - 0.15 * depth),
            );
          }
        }
      }
    }

    // 2. Left Wing: Isotropic Semicircular Arched Stone Viaduct
    const archSpacingCols = Math.max(8, Math.round((0.076 * unitPx) / CELL_W));
    const archRadiusPx = archSpacingCols * CELL_W * 0.36;

    for (let x = 0; x <= viaductEndCol && x < cols; x++) {
      const localXCols = x % archSpacingCols;
      const dxPx = Math.abs(localXCols - archSpacingCols * 0.5) * CELL_W;

      for (let y = viaductRow; y <= horizonRow + 1 && y < rows; y++) {
        const archTopRow = viaductRow + 2;
        const archSpringPxY = archTopRow * CELL_H + archRadiusPx;
        const py = (y + 0.5) * CELL_H;
        const dyPx = py - archSpringPxY;

        const inArchOpening =
          y >= archTopRow &&
          dxPx < archRadiusPx &&
          (dyPx < 0
            ? dxPx * dxPx + dyPx * dyPx < archRadiusPx * archRadiusPx
            : true);

        if (inArchOpening) continue;

        const idx = y * cols + x;
        if (kind[idx] === CellKind.MidMountain && x > viaductEndCol - 7)
          continue;

        const s = y === viaductRow ? 1.12 : 0.86 + 0.14 * hash(x, y);
        put(
          idx,
          CellKind.Viaduct,
          134 * s,
          142 * s,
          164 * s,
          y === viaductRow ? 0.9 : 0.76,
          44 * s,
          58 * s,
          88 * s,
          y === viaductRow ? 0.92 : 0.82,
        );
      }
    }

    // 3. Right Wing: Isotropic Pine Trees (rx in unitPx from right edge)
    const pinesSpec = isCompact
      ? [
          { rx: 0.045, h: 0.16, halfW: 0.048 },
          { rx: 0.125, h: 0.135, halfW: 0.042 },
          { rx: 0.335, h: 0.125, halfW: 0.038 },
        ]
      : [
          { rx: 0.055, h: 0.195, halfW: 0.056 },
          { rx: 0.135, h: 0.215, halfW: 0.062 },
          { rx: 0.285, h: 0.175, halfW: 0.05 },
          { rx: 0.485, h: 0.15, halfW: 0.045 },
          { rx: 0.655, h: 0.155, halfW: 0.046 },
          { rx: 0.735, h: 0.125, halfW: 0.038 },
        ];

    for (const pine of pinesSpec) {
      if (pine.rx > maxRightSpanRx) continue;
      const centerPxX = widthPx - pine.rx * unitPx;
      const centerCol = clamp(Math.round(centerPxX / CELL_W), 0, cols - 1);
      const halfPinePxW = pine.halfW * unitPx;
      const xSpan = Math.ceil((halfPinePxW / CELL_W) * 1.15);
      const leftCol = clamp(centerCol - xSpan, 0, cols - 1);
      const rightCol = clamp(centerCol + xSpan, 0, cols - 1);
      const basePxY =
        Math.max(
          ridgeTopPxByCol[leftCol],
          ridgeTopPxByCol[centerCol],
          ridgeTopPxByCol[rightCol],
        ) +
        0.012 * unitPx;
      const heightPinePx = pine.h * unitPx;
      const topPxY = basePxY - heightPinePx;
      const y0 = Math.max(0, Math.floor(topPxY / CELL_H));
      const y1 = Math.min(rows - 1, Math.ceil(basePxY / CELL_H));

      for (let y = y0; y <= y1; y++) {
        const py = (y + 0.5) * CELL_H;
        const t = clamp((py - topPxY) / Math.max(1, heightPinePx), 0, 1);
        const tier = (t * 3.5) % 1;
        const wPx = halfPinePxW * (0.14 + 0.86 * t) * (0.58 + 0.42 * tier);

        for (
          let x = Math.max(0, centerCol - xSpan);
          x <= Math.min(cols - 1, centerCol + xSpan);
          x++
        ) {
          const px = (x + 0.5) * CELL_W;
          const dxPx = Math.abs(px - centerPxX);
          const idx = y * cols + x;
          if (dxPx < wPx) {
            const n = valueNoise((px / unitPx) * 48, (py / unitPx) * 48);
            put(
              idx,
              CellKind.Foliage,
              26 + 20 * n,
              98 + 44 * n,
              58 + 22 * n,
              0.84,
              14 + 14 * n,
              86 + 32 * n,
              42 + 16 * n,
              0.88,
            );
          } else if (
            dxPx < Math.max(CELL_W * 0.8, halfPinePxW * 0.12) &&
            t > 0.86
          ) {
            put(idx, CellKind.CabinWood, 96, 64, 44, 0.8, 78, 48, 30, 0.85);
          }
        }
      }
    }

    // 4. Right Wing: Warm Alpine Timber Cabin (desktop & tablet where span allows)
    const cabinRx = 0.575;
    if (!isCompact && cabinRx < maxRightSpanRx - 0.04) {
      const cabCenterPxX = widthPx - cabinRx * unitPx;
      const cabCenterCol = clamp(
        Math.round(cabCenterPxX / CELL_W),
        0,
        cols - 1,
      );
      const cabHPx = 0.056 * unitPx;
      const cabHalfWPx = 0.042 * unitPx;

      const cLeft = clamp(
        Math.round((cabCenterPxX - cabHalfWPx) / CELL_W),
        0,
        cols - 1,
      );
      const cRight = clamp(
        Math.round((cabCenterPxX + cabHalfWPx) / CELL_W),
        0,
        cols - 1,
      );
      const cabBasePxY =
        Math.max(
          ridgeTopPxByCol[cLeft],
          ridgeTopPxByCol[cabCenterCol],
          ridgeTopPxByCol[cRight],
        ) +
        0.01 * unitPx;
      const cBottom = Math.min(rows - 1, Math.round(cabBasePxY / CELL_H));
      const cWallTop = Math.round((cabBasePxY - cabHPx * 0.58) / CELL_H);
      const cRoofTop = Math.round((cabBasePxY - cabHPx) / CELL_H);

      for (let y = cRoofTop; y <= cBottom; y++) {
        for (let x = cLeft - 2; x <= cRight + 2; x++) {
          if (x < 0 || x >= cols || y < 0 || y >= rows) continue;
          const idx = y * cols + x;
          if (y < cWallTop) {
            const roofT = (y - cRoofTop) / Math.max(1, cWallTop - cRoofTop);
            const halfSpan = ((cRight - cLeft) * 0.5 + 2) * roofT;
            const mid = (cLeft + cRight) * 0.5;
            if (Math.abs(x - mid) <= halfSpan) {
              put(idx, CellKind.CabinRoof, 156, 58, 48, 0.88, 168, 42, 36, 0.9);
            }
          } else if (x >= cLeft && x <= cRight) {
            const isWin =
              Math.abs(y - Math.round((cWallTop + cBottom) * 0.5)) <= 1 &&
              (Math.abs(x - (cLeft + 2)) <= 1 ||
                Math.abs(x - (cRight - 2)) <= 1);
            if (isWin) {
              put(idx, CellKind.Window, 255, 210, 105, 0.97, 214, 96, 8, 0.97);
            } else {
              put(idx, CellKind.CabinWood, 114, 78, 54, 0.82, 86, 54, 36, 0.85);
            }
          }
        }
      }

      const chimCol = cRight - 1;
      for (let y = cRoofTop - 2; y <= cWallTop; y++) {
        if (y >= 0 && y < rows && chimCol >= 0 && chimCol < cols) {
          put(
            y * cols + chimCol,
            CellKind.Rock,
            124,
            116,
            112,
            0.86,
            72,
            66,
            64,
            0.88,
          );
        }
      }
      chimneyCell = { col: chimCol, row: Math.max(1, cRoofTop - 3) };

      for (let x = cLeft; x <= cRight; x++) {
        if (x >= 0 && x < cols) {
          reflectR[x] = 255;
          reflectG[x] = 188;
          reflectB[x] = 84;
          reflectStrength[x] = 0.58;
        }
      }
    } else {
      chimneyCell = { col: -1, row: -1 };
    }

    // 5. Right Wing Focal Point: True-Circle Astronomical Observatory Dome
    const obsRx = isCompact ? 0.22 : 0.375;
    const obsCenterPxX = widthPx - obsRx * unitPx;
    const obsCenterCol = clamp(Math.round(obsCenterPxX / CELL_W), 0, cols - 1);
    const obsWallHPx = (isCompact ? 0.064 : 0.074) * unitPx;
    const domeRadiusPx = (isCompact ? 0.058 : 0.068) * unitPx;
    const obsHalfCols = Math.max(4, Math.ceil(domeRadiusPx / CELL_W) + 1);
    const obsLeftCol = clamp(obsCenterCol - obsHalfCols, 0, cols - 1);
    const obsRightCol = clamp(obsCenterCol + obsHalfCols, 0, cols - 1);
    // Anchor observatory base to the lowest terrain column across its full footprint
    const obsBasePxY =
      Math.max(
        ridgeTopPxByCol[obsLeftCol],
        ridgeTopPxByCol[obsCenterCol],
        ridgeTopPxByCol[obsRightCol],
      ) +
      0.012 * unitPx;
    const domeCenterPxY = obsBasePxY - obsWallHPx;

    domeOrigin = {
      x: (obsCenterPxX + domeRadiusPx * 0.22) / unitPx,
      y: (domeCenterPxY - domeRadiusPx * 0.55) / unitPx,
    };

    const obsBottomRow = Math.min(rows - 1, Math.round(obsBasePxY / CELL_H));
    const obsWallTopRow = Math.round(domeCenterPxY / CELL_H);
    const obsDomeTopRow = Math.max(
      1,
      Math.floor((domeCenterPxY - domeRadiusPx - 4) / CELL_H),
    );

    for (let y = obsDomeTopRow; y <= obsBottomRow; y++) {
      const py = (y + 0.5) * CELL_H;
      for (
        let x = obsCenterCol - obsHalfCols;
        x <= obsCenterCol + obsHalfCols;
        x++
      ) {
        if (x < 0 || x >= cols || y < 0 || y >= rows) continue;
        const px = (x + 0.5) * CELL_W;
        const dxPx = px - obsCenterPxX;
        const dyPx = py - domeCenterPxY;
        const idx = y * cols + x;

        if (py <= domeCenterPxY) {
          const distPx = Math.sqrt(dxPx * dxPx + dyPx * dyPx);
          if (distPx <= domeRadiusPx) {
            const slitOffset = dxPx + dyPx * 0.42;
            if (
              Math.abs(slitOffset) < domeRadiusPx * 0.19 &&
              dyPx < -domeRadiusPx * 0.12
            ) {
              put(
                idx,
                CellKind.DomeSlit,
                92,
                218,
                255,
                0.94,
                8,
                124,
                214,
                0.96,
              );
            } else {
              const lit = clamp(
                0.76 -
                  (dxPx / domeRadiusPx) * 0.28 -
                  (dyPx / domeRadiusPx) * 0.18,
                0.48,
                1.08,
              );
              put(
                idx,
                CellKind.ObservatoryDome,
                228 * lit,
                234 * lit,
                246 * lit,
                0.9,
                52 * lit,
                84 * lit,
                148 * lit,
                0.84,
              );
            }
          }
        } else if (Math.abs(dxPx) <= domeRadiusPx * 1.04) {
          const isCornice = y <= obsWallTopRow + 1;
          const relY =
            (y - obsWallTopRow) / Math.max(1, obsBottomRow - obsWallTopRow);
          const isWin =
            Math.abs(relY - 0.52) < 0.17 &&
            (Math.abs(dxPx) < domeRadiusPx * 0.19 ||
              Math.abs(Math.abs(dxPx) - domeRadiusPx * 0.56) <
                domeRadiusPx * 0.15);

          if (isCornice) {
            put(
              idx,
              CellKind.ObservatoryDome,
              172,
              184,
              208,
              0.92,
              34,
              58,
              108,
              0.9,
            );
          } else if (isWin) {
            put(idx, CellKind.Window, 255, 214, 118, 0.97, 214, 96, 8, 0.97);
          } else {
            const cylLit = clamp(
              0.8 - (dxPx / domeRadiusPx) * 0.24,
              0.52,
              1.02,
            );
            put(
              idx,
              CellKind.ObservatoryWall,
              202 * cylLit,
              208 * cylLit,
              222 * cylLit,
              0.84,
              44 * cylLit,
              68 * cylLit,
              122 * cylLit,
              0.8,
            );
          }
        }
      }
    }

    for (
      let x = obsCenterCol - obsHalfCols;
      x <= obsCenterCol + obsHalfCols;
      x++
    ) {
      if (x >= 0 && x < cols) {
        reflectR[x] = 150;
        reflectG[x] = 214;
        reflectB[x] = 255;
        reflectStrength[x] = 0.68;
      }
    }

    // 6. Right Wing: Telemetry Radio Mast with Red Aviation Beacon
    const mastRx = isCompact ? 0.085 : 0.205;
    const mastCol = clamp(
      Math.round((widthPx - mastRx * unitPx) / CELL_W),
      0,
      cols - 1,
    );
    const mastBasePxY = ridgeTopPxByCol[mastCol] + 0.008 * unitPx;
    const mastHPx = (isCompact ? 0.155 : 0.195) * unitPx;
    const mastBaseRow = Math.min(rows - 1, Math.round(mastBasePxY / CELL_H));
    const mastTopRow = Math.max(
      2,
      Math.round((mastBasePxY - mastHPx) / CELL_H),
    );

    for (let y = mastTopRow; y <= mastBaseRow; y++) {
      const t = (y - mastTopRow) / Math.max(1, mastBaseRow - mastTopRow);
      const halfW = t > 0.68 ? 1 : 0;
      for (let dx = -halfW; dx <= halfW; dx++) {
        const cx = mastCol + dx;
        if (cx >= 0 && cx < cols) {
          put(
            y * cols + cx,
            CellKind.SteelMast,
            154,
            168,
            194,
            y % 2 === 0 ? 0.84 : 0.64,
            42,
            58,
            92,
            y % 2 === 0 ? 0.86 : 0.68,
          );
        }
      }
      if (y === mastTopRow + 3 || y === mastTopRow + 7) {
        for (let dx = -2; dx <= 2; dx++) {
          if (mastCol + dx >= 0 && mastCol + dx < cols) {
            put(
              y * cols + (mastCol + dx),
              CellKind.SteelMast,
              186,
              198,
              220,
              0.88,
              36,
              52,
              84,
              0.88,
            );
          }
        }
      }
    }
    if (mastTopRow - 1 >= 0) {
      put(
        (mastTopRow - 1) * cols + mastCol,
        CellKind.Beacon,
        255,
        68,
        68,
        0.98,
        220,
        32,
        32,
        0.98,
      );
    }

    for (let i = 0; i < total; i++) {
      if (kind[i] === CellKind.Foliage) foliageCells.push(i);
      const k = kind[i];
      if (
        k !== CellKind.Sky &&
        k !== CellKind.Lake &&
        k !== CellKind.Foliage &&
        k !== CellKind.Window &&
        k !== CellKind.DomeSlit &&
        k !== CellKind.Beacon
      ) {
        const p = i * 4;
        staticDark[p] = clamp(Math.round(baseR[i] * 0.78), 0, 255);
        staticDark[p + 1] = clamp(Math.round(baseG[i] * 0.86), 0, 255);
        staticDark[p + 2] = clamp(Math.round(baseB[i] * 1.05), 0, 255);
        staticDark[p + 3] = clamp(Math.round(baseD[i] * 255), 0, 255);

        staticLight[p] = clamp(Math.round(lightR[i]), 0, 255);
        staticLight[p + 1] = clamp(Math.round(lightG[i]), 0, 255);
        staticLight[p + 2] = clamp(Math.round(lightB[i]), 0, 255);
        staticLight[p + 3] = clamp(Math.round(lightD[i] * 255), 0, 255);
      }
    }

    flies = [];
    for (let n = 0; n < FIREFLY_COUNT && foliageCells.length > 0; n++) {
      const cell =
        foliageCells[Math.floor(hash(n * 19.3, 7.1) * foliageCells.length)];
      const hx = cell % cols;
      const hy = Math.floor(cell / cols);
      flies.push({
        homeX: hx,
        homeY: hy,
        x: hx,
        y: hy,
        phase: hash(n, 3.3) * Math.PI * 2,
        speed: 0.65 + hash(n, 9.7) * 0.75,
      });
    }
  };

  buildStaticScene();

  const resize = (nextCols: number, nextRows: number) => {
    cols = nextCols;
    rows = nextRows;
    buildStaticScene();
  };

  const setCell = (
    x: number,
    y: number,
    r: number,
    g: number,
    b: number,
    density: number,
  ) => {
    const xi = Math.round(x);
    const yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= cols || yi >= rows) return;
    const p = (yi * cols + xi) * 4;
    pixels[p] = clamp(Math.round(r), 0, 255);
    pixels[p + 1] = clamp(Math.round(g), 0, 255);
    pixels[p + 2] = clamp(Math.round(b), 0, 255);
    pixels[p + 3] = Math.max(
      pixels[p + 3],
      clamp(Math.round(density * 255), 0, 255),
    );
  };

  const paint = (
    timeSec: number,
    isDark: boolean,
    palette: TimePalette,
  ): Uint8ClampedArray => {
    const tm = timeSec * 1000;
    const maxWx = widthPx / unitPx;
    const horizonWy = (horizonRow * CELL_H) / unitPx;

    // Isotropic sun & moon positions (always circular!)
    const sunF = (palette.hour - 6) / 12;
    const sunUp = sunF > 0 && sunF < 1;
    const sunFc = clamp(sunF, 0, 1);
    const sun = {
      x: maxWx * (0.12 + 0.76 * sunFc),
      y: horizonWy - 0.04 - 0.36 * Math.sin(Math.PI * sunFc),
      up: sunUp,
    };

    const moonFm = ((((palette.hour - 18) % 24) + 24) % 24) / 12;
    const moonFc = Math.min(1, moonFm);
    const moon = {
      x: maxWx * (0.15 + 0.68 * moonFc),
      y: horizonWy - 0.06 - 0.34 * Math.sin(Math.PI * moonFc),
      up: moonFm < 1,
    };

    const lightsA = isDark
      ? Math.max(0.88, palette.lightsA)
      : Math.max(0.65, palette.lightsA);
    const starsA = isDark ? Math.max(0.75, palette.starsA) : 0;
    const tn = isDark ? ([0.78, 0.86, 1.05] as const) : ([1, 1, 1] as const);
    const top = palette.skyTop;
    const bot = palette.skyHorizon;

    const beamSweep = -0.52 + 0.24 * Math.sin(timeSec * 0.35);
    const beamDirX = Math.sin(beamSweep);
    const beamDirY = -Math.cos(beamSweep);

    // Train cycle along left viaduct (computed upfront so lake reflections match 1:1)
    const viaductEndU = viaductEndCol / Math.max(1, cols);
    const trainCycle = (timeSec * 0.042) % 1.0;
    const trainHeadU = -0.18 + trainCycle * (viaductEndU + 0.26);
    const tunnelCol = Math.max(1, viaductEndCol - 4);
    const headCol = Math.round(trainHeadU * cols);
    const carLen = Math.max(4, Math.round((0.032 * unitPx) / CELL_W));
    const numCars = isCompact ? 4 : 5;
    const trainTailCol = headCol - numCars * (carLen + 1) + 1;

    pixels.set(isDark ? staticDark : staticLight);

    for (let y = 0; y < rows; y++) {
      const v = (y + 0.5) / rows;
      const wy = ((y + 0.5) * CELL_H) / unitPx;

      for (let x = 0; x < cols; x++) {
        const wx = ((x + 0.5) * CELL_W) / unitPx;
        const i = y * cols + x;
        const k = kind[i];
        if (
          k !== CellKind.Sky &&
          k !== CellKind.Lake &&
          k !== CellKind.Foliage &&
          k !== CellKind.Window &&
          k !== CellKind.DomeSlit &&
          k !== CellKind.Beacon
        ) {
          continue;
        }
        const p = i * 4;

        let r = 0;
        let g = 0;
        let b = 0;
        let density = 0;

        if (k === CellKind.Sky) {
          const s = Math.pow(clamp(v / horizonV, 0, 1), 1.25);
          if (isDark) {
            r = top[0] + (bot[0] - top[0]) * s;
            g = top[1] + (bot[1] - top[1]) * s;
            b = top[2] + (bot[2] - top[2]) * s;
            density = 0.06 + 0.15 * s;
          } else {
            // Strategi 1: Pure clean #fcf8f8 paper sky (zero background noise!)
            r = 252;
            g = 248;
            b = 248;
            density = 0;
          }

          if (sun.up) {
            const dx = wx - sun.x;
            const dy = wy - sun.y;
            const d2 = dx * dx + dy * dy;
            const halo = Math.exp(-d2 / 0.038) * 0.52;
            if (halo > 0.04) {
              r = isDark ? r + 255 * halo : 234;
              g = isDark ? g + 175 * halo : 122;
              b = isDark ? b + 85 * halo : 18;
              density = Math.max(density, isDark ? halo * 0.72 : halo * 0.55);
            }
            if (d2 < 0.035 * 0.035) {
              r = isDark ? 255 : 224;
              g = isDark ? 222 : 104;
              b = isDark ? 135 : 12;
              density = 0.95;
            }
          }

          if (moon.up) {
            const mx = wx - moon.x;
            const my = wy - moon.y;
            const m2 = mx * mx + my * my;
            const halo = Math.exp(-m2 / 0.012) * 0.42;
            if (isDark && halo > 0.03) {
              r += 120 * halo;
              g += 150 * halo;
              b += 220 * halo;
              density = Math.max(density, halo * 0.58);
            }
            if (m2 < 0.032 * 0.032) {
              const ex = mx - 0.012;
              const ey = my + 0.006;
              if (ex * ex + ey * ey > 0.00075) {
                r = isDark ? 236 : 37;
                g = isDark ? 242 : 88;
                b = isDark ? 255 : 198;
                density = 0.92;
              }
            }
          }

          // Drifting clouds (single-octave noise for low CPU footprint)
          const cloud =
            smoothstep(
              0.52,
              0.78,
              valueNoise(wx * 2.1 - timeSec * 0.02, wy * 4.8 + 3.1),
            ) *
            (1 - 0.35 * s);
          if (cloud > 0.05) {
            if (isDark) {
              const cw = cloud * 0.78;
              r += (154 - r) * cw;
              g += (174 - g) * cw;
              b += (220 - b) * cw;
              density = Math.max(density, 0.16 + cloud * 0.44);
            } else {
              r = 96;
              g = 132;
              b = 194;
              density = Math.max(density, 0.18 + cloud * 0.36);
            }
          }

          // Twinkling stars (dark mode only so light mode sky stays clean)
          if (
            starsA > 0.05 &&
            cloud < 0.24 &&
            hash(x * 13.1, y * 7.7) > 0.983
          ) {
            const tw =
              (0.4 + 0.6 * Math.abs(Math.sin(tm * 0.0021 + x * 3.1))) * starsA;
            r = 215;
            g = 228;
            b = 255;
            density = Math.max(density, 0.36 + 0.62 * tw);
          }

          // Observatory sky-survey beam
          const bx = wx - domeOrigin.x;
          const by = wy - domeOrigin.y;
          const along = bx * beamDirX + by * beamDirY;
          if (along > 0.01 && along < 0.44) {
            const perp = Math.abs(bx * -beamDirY + by * beamDirX);
            const halfCone = 0.005 + 0.028 * (along / 0.44);
            if (perp < halfCone) {
              const w =
                (1 - perp / halfCone) * (1 - along / 0.44) * 0.72 * lightsA;
              if (w > 0.06) {
                r = isDark ? r + 125 * w : 14;
                g = isDark ? g + 225 * w : 128;
                b = isDark ? b + 255 * w : 218;
                density = Math.max(
                  density,
                  isDark ? 0.24 + w * 0.72 : 0.22 + w * 0.56,
                );
              }
            }
          }
        } else if (k === CellKind.Lake) {
          const d = clamp((v - horizonV) / Math.max(0.05, 1 - horizonV), 0, 1);
          const wave = valueNoise(
            wx * 16 + timeSec * 0.42,
            wy * 88 - timeSec * 0.72,
          );
          const glitter = smoothstep(
            0.5,
            0.82,
            valueNoise(wx * 36 + timeSec * 0.6, wy * 132 - timeSec * 1.1),
          );

          if (isDark) {
            r = 16 + 24 * (1 - d) + 22 * wave;
            g = 54 + 42 * (1 - d) + 34 * wave;
            b = 116 + 66 * (1 - d) + 44 * wave;
            density = 0.22 + 0.28 * wave * (1 - 0.35 * d);
          } else {
            r = 26 + 16 * wave;
            g = 88 + 28 * wave;
            b = 176 + 34 * wave;
            density = 0.28 + 0.32 * wave * (1 - 0.3 * d);
          }

          // Observatory & cabin lake reflections (subtle wave-crest shimmer)
          const refS =
            reflectStrength[x] *
            lightsA *
            Math.exp(-d * 5.2) *
            smoothstep(0.38, 0.88, glitter);
          if (refS > 0.04) {
            if (isDark) {
              const mixT = Math.min(0.75, refS * 0.9);
              r += (reflectR[x] - r) * mixT;
              g += (reflectG[x] - g) * mixT;
              b += (reflectB[x] - b) * mixT;
            } else {
              const isWarm = reflectR[x] > 200;
              const tr = isWarm ? 204 : 18;
              const tg = isWarm ? 112 : 118;
              const tb = isWarm ? 34 : 196;
              const mixT = Math.min(0.42, refS * 0.55);
              r += (tr - r) * mixT;
              g += (tg - g) * mixT;
              b += (tb - b) * mixT;
            }
            density = Math.max(density, 0.3 + refS * 0.38);
          }

          // Moving Night Express lake reflection (synced 1:1 with visible train cars)
          if (
            x < tunnelCol &&
            x >= trainTailCol &&
            x <= headCol &&
            (headCol - x) % (carLen + 1) < carLen
          ) {
            const trainWave =
              Math.exp(-d * 4.8) * smoothstep(0.34, 0.86, glitter);
            if (trainWave > 0.05) {
              const tr = isDark ? 255 : 212;
              const tg = isDark ? 204 : 116;
              const tb = isDark ? 98 : 28;
              const mixT = isDark
                ? Math.min(0.8, trainWave * 0.9)
                : Math.min(0.48, trainWave * 0.62);
              r += (tr - r) * mixT;
              g += (tg - g) * mixT;
              b += (tb - b) * mixT;
              density = Math.max(density, 0.34 + trainWave * 0.42);
            }
          }

          // Sun / Moon glitter path
          if (sun.up) {
            const dx = wx - sun.x;
            const w = Math.exp((-dx * dx) / (0.004 + d * 0.026)) * glitter;
            if (w > 0.06) {
              r = isDark ? 255 : 218;
              g = isDark ? 215 : 108;
              b = isDark ? 140 : 14;
              density = Math.max(density, 0.48 + 0.48 * w);
            }
          } else if (moon.up && isDark) {
            const dx = wx - moon.x;
            const w =
              Math.exp((-dx * dx) / (0.003 + d * 0.022)) * glitter * 0.85;
            if (w > 0.05) {
              r = 195;
              g = 218;
              b = 255;
              density = Math.max(density, 0.42 + 0.48 * w);
            }
          }
        } else if (k === CellKind.Foliage) {
          const swayPhase =
            0.5 +
            0.5 *
              Math.sin(
                tm * 0.0015 -
                  x * 0.06 +
                  y * 0.03 +
                  valueNoise(x * 0.03, y * 0.05) * 3,
              );
          const sway = Math.round(
            (swayPhase - 0.5) * 3 +
              Math.sin(tm * 0.003 + y * 0.3 + x * 0.12) * 0.8,
          );
          const j = y * cols + clamp(x + sway, 0, cols - 1);
          const from = kind[j] === CellKind.Foliage ? j : i;
          const bright =
            0.72 +
            0.48 * Math.pow(swayPhase, 1.5) +
            0.25 * (valueNoise(x * 0.8, y * 0.8 + tm * 0.004) - 0.5);

          if (isDark) {
            r = baseR[from] * bright * tn[0];
            g = baseG[from] * bright * tn[1];
            b = baseB[from] * bright * tn[2];
            density = clamp(
              baseD[from] * (0.82 + 0.22 * swayPhase),
              0.45,
              0.94,
            );
          } else {
            r = lightR[from] * bright;
            g = lightG[from] * bright;
            b = lightB[from] * bright;
            density = clamp(
              lightD[from] * (0.86 + 0.18 * swayPhase),
              0.55,
              0.96,
            );
          }
        } else if (k === CellKind.Window) {
          const glow = 0.9 + 0.1 * Math.sin(timeSec * 2.4 + x * 0.5);
          if (isDark) {
            r = 255 * glow;
            g = 210 * glow;
            b = 105 * glow;
          } else {
            r = 214;
            g = 94;
            b = 8;
          }
          density = 0.97;
        } else if (k === CellKind.DomeSlit) {
          const pulse = 0.82 + 0.18 * Math.sin(timeSec * 1.8);
          r = isDark ? 115 * pulse : 8;
          g = isDark ? 224 * pulse : 124;
          b = isDark ? 255 : 214;
          density = 0.95;
        } else if (k === CellKind.Beacon) {
          const blink =
            0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(timeSec * 3.4), 4);
          r = isDark ? 255 : 220;
          g = isDark ? Math.round(62 * blink) : 28;
          b = isDark ? Math.round(62 * blink) : 28;
          density = 0.56 + 0.44 * blink;
        } else {
          if (isDark) {
            r = baseR[i] * tn[0];
            g = baseG[i] * tn[1];
            b = baseB[i] * tn[2];
            density = baseD[i];
          } else {
            r = lightR[i];
            g = lightG[i];
            b = lightB[i];
            density = lightD[i];
          }
        }

        pixels[p] = clamp(Math.round(r), 0, 255);
        pixels[p + 1] = clamp(Math.round(g), 0, 255);
        pixels[p + 2] = clamp(Math.round(b), 0, 255);
        pixels[p + 3] = clamp(Math.round(density * 255), 0, 255);
      }
    }

    // Dynamic 1: Night Express Train along Left Viaduct (isotropic carriage sizing)
    const trainRow = viaductRow - 1;

    for (let beam = 1; beam <= 7; beam++) {
      const bx = headCol + beam;
      if (bx >= 0 && bx < tunnelCol) {
        const w = 1 - beam / 8;
        setCell(
          bx,
          trainRow,
          isDark ? 255 : 218,
          isDark ? 238 : 104,
          isDark ? 175 : 10,
          0.35 + 0.55 * w,
        );
      }
    }

    for (let car = 0; car < numCars; car++) {
      const cEnd = headCol - car * (carLen + 1);
      const cStart = cEnd - carLen + 1;
      for (let tx = cStart; tx <= cEnd; tx++) {
        if (tx < 0 || tx >= tunnelCol) continue;
        const isCarEdge = tx === cStart || tx === cEnd;
        setCell(
          tx,
          trainRow - 1,
          isDark ? 185 : 34,
          isDark ? 198 : 48,
          isDark ? 226 : 82,
          0.88,
        );
        if (!isCarEdge) {
          setCell(
            tx,
            trainRow,
            isDark ? 255 : 218,
            isDark ? 216 : 96,
            isDark ? 108 : 8,
            0.98,
          );
        } else {
          setCell(
            tx,
            trainRow,
            isDark ? 96 : 34,
            isDark ? 112 : 48,
            isDark ? 148 : 82,
            0.86,
          );
        }
      }
    }

    // Dynamic 2: Rising Cabin Chimney Smoke
    if (chimneyCell.col >= 0 && Math.random() < 0.26) {
      smoke.push({
        x: chimneyCell.col,
        y: chimneyCell.row,
        vx: -0.07 + (Math.random() - 0.5) * 0.1,
        vy: -0.17 - Math.random() * 0.12,
        life: 1,
      });
    }
    for (const puff of smoke) {
      puff.x += puff.vx + Math.sin(timeSec * 1.8 + puff.y * 0.25) * 0.05;
      puff.y += puff.vy;
      puff.life -= 0.024;
      if (puff.life > 0) {
        setCell(
          puff.x,
          puff.y,
          isDark ? 195 : 96,
          isDark ? 205 : 112,
          isDark ? 225 : 138,
          0.2 + 0.4 * puff.life,
        );
      }
    }
    smoke = smoke.filter((s) => s.life > 0 && s.y > 1);

    // Dynamic 3: Blinking Fireflies in Right Pine Forest
    if (lightsA > 0.28) {
      for (const fly of flies) {
        fly.x +=
          (valueNoise(fly.phase * 10, tm * 6e-4) - 0.5) * 0.45 * fly.speed +
          (fly.homeX - fly.x) * 0.012;
        fly.y +=
          (valueNoise(fly.phase * 10 + 5, tm * 5e-4) - 0.5) * 0.24 * fly.speed +
          (fly.homeY - fly.y) * 0.012;
        const blink =
          Math.pow(
            Math.max(0, Math.sin(tm * 0.0022 * fly.speed + fly.phase)),
            3,
          ) * lightsA;
        if (blink > 0.18) {
          setCell(
            fly.x,
            fly.y,
            isDark ? 205 : 214,
            isDark ? 255 : 108,
            isDark ? 105 : 8,
            0.58 + 0.42 * blink,
          );
        }
      }
    }

    // Dynamic 4: Night Shooting Meteors
    if (starsA > 0.45 && Math.random() < 0.008 && meteors.length < 2) {
      meteors.push({
        x: Math.random() * cols * 0.72 + cols * 0.06,
        y: 2 + Math.random() * rows * 0.16,
        vx: 2.0 + Math.random() * 1.1,
        vy: 0.6 + Math.random() * 0.4,
        life: 1,
      });
    }
    for (const m of meteors) {
      m.x += m.vx;
      m.y += m.vy;
      m.life -= 0.05;
      if (m.life <= 0) continue;
      for (let t = 0; t < 6; t++) {
        const tx = Math.round(m.x - m.vx * t * 0.55);
        const ty = Math.round(m.y - m.vy * t * 0.55);
        if (
          tx < 0 ||
          ty < 0 ||
          tx >= cols ||
          ty >= rows ||
          kind[ty * cols + tx] !== CellKind.Sky
        ) {
          continue;
        }
        const fade = m.life * (1 - t / 6);
        setCell(tx, ty, 232, 240, 255, fade * 0.96);
      }
    }
    meteors = meteors.filter((m) => m.life > 0 && m.x < cols);

    return pixels;
  };

  return { resize, paint };
}
