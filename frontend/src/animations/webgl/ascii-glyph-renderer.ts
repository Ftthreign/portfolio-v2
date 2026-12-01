const RAMP = " .'`^,:;-~=+*oO0<>[]{}#%@";
const ATLAS_SCALE = 3;
const MAX_DPR = 2;

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
varying vec2 vUv;

uniform sampler2D uT;
uniform sampler2D uA;
uniform vec2 uGrid;
uniform float uRampLen;
uniform vec2 uMouse;
uniform float uTime;
uniform float uRipple;
uniform float uAspect;
uniform vec3 uBg;
uniform vec3 uAccent;
uniform float uIsDark;
uniform vec2 uQuietCenter;
uniform vec2 uQuietRadius;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 cell = floor(vUv * uGrid);
  vec2 cellUv = (cell + 0.5) / uGrid;
  vec2 localUv = fract(vUv * uGrid);

  vec4 texel = texture2D(uT, vec2(cellUv.x, 1.0 - cellUv.y));
  vec3 col = texel.rgb;
  float density = texel.a;

  // Quiet-zone feathering behind Hero headline & role block
  vec2 qDelta = (vec2(cellUv.x, 1.0 - cellUv.y) - uQuietCenter) / max(uQuietRadius, vec2(0.05));
  float qDist = length(qDelta);
  float quietFactor = mix(0.14, 1.0, smoothstep(0.35, 1.15, qDist));

  // GPU-accelerated cursor ripple
  vec2 dVec = vec2((cellUv.x - uMouse.x) * uAspect, cellUv.y - uMouse.y);
  float dist = length(dVec);
  float wave = sin(dist * 24.0 - uTime * 5.2) * exp(-dist * 4.2) * uRipple;
  float halo = exp(-dist * 7.5) * uRipple;

  float rippleBoost = (max(0.0, wave) * 0.48 + halo * 0.28) * mix(0.35, 1.0, quietFactor);
  float l = clamp(density * quietFactor + rippleBoost, 0.0, 1.0);

  vec3 tint = mix(col, uAccent, clamp(rippleBoost * 1.6, 0.0, 0.9));

  // Subtle per-cell dithering before ramp lookup
  float n = hash21(cell) - 0.5;
  float mapped = clamp(pow(l, 0.88) + n * 0.06, 0.0, 1.0);
  float idx = floor(mapped * (uRampLen - 1.0) + 0.5);

  float atlasU = (idx + localUv.x) / uRampLen;
  float glyphAlpha = texture2D(uA, vec2(atlasU, 1.0 - localUv.y)).a;

  float visibility = (uIsDark > 0.5 ? (0.35 + 0.65 * l) : (0.42 + 0.58 * l)) * quietFactor;
  vec3 glyphColor = mix(uBg, tint, glyphAlpha * visibility);
  gl_FragColor = vec4(glyphColor, 1.0);
}
`;

export interface AsciiGlyphRenderer {
  readonly cols: number;
  readonly rows: number;
  resize(widthCss: number, heightCss: number): { cols: number; rows: number };
  setQuietZone(cx: number, cy: number, rx: number, ry: number): void;
  render(
    pixels: Uint8ClampedArray,
    opts: {
      time: number;
      mouseX: number;
      mouseY: number;
      ripple: number;
      isDark: boolean;
    },
  ): void;
  destroy(): void;
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function buildAtlasCanvas(cellW: number, cellH: number, dpr: number): HTMLCanvasElement {
  const scale = ATLAS_SCALE * dpr;
  const cw = Math.max(8, Math.round(cellW * scale));
  const ch = Math.max(12, Math.round(cellH * scale));

  const atlas = document.createElement('canvas');
  atlas.width = cw * RAMP.length;
  atlas.height = ch;

  const ctx = atlas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, atlas.width, atlas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 ${Math.round(ch * 0.78)}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < RAMP.length; i++) {
      const chStr = RAMP[i];
      if (chStr !== ' ') {
        ctx.fillText(chStr, i * cw + cw * 0.5, ch * 0.52);
      }
    }
  }
  return atlas;
}

export function createAsciiGlyphRenderer(
  canvas: HTMLCanvasElement,
  onContextLost?: () => void,
): AsciiGlyphRenderer | null {
  const gl = canvas.getContext('webgl', {
    antialias: false,
    alpha: false,
    powerPreference: 'low-power',
    depth: false,
    stencil: false,
  });
  if (!gl) return null;

  const vert = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vert || !frag) return null;

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);

  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );

  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const cellW = 10;
  const cellH = 18;
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

  // Atlas texture (TEXTURE1)
  const atlasCanvas = buildAtlasCanvas(cellW, cellH, dpr);
  const atlasTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);

  // Pixel grid texture (TEXTURE0)
  const gridTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gridTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  const uT = gl.getUniformLocation(program, 'uT');
  const uA = gl.getUniformLocation(program, 'uA');
  const uGrid = gl.getUniformLocation(program, 'uGrid');
  const uRampLen = gl.getUniformLocation(program, 'uRampLen');
  const uMouse = gl.getUniformLocation(program, 'uMouse');
  const uTime = gl.getUniformLocation(program, 'uTime');
  const uRipple = gl.getUniformLocation(program, 'uRipple');
  const uAspect = gl.getUniformLocation(program, 'uAspect');
  const uBg = gl.getUniformLocation(program, 'uBg');
  const uAccent = gl.getUniformLocation(program, 'uAccent');
  const uIsDark = gl.getUniformLocation(program, 'uIsDark');
  const uQuietCenter = gl.getUniformLocation(program, 'uQuietCenter');
  const uQuietRadius = gl.getUniformLocation(program, 'uQuietRadius');

  gl.uniform1i(uT, 0);
  gl.uniform1i(uA, 1);
  gl.uniform1f(uRampLen, RAMP.length);
  gl.uniform2f(uQuietCenter, 0.5, 0.3);
  gl.uniform2f(uQuietRadius, 0.36, 0.16);

  let cols = 1;
  let rows = 1;
  let aspect = 1;

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    onContextLost?.();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost);

  const resize = (widthCss: number, heightCss: number) => {
    const safeW = Math.max(1, Math.round(widthCss));
    const safeH = Math.max(1, Math.round(heightCss));
    canvas.width = Math.round(safeW * dpr);
    canvas.height = Math.round(safeH * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);

    cols = Math.max(24, Math.floor(safeW / cellW));
    rows = Math.max(14, Math.floor(safeH / cellH));
    aspect = safeW / safeH;

    gl.uniform2f(uGrid, cols, rows);
    gl.uniform1f(uAspect, aspect);
    return { cols, rows };
  };

  const setQuietZone = (cx: number, cy: number, rx: number, ry: number) => {
    gl.uniform2f(uQuietCenter, cx, cy);
    gl.uniform2f(uQuietRadius, rx, ry);
  };

  const render: AsciiGlyphRenderer['render'] = (pixels, opts) => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gridTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      cols,
      rows,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      pixels,
    );

    gl.uniform2f(uMouse, opts.mouseX, 1.0 - opts.mouseY);
    gl.uniform1f(uTime, opts.time);
    gl.uniform1f(uRipple, opts.ripple);
    gl.uniform1f(uIsDark, opts.isDark ? 1.0 : 0.0);

    if (opts.isDark) {
      gl.uniform3f(uBg, 11 / 255, 17 / 255, 32 / 255); // #0b1120
      gl.uniform3f(uAccent, 96 / 255, 165 / 255, 250 / 255); // #60a5fa
    } else {
      gl.uniform3f(uBg, 252 / 255, 248 / 255, 248 / 255); // #fcf8f8
      gl.uniform3f(uAccent, 37 / 255, 99 / 255, 235 / 255); // #2563eb
    }

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const destroy = () => {
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    gl.deleteTexture(atlasTex);
    gl.deleteTexture(gridTex);
    gl.deleteBuffer(quadBuf);
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };

  return {
    get cols() {
      return cols;
    },
    get rows() {
      return rows;
    },
    resize,
    setQuietZone,
    render,
    destroy,
  };
}
