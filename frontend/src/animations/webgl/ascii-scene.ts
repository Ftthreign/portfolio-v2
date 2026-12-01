export interface TimePalette {
  hour: number;
  starIntensity: number;
  orbitIntensity: number;
  waveIntensity: number;
  warmTint: number; // 0..1 (higher at dawn/dusk)
}

interface Star {
  nx: number;
  ny: number;
  phase: number;
  speed: number;
  brightness: number;
}

export function getJakartaHour(): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Jakarta',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    }).formatToParts(new Date());

    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 12);
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    return (h % 24) + m / 60;
  } catch {
    return 12;
  }
}

export function getTimePalette(hour: number): TimePalette {
  // Night: 19..5 | Dawn: 5..8 | Day: 8..16 | Dusk: 16..19
  const isNight = hour >= 19 || hour < 5;
  const isDawn = hour >= 5 && hour < 8;
  const isDusk = hour >= 16 && hour < 19;

  if (isNight) {
    return { hour, starIntensity: 1.0, orbitIntensity: 0.95, waveIntensity: 0.75, warmTint: 0.08 };
  }
  if (isDawn || isDusk) {
    return { hour, starIntensity: 0.55, orbitIntensity: 0.85, waveIntensity: 0.85, warmTint: 0.45 };
  }
  return { hour, starIntensity: 0.25, orbitIntensity: 0.8, waveIntensity: 0.7, warmTint: 0.05 };
}

export function createOrbitalTelemetryScene(cols: number, rows: number) {
  let buf = new Uint8ClampedArray(cols * rows * 4);
  let curCols = cols;
  let curRows = rows;

  const stars: Star[] = [];
  const buildStars = (count: number) => {
    stars.length = 0;
    for (let i = 0; i < count; i++) {
      // Deterministic hash distribution
      const s1 = Math.sin(i * 127.1 + 31.7) * 43758.5453;
      const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
      const s3 = Math.sin(i * 419.2 + 71.9) * 43758.5453;
      stars.push({
        nx: s1 - Math.floor(s1),
        ny: (s2 - Math.floor(s2)) * 0.82,
        phase: (s3 - Math.floor(s3)) * Math.PI * 2,
        speed: 1.1 + (s1 - Math.floor(s1)) * 1.8,
        brightness: 0.45 + (s3 - Math.floor(s3)) * 0.55,
      });
    }
  };
  buildStars(64);

  const resize = (nextCols: number, nextRows: number) => {
    curCols = nextCols;
    curRows = nextRows;
    buf = new Uint8ClampedArray(curCols * curRows * 4);
  };

  const paint = (time: number, isDark: boolean, palette: TimePalette): Uint8ClampedArray => {
    const total = curCols * curRows;

    // 1. Subtle Atmospheric Field + Horizon Telemetry Waves
    // RGB = glyph tint color, A = glyph density (0 = space, 255 = '@/#')
    for (let y = 0; y < curRows; y++) {
      const ny = y / curRows;
      const horizonFactor = Math.max(0, (ny - 0.56) / 0.44);

      for (let x = 0; x < curCols; x++) {
        const nx = x / curCols;
        const idx = (y * curCols + x) * 4;

        // Multi-octave telemetry wave along bottom horizon
        const wave1 = Math.sin(nx * 7.5 + time * 0.65) * 0.055;
        const wave2 = Math.sin(nx * 14.0 - time * 0.45 + 1.4) * 0.03;
        const waveY = 0.78 + wave1 + wave2;
        const distWave = Math.abs(ny - waveY);
        const waveGlow = Math.exp(-distWave * 24.0) * palette.waveIntensity;

        const density = Math.min(0.82, 0.03 + horizonFactor * 0.16 + waveGlow * 0.72);

        if (isDark) {
          buf[idx] = Math.round(59 + waveGlow * 88);
          buf[idx + 1] = Math.round(130 + waveGlow * 75);
          buf[idx + 2] = 246;
        } else {
          // Crisp slate-blue telemetry over #fcf8f8
          buf[idx] = Math.round(100 - waveGlow * 63);
          buf[idx + 1] = Math.round(116 - waveGlow * 17);
          buf[idx + 2] = Math.round(180 + waveGlow * 55);
        }
        buf[idx + 3] = Math.round(density * 255);
      }
    }

    // 2. Twinkling Starfield
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const sx = Math.floor(s.nx * curCols);
      const sy = Math.floor(s.ny * curRows);
      if (sx < 0 || sx >= curCols || sy < 0 || sy >= curRows) continue;

      const twinkle = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
      const power = twinkle * s.brightness * palette.starIntensity;
      const idx = (sy * curCols + sx) * 4;

      if (isDark) {
        buf[idx] = Math.min(255, Math.round(147 + power * 108));
        buf[idx + 1] = Math.min(255, Math.round(197 + power * 58));
        buf[idx + 2] = 255;
      } else {
        buf[idx] = 37;
        buf[idx + 1] = 99;
        buf[idx + 2] = 235;
      }
      buf[idx + 3] = Math.min(255, Math.max(buf[idx + 3], Math.round(power * 235)));
    }

    // 3. Elliptical Orbital Telemetry Rings & Moving Satellites (framed around portrait/lower-mid)
    const cx = curCols * 0.5;
    const cy = curRows * 0.62;
    const orbits = [
      { rx: curCols * 0.35, ry: curRows * 0.27, tilt: -0.16, speed: 0.32, satCount: 2 },
      { rx: curCols * 0.45, ry: curRows * 0.34, tilt: 0.12, speed: -0.22, satCount: 3 },
    ];

    for (let o = 0; o < orbits.length; o++) {
      const orb = orbits[o];
      const cosT = Math.cos(orb.tilt);
      const sinT = Math.sin(orb.tilt);
      const steps = 110;

      for (let st = 0; st < steps; st++) {
        const theta = (st / steps) * Math.PI * 2;
        const ex = Math.cos(theta) * orb.rx;
        const ey = Math.sin(theta) * orb.ry;
        const px = Math.round(cx + ex * cosT - ey * sinT);
        const py = Math.round(cy + ex * sinT + ey * cosT);

        if (px < 0 || px >= curCols || py < 0 || py >= curRows) continue;
        const idx = (py * curCols + px) * 4;
        const ringPulse = (0.45 + 0.3 * Math.sin(theta * 3.0 - time * 1.4)) * palette.orbitIntensity;

        if (isDark) {
          buf[idx] = 96;
          buf[idx + 1] = 165;
          buf[idx + 2] = 250;
        } else {
          buf[idx] = 29;
          buf[idx + 1] = 78;
          buf[idx + 2] = 216;
        }
        buf[idx + 3] = Math.min(255, Math.max(buf[idx + 3], Math.round(ringPulse * 195)));
      }

      // Orbiting Telemetry Nodes
      for (let n = 0; n < orb.satCount; n++) {
        const theta = time * orb.speed + (n * Math.PI * 2) / orb.satCount;
        const ex = Math.cos(theta) * orb.rx;
        const ey = Math.sin(theta) * orb.ry;
        const px = Math.round(cx + ex * cosT - ey * sinT);
        const py = Math.round(cy + ex * sinT + ey * cosT);

        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = px + dx;
            const ny = py + dy;
            if (nx < 0 || nx >= curCols || ny < 0 || ny >= curRows) continue;
            const weight = dx === 0 && dy === 0 ? 1.0 : 0.55;
            const idx = (ny * curCols + nx) * 4;
            if (isDark) {
              buf[idx] = 251;
              buf[idx + 1] = 191;
              buf[idx + 2] = 36;
            } else {
              buf[idx] = 217;
              buf[idx + 1] = 119;
              buf[idx + 2] = 6;
            }
            buf[idx + 3] = Math.min(255, Math.max(buf[idx + 3], Math.round(weight * 255)));
          }
        }
      }
    }

    if (total === 0) return buf;
    return buf;
  };

  return { resize, paint };
}
