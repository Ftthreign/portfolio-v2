/**
 * Rotating 3D ASCII Planet / Star Core scene for SkillsSection center.
 * Uses analytical sphere shading + animated procedural surface bands & rim glow.
 */
export interface SkillsCoreScene {
  paint(time: number, isDark: boolean): Uint8ClampedArray;
  resize(cols: number, rows: number): void;
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : v | 0;
}

export function createSkillsCoreScene(initialCols: number, initialRows: number): SkillsCoreScene {
  let cols = Math.max(1, initialCols);
  let rows = Math.max(1, initialRows);
  let buffer = new Uint8ClampedArray(cols * rows * 4);

  const resize = (nextCols: number, nextRows: number) => {
    cols = Math.max(1, nextCols);
    rows = Math.max(1, nextRows);
    buffer = new Uint8ClampedArray(cols * rows * 4);
  };

  const paint = (time: number, isDark: boolean): Uint8ClampedArray => {
    const invCols = 1 / cols;
    const invRows = 1 / rows;
    const aspect = (cols * 5) / Math.max(1, rows * 8);
    const radius = 0.44;
    const spin = time * 0.75;

    // Light direction (normalized-ish top-left-front)
    const lx = -0.45;
    const ly = -0.38;
    const lz = 0.80;

    for (let r = 0; r < rows; r++) {
      const ny = (r + 0.5) * invRows - 0.5;
      const rowOffset = r * cols * 4;

      for (let c = 0; c < cols; c++) {
        const nx = ((c + 0.5) * invCols - 0.5) * aspect;
        const rr = nx * nx + ny * ny;
        const idx = rowOffset + c * 4;

        if (rr > radius * radius) {
          // Subtle outer corona glow just outside sphere edge
          const dist = Math.sqrt(rr) - radius;
          const halo = Math.max(0, 1 - dist * 14) * 0.25;
          buffer[idx] = isDark ? 99 : 59;
          buffer[idx + 1] = isDark ? 102 : 130;
          buffer[idx + 2] = 241;
          buffer[idx + 3] = clampByte(halo * 255);
          continue;
        }

        const x = nx / radius;
        const y = ny / radius;
        const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));

        // Spherical coordinates with axial tilt
        const tiltY = y * 0.94 - z * 0.34;
        const tiltZ = y * 0.34 + z * 0.94;
        const lon = Math.atan2(x, tiltZ) + spin;
        const lat = Math.asin(Math.max(-1, Math.min(1, tiltY)));

        // Procedural planetary / plasma bands
        const band1 = Math.sin(lat * 5.0 + Math.sin(lon * 2.0) * 0.7);
        const band2 = Math.cos(lon * 3.0 - lat * 3.0 + time * 0.4);
        const surface = 0.5 + 0.3 * band1 + 0.2 * band2;

        // Diffuse + rim Fresnel + specular
        const diffuse = Math.max(0.08, x * lx + y * ly + z * lz);
        const rim = Math.pow(1 - z, 2.2);
        const spec = Math.pow(Math.max(0, x * lx + y * ly + z * lz), 12) * 0.55;

        const density = Math.min(1, Math.max(0.12, diffuse * (0.45 + 0.55 * surface) + rim * 0.55 + spec));

        // Governor-bay indigo -> cyan/amber core palette
        let cr: number;
        let cg: number;
        let cb: number;
        if (isDark) {
          cr = 55 + surface * 85 + rim * 110 + spec * 120;
          cg = 95 + surface * 95 + rim * 80 + spec * 110;
          cb = 225 + rim * 30 + spec * 30;
        } else {
          cr = 30 + surface * 45 + rim * 65;
          cg = 64 + surface * 65 + rim * 70;
          cb = 195 + rim * 55;
        }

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
