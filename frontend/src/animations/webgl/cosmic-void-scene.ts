/**
 * Subtle cosmic void ASCII scene for ErrorScreen (404 / empty space).
 * Uses sparse twinkling stars, faint gravitational void rings, and slow drifting
 * nebula wisps around a quiet central void.
 */
export interface CosmicVoidScene {
  paint(time: number, isDark: boolean): Uint8ClampedArray;
  resize(cols: number, rows: number): void;
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : v | 0;
}

export function createCosmicVoidScene(initialCols: number, initialRows: number): CosmicVoidScene {
  let cols = Math.max(1, initialCols);
  let rows = Math.max(1, initialRows);
  let buffer = new Uint8ClampedArray(cols * rows * 4);

  const resize = (nextCols: number, nextRows: number) => {
    cols = Math.max(1, nextCols);
    rows = Math.max(1, nextRows);
    buffer = new Uint8ClampedArray(cols * rows * 4);
  };

  const paint = (time: number, isDark: boolean): Uint8ClampedArray => {
    const t = time * 0.45;
    const invCols = 1 / cols;
    const invRows = 1 / rows;
    // Aspect-corrected radius around center (0.5, 0.5)
    const aspect = (cols * 5) / Math.max(1, rows * 8);

    for (let r = 0; r < rows; r++) {
      const ny = (r + 0.5) * invRows - 0.5;
      const rowOffset = r * cols * 4;

      for (let c = 0; c < cols; c++) {
        const nx = ((c + 0.5) * invCols - 0.5) * aspect;
        const dist = Math.sqrt(nx * nx + ny * ny);
        const angle = Math.atan2(ny, nx);

        // Faint gravitational void rings orbiting empty center
        const swirl = angle + t * 0.25 + 1.6 / (dist + 0.35);
        const ringWave = Math.sin(dist * 18.0 - t * 1.1 + Math.sin(swirl * 2.0) * 0.6);
        const ringBand = Math.max(0, ringWave) * Math.exp(-Math.abs(dist - 0.36) * 4.2);

        // Subtle nebula wisps in outer space
        const wisp =
          0.5 +
          0.5 *
            Math.sin(nx * 5.2 + t * 0.4 + Math.cos(ny * 4.8 - t * 0.3)) *
            Math.cos(ny * 5.6 - t * 0.35);
        const outerMask = Math.min(1, Math.max(0, (dist - 0.14) * 2.4)) * Math.exp(-dist * 1.35);

        // Sparse twinkling stars
        const starSeed = hash2d(c, r);
        let star = 0;
        if (starSeed > 0.986) {
          const twinkle = 0.55 + 0.45 * Math.sin(t * 2.4 + starSeed * 60.0);
          star = twinkle * (starSeed > 0.995 ? 0.85 : 0.48);
        }

        // Keep central void very quiet/empty
        const centerVoid = Math.min(1, Math.max(0, (dist - 0.12) * 3.0));
        const rawDensity = (ringBand * 0.36 + wisp * outerMask * 0.24) * centerVoid + star * (0.35 + 0.65 * centerVoid);
        const density = Math.min(0.72, Math.max(0, rawDensity));

        // Cosmic slate/indigo/governor-bay tint
        let cr: number;
        let cg: number;
        let cb: number;
        if (isDark) {
          cr = 120 + ringBand * 60 + star * 90;
          cg = 155 + ringBand * 55 + star * 85;
          cb = 235 + star * 20;
        } else {
          cr = 55 + ringBand * 25;
          cg = 82 + ringBand * 35;
          cb = 165 + ringBand * 55;
        }

        const idx = rowOffset + c * 4;
        buffer[idx] = clampByte(cr);
        buffer[idx + 1] = clampByte(cg);
        buffer[idx + 2] = clampByte(cb);
        buffer[idx + 3] = clampByte(density * 255);
      }
    }

    return buffer;
  };

  return { paint, resize };
}
