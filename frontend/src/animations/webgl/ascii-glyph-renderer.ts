const RAMP = " .'`,:;-~+=!icvxzunoaeqpdbkhXZ0QOmwB8%&WM@#";
const ATLAS_SCALE = 2;
const MAX_DPR = 1.25;

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;
varying vec2 vUv;

uniform sampler2D uT;
uniform sampler2D uA;
uniform vec2 uRes;
uniform vec2 uCell;
uniform vec2 uGrid;
uniform float uRampLen;
uniform vec3 uBg;
uniform float uIsDark;
uniform vec2 uQuietCenter;
uniform vec2 uQuietRadius;

void main() {
  vec2 px = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);
  vec2 cell = floor(px / uCell);
  vec2 ic = px / uCell - cell;
  vec2 cellUv = (cell + 0.5) / uGrid;

  vec4 texel = texture2D(uT, cellUv);
  vec3 tint = texel.rgb;
  float density = texel.a;

  // Gentle quiet-zone only directly behind the central headline text
  vec2 qDelta = (cellUv - uQuietCenter) / max(uQuietRadius, vec2(0.04));
  float qDist = length(qDelta);
  float quietFactor = mix(0.38, 1.0, smoothstep(0.45, 1.15, qDist));

  float l = clamp(density * quietFactor, 0.0, 1.0);

  // Per-cell deterministic micro-dither (disabled on empty sky cells to prevent static)
  float n = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  float dither = l > 0.045 ? n * 0.08 : 0.0;
  float idx = floor(clamp(pow(l, 0.82) + dither, 0.0, 0.999) * uRampLen);

  float glyphAlpha = texture2D(
    uA,
    vec2((idx + 0.06 + ic.x * 0.88) / uRampLen, 0.04 + ic.y * 0.92)
  ).a;

  vec3 outColor;
  if (uIsDark > 0.5) {
    float boost = 0.48 + 1.12 * sqrt(l);
    vec3 lit = clamp(tint * boost, 0.0, 1.0);
    outColor = mix(uBg, lit, glyphAlpha * clamp(0.32 + 0.94 * l, 0.0, 1.0));
  } else {
    // Strategi 1: Clean paper sky + Tinted Cell Underwash + Deep Saturated Ink Glyphs
    if (l < 0.04) {
      outColor = uBg;
    } else {
      float washStrength = smoothstep(0.16, 0.85, l) * 0.30 * quietFactor;
      vec3 cellWash = mix(uBg, tint, washStrength);
      vec3 deepInk = tint * mix(0.86, 0.52, smoothstep(0.22, 0.92, l));
      float inkAlpha = glyphAlpha * clamp((0.62 + 0.38 * pow(l, 0.62)) * quietFactor, 0.0, 1.0);
      outColor = mix(cellWash, deepInk, inkAlpha);
    }
  }

  gl_FragColor = vec4(outColor, 1.0);
}
`;

export interface AsciiGlyphRenderer {
  readonly cols: number;
  readonly rows: number;
  readonly cellWidth: number;
  readonly cellHeight: number;
  readonly isSoftware: boolean;
  resize(
    widthCss: number,
    heightCss: number,
  ): { cols: number; rows: number; cellWidth: number; cellHeight: number };
  setQuietZone(cx: number, cy: number, rx: number, ry: number): void;
  render(
    pixels: Uint8ClampedArray,
    opts: {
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

function buildAtlasCanvas(glyphW: number, glyphH: number): HTMLCanvasElement {
  const atlas = document.createElement('canvas');
  atlas.width = glyphW * RAMP.length;
  atlas.height = glyphH;

  const ctx = atlas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, atlas.width, atlas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 ${Math.round(glyphH * 0.86)}px ui-monospace, "JetBrains Mono", Menlo, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < RAMP.length; i++) {
      const chStr = RAMP[i];
      if (chStr && chStr !== ' ') {
        ctx.fillText(chStr, i * glyphW + glyphW * 0.5, glyphH * 0.5 + glyphH * 0.03);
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

  const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
  const rawRenderer = String(
    (debugExt ? gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || '',
  ).toLowerCase();
  const isSoftware = /swiftshader|llvmpipe|software|basic render driver/.test(rawRenderer);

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

  const atlasTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const gridTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gridTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  const uT = gl.getUniformLocation(program, 'uT');
  const uA = gl.getUniformLocation(program, 'uA');
  const uRes = gl.getUniformLocation(program, 'uRes');
  const uCell = gl.getUniformLocation(program, 'uCell');
  const uGrid = gl.getUniformLocation(program, 'uGrid');
  const uRampLen = gl.getUniformLocation(program, 'uRampLen');
  const uBg = gl.getUniformLocation(program, 'uBg');
  const uIsDark = gl.getUniformLocation(program, 'uIsDark');
  const uQuietCenter = gl.getUniformLocation(program, 'uQuietCenter');
  const uQuietRadius = gl.getUniformLocation(program, 'uQuietRadius');

  gl.uniform1i(uT, 0);
  gl.uniform1i(uA, 1);
  gl.uniform1f(uRampLen, RAMP.length);
  gl.uniform2f(uQuietCenter, 0.5, 0.28);
  gl.uniform2f(uQuietRadius, 0.26, 0.13);

  let cols = 1;
  let rows = 1;
  let cellW = 5;
  let cellH = 8;
  let lastAtlasKey = '';

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    onContextLost?.();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost);

  const resize = (widthCss: number, heightCss: number) => {
    if (gl.isContextLost()) return { cols, rows, cellWidth: cellW, cellHeight: cellH };
    gl.useProgram(program);
    const safeW = Math.max(1, Math.round(widthCss));
    const safeH = Math.max(1, Math.round(heightCss));
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

    cellW = safeW < 768 ? 6 : 7;
    cellH = safeW < 768 ? 10 : 11;

    canvas.width = Math.round(safeW * dpr);
    canvas.height = Math.round(safeH * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);

    cols = Math.max(36, Math.ceil(safeW / cellW));
    rows = Math.max(20, Math.ceil(safeH / cellH));

    const atlasKey = `${dpr}:${cellW}x${cellH}`;
    if (atlasKey !== lastAtlasKey) {
      lastAtlasKey = atlasKey;
      const atlasCanvas = buildAtlasCanvas(
        Math.max(8, Math.round(cellW * dpr * ATLAS_SCALE)),
        Math.max(12, Math.round(cellH * dpr * ATLAS_SCALE)),
      );
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
    }

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform2f(uCell, canvas.width / cols, canvas.height / rows);
    gl.uniform2f(uGrid, cols, rows);
    return { cols, rows, cellWidth: cellW, cellHeight: cellH };
  };

  const setQuietZone = (cx: number, cy: number, rx: number, ry: number) => {
    gl.uniform2f(uQuietCenter, cx, cy);
    gl.uniform2f(uQuietRadius, rx, ry);
  };

  const render: AsciiGlyphRenderer['render'] = (pixels, opts) => {
    if (gl.isContextLost()) return;
    if (pixels.length !== cols * rows * 4) return;
    gl.useProgram(program);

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

    gl.uniform1f(uIsDark, opts.isDark ? 1.0 : 0.0);

    if (opts.isDark) {
      gl.uniform3f(uBg, 11 / 255, 17 / 255, 32 / 255); // #0b1120
    } else {
      gl.uniform3f(uBg, 252 / 255, 248 / 255, 248 / 255); // #fcf8f8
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
  };

  return {
    get cols() {
      return cols;
    },
    get rows() {
      return rows;
    },
    get cellWidth() {
      return cellW;
    },
    get cellHeight() {
      return cellH;
    },
    get isSoftware() {
      return isSoftware;
    },
    resize,
    setQuietZone,
    render,
    destroy,
  };
}
