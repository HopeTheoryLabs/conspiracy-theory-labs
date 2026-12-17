import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  DataTexture,
  Clock,
  Color,
  DoubleSide,
  Group,
  HalfFloatType,
  Line,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  NoColorSpace,
  NoToneMapping,
  Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene as ThreeScene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';

import type { LayerSpec, Mood, Scene } from './types';

type Built = {
  obj: Object3D;
  update: (t: number, u: number) => void;
  dispose: () => void;
};

type Palette = {
  void: Color;
  blue: Color;
  gold: Color;
  pale: Color;
  fog: Color;
  bloom: number;
  exposure: number;
  grain: number;
  vignette: number;
  smoke: Color;
  mote: Color;
};

const PALETTES: Record<Mood, Palette> = {
  ominous: {
    void: new Color('#05070c'),
    blue: new Color('#0b1a2b'),
    gold: new Color('#d4af37'),
    pale: new Color('#f5e6b8'),
    fog: new Color('#05070c'),
    bloom: 0.55,
    exposure: 0.84,
    grain: 0.011,
    vignette: 0.98,
    smoke: new Color('#1a2028'),
    mote: new Color('#8f7a4a'),
  },
  divine: {
    void: new Color('#05070c'),
    blue: new Color('#0b1a2b'),
    gold: new Color('#d4af37'),
    pale: new Color('#f5e6b8'),
    fog: new Color('#070b12'),
    bloom: 0.8,
    exposure: 0.95,
    grain: 0.01,
    vignette: 0.85,
    smoke: new Color('#232a33'),
    mote: new Color('#d9c184'),
  },
  peaceful: {
    void: new Color('#05070c'),
    blue: new Color('#0b1a2b'),
    gold: new Color('#d4af37'),
    pale: new Color('#f5e6b8'),
    fog: new Color('#060910'),
    bloom: 0.65,
    exposure: 0.9,
    grain: 0.011,
    vignette: 0.8,
    smoke: new Color('#1b232e'),
    mote: new Color('#b8a878'),
  },
};

/* ------------------------------------------------------------------ textures */

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

function glowTexture(size = 128): Texture {
  const [c, g] = makeCanvas(size);
  const r = size / 2;
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.22, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.52, 'rgba(255,255,255,0.14)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const t = new CanvasTexture(c);
  t.colorSpace = NoColorSpace;
  return t;
}

/** Value noise, 4 octaves, masked to a soft round puff. No external asset. */
function smokeTexture(size = 128): Texture {
  const [c, g] = makeCanvas(size);
  const img = g.createImageData(size, size);
  let seed = 1337;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const grid: number[] = [];
  const N = 16;
  for (let i = 0; i < (N + 1) * (N + 1); i++) grid.push(rand());
  const at = (x: number, y: number) => grid[((y % (N + 1)) * (N + 1) + (x % (N + 1)))] ?? 0;
  const smooth = (a: number, b: number, k: number) => a + (b - a) * (k * k * (3 - 2 * k));
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    return smooth(
      smooth(at(xi, yi), at(xi + 1, yi), xf),
      smooth(at(xi, yi + 1), at(xi + 1, yi + 1), xf),
      yf,
    );
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      let n = 0;
      let amp = 0.5;
      let freq = 4;
      for (let o = 0; o < 4; o++) {
        n += noise(u * freq + o * 3.1, v * freq + o * 7.7) * amp;
        amp *= 0.5;
        freq *= 2;
      }
      const d = Math.hypot(u - 0.5, v - 0.5) * 2;
      const mask = Math.max(0, 1 - d * d);
      const a = Math.max(0, Math.min(1, (n - 0.28) * 1.9)) * mask;
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = NoColorSpace;
  t.minFilter = LinearFilter;
  t.magFilter = LinearFilter;
  return t;
}

/** A soft column of light: falls off on both axes, so no plane edge is ever seen. */
function shaftTexture(size = 128): Texture {
  const [c, g] = makeCanvas(size);
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      const v = y / (size - 1);
      const across = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.5) * 2, 1.6)), 2.1);
      const down = Math.pow(Math.max(0, 1 - v), 2.4);
      const top = Math.min(1, (1 - v) * 5);
      const a = across * down * top;
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(Math.min(1, a) * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = NoColorSpace;
  return t;
}

/* ------------------------------------------------------------------- shaders */

const ADDITIVE_VERT = /* glsl */ `
  attribute float aSeed;
  attribute float aSize;
  uniform float uTime;
  uniform float uPixel;
  uniform float uScale;
  uniform float uSpread;
  uniform float uRise;
  uniform float uDrift;
  uniform float uMaxSize;
  varying float vSeed;
  varying float vFade;
  void main() {
    vec3 p = position;
    float s = aSeed * 43.0;
    p.x += sin(uTime * 0.09 + s) * uDrift;
    p.z += cos(uTime * 0.07 + s * 1.7) * uDrift;
    float half_ = uSpread * 0.5;
    p.y = mod(p.y + uTime * uRise + half_, uSpread) - half_;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uScale * uPixel * (300.0 / max(-mv.z, 0.4));
    gl_PointSize = clamp(gl_PointSize, 1.0, uMaxSize);
    vSeed = aSeed;
    vFade = smoothstep(0.0, 0.28, 1.0 - abs(p.y) / (half_ + 0.001));
    // no puff on the lens: ease out anything too close
    vFade *= smoothstep(1.5, 6.0, -mv.z);
  }
`;

const ADDITIVE_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  varying float vSeed;
  varying float vFade;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float a = uTime * 0.035 + vSeed * 6.28318;
    uv = mat2(cos(a), -sin(a), sin(a), cos(a)) * uv + 0.5;
    float m = texture2D(uMap, uv).a;
    m *= m;
    gl_FragColor = vec4(uColor * m * uOpacity * vFade, 1.0);
  }
`;

const WATER_VERT = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const WATER_FRAG = /* glsl */ `
  varying vec3 vW;
  uniform float uTime;
  uniform float uCalm;
  uniform vec3 uDeep;
  uniform vec3 uBlue;
  uniform vec3 uGold;
  uniform vec3 uFog;
  uniform vec3 uLight;
  float wave(vec2 p, float t) {
    return sin(p.x * 0.09 + t * 0.21) * 0.55
         + sin(p.y * 0.13 - t * 0.16) * 0.42
         + sin((p.x + p.y) * 0.21 + t * 0.13) * 0.26
         + sin((p.x - p.y) * 0.33 - t * 0.09) * 0.15;
  }
  void main() {
    vec2 p = vW.xz * uCalm;
    float e = 0.7;
    float h = wave(p, uTime);
    float hx = wave(p + vec2(e, 0.0), uTime);
    float hz = wave(p + vec2(0.0, e), uTime);
    vec3 n = normalize(vec3((h - hx) * 1.6, 1.0, (h - hz) * 1.6));
    vec3 v = normalize(cameraPosition - vW);
    vec3 ld = normalize(uLight - vW);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 col = mix(uDeep, uBlue, fres * 0.9);
    float spec = pow(max(dot(reflect(-ld, n), v), 0.0), 64.0);
    float lane = exp(-abs(vW.x - uLight.x) * 0.05);
    float sheen = exp(-abs(vW.x - uLight.x) * 0.012) * (0.5 + 0.5 * sin(vW.z * 0.05 - uTime * 0.18));
    col += uGold * (spec * 0.85 + lane * 0.035 * (0.6 + 0.4 * sin(vW.z * 0.08 + uTime * 0.25)) + sheen * 0.014);
    float d = length(vW.xz - cameraPosition.xz);
    col = mix(col, uFog, smoothstep(30.0, 230.0, d));
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** First frame only: the water colour, gold lane and fog without the wave work. */
const WATER_WARM_FRAG = /* glsl */ `
  varying vec3 vW;
  uniform vec3 uDeep;
  uniform vec3 uBlue;
  uniform vec3 uGold;
  uniform vec3 uFog;
  uniform vec3 uLight;
  void main() {
    float x = abs(vW.x - uLight.x);
    vec3 col = mix(uDeep, uBlue, 0.34);
    col += uGold * (exp(-x * 0.05) * 0.035 + exp(-x * 0.012) * 0.011);
    float d = length(vW.xz - cameraPosition.xz);
    col = mix(col, uFog, smoothstep(30.0, 230.0, d));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const RIDGE_VERT = /* glsl */ `
  varying float vH;
  uniform float uSeed;
  uniform float uHeight;
  float prof(float x) {
    return abs(sin(x * 9.0 + uSeed)) * 0.52
         + abs(sin(x * 23.0 - uSeed * 2.0)) * 0.27
         + abs(sin(x * 51.0 + uSeed * 3.3)) * 0.12;
  }
  void main() {
    vec3 p = position;
    float k = prof(uv.x);
    p.y += k * uHeight * 30.0;
    vH = uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const RIDGE_FRAG = /* glsl */ `
  varying float vH;
  uniform vec3 uDeep;
  uniform vec3 uHigh;
  uniform vec3 uFog;
  uniform float uTone;
  void main() {
    vec3 col = mix(uDeep, uHigh, smoothstep(0.45, 1.0, vH));
    float haze = smoothstep(0.55, 1.0, vH);
    col = mix(col, uFog, haze * 0.62 * uTone);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const SPRITE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SPRITE_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uTime;
  uniform float uPulse;
  varying vec2 vUv;
  void main() {
    float a = texture2D(uMap, vUv).a;
    float breathe = 0.86 + 0.14 * sin(uTime * uPulse);
    gl_FragColor = vec4(uColor * a * uIntensity * breathe, 1.0);
  }
`;

const STROKE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const STROKE_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uGold;
  uniform vec3 uPale;
  uniform float uHead;
  uniform float uTime;
  uniform float uFade;
  void main() {
    if (vUv.x > uHead) discard;
    float tail = smoothstep(0.0, 0.35, uHead - vUv.x);
    float head = pow(smoothstep(0.0, 0.06, uHead - vUv.x), 2.0);
    float edge = 1.0 - abs(vUv.y - 0.5) * 2.0;
    float core = pow(max(edge, 0.0), 1.4);
    vec3 col = mix(uGold, uPale, head * 0.55);
    float wob = 0.92 + 0.08 * sin(vUv.x * 90.0 - uTime * 1.2);
    gl_FragColor = vec4(col * core * (0.4 + head * 0.5) * wob * (0.6 + tail * 0.4) * uFade, 1.0);
  }
`;

/* -------------------------------------------------------------- postprocess */

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BRIGHT_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  uniform vec2 uTexel;
  uniform float uThreshold;
  void main() {
    vec3 c = vec3(0.0);
    c += texture2D(tDiffuse, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
    c += texture2D(tDiffuse, vUv + uTexel * vec2(1.0, -1.0)).rgb;
    c += texture2D(tDiffuse, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
    c += texture2D(tDiffuse, vUv + uTexel * vec2(1.0, 1.0)).rgb;
    c *= 0.25;
    float l = max(max(c.r, c.g), c.b);
    float k = smoothstep(uThreshold, uThreshold + 0.55, l);
    gl_FragColor = vec4(c * k, 1.0);
  }
`;

const BLUR_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  uniform vec2 uDir;
  void main() {
    vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227027;
    c += texture2D(tDiffuse, vUv + uDir * 1.3846153846).rgb * 0.3162162162;
    c += texture2D(tDiffuse, vUv - uDir * 1.3846153846).rgb * 0.3162162162;
    c += texture2D(tDiffuse, vUv + uDir * 3.2307692308).rgb * 0.0702702703;
    c += texture2D(tDiffuse, vUv - uDir * 3.2307692308).rgb * 0.0702702703;
    gl_FragColor = vec4(c, 1.0);
  }
`;

const FINAL_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uBloom;
  uniform float uGrain;
  uniform float uVignette;
  uniform float uExposure;
  uniform vec3 uTint;

  vec3 aces(vec3 x) {
    const float a = 2.51; const float b = 0.03; const float c = 2.43;
    const float d = 0.59; const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  void main() {
    vec2 uv = vUv;
    vec2 d = uv - 0.5;
    float r2 = dot(d, d);
    vec2 ca = d * r2 * 0.0016;
    vec3 col;
    col.r = texture2D(tScene, uv + ca).r;
    col.g = texture2D(tScene, uv).g;
    col.b = texture2D(tScene, uv - ca).b;
    vec3 bloom = texture2D(tBloom, uv).rgb;
    col += bloom * uBloom;
    col *= uExposure;
    col = aces(col);
    col *= uTint;
    float vig = smoothstep(0.98, 0.22, length(d) * 1.42);
    col *= mix(1.0, vig, uVignette);
    float n = hash(uv * uRes + fract(uTime) * 91.7);
    float n2 = hash(uv * uRes * 0.41 + fract(uTime * 0.7) * 23.3 + 11.0);
    col += ((n - 0.5) + (n2 - 0.5) * 0.7) * uGrain;
    col = pow(max(col, 0.0), vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
  }
`;

/* --------------------------------------------------------------------- stage */

export class Stage {
  private renderer: WebGLRenderer;
  private scene = new ThreeScene();
  private camera = new PerspectiveCamera(46, 1, 0.1, 900);
  private clock = new Clock();
  private root = new Group();
  private built: Built[] = [];
  private deferred: Built[] = [];
  /** Water material upgrades: the warm frame uses a light shader, then the full one. */
  private swaps: (() => void)[] = [];
  /** True once compileAsync has finished; before that a warm material must stay alive. */
  private compiled = false;
  private retired: ShaderMaterial[] = [];
  private pal: Palette = PALETTES.ominous;
  private data: Scene | null = null;

  private rt!: WebGLRenderTarget;
  private bloomA!: WebGLRenderTarget;
  private bloomB!: WebGLRenderTarget;
  private quadScene = new ThreeScene();
  private quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private brightMat!: ShaderMaterial;
  private blurMat!: ShaderMaterial;
  private finalMat!: ShaderMaterial;

  private tex: { glow: Texture; smoke: Texture; shaft: Texture };
  private blackTex = new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  private pixel = Math.min(window.devicePixelRatio || 1, 1.6);
  private motion = true;
  private raf = 0;
  private t = 0;
  private width = 1;
  private height = 1;
  private warming = true;

  onFirstFrame: (() => void) | null = null;
  private firstFrame = false;
  /** Wall-clock marks, in ms, for the first frame. Read by the perf harness. */
  readonly marks: Record<string, number> = {};

  constructor(canvas: HTMLCanvasElement, context?: WebGL2RenderingContext | WebGLRenderingContext) {
    this.renderer = new WebGLRenderer({
      canvas,
      context,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    });
    this.renderer.setClearColor(0x05070c, 1);
    this.renderer.toneMapping = NoToneMapping; // tone mapping happens in the final pass
    this.scene.add(this.root);

    this.tex = { glow: glowTexture(), smoke: smokeTexture(), shaft: shaftTexture() };
    this.blackTex.needsUpdate = true;

    // fullscreen quad
    const quad = new Mesh(new PlaneGeometry(2, 2), new MeshBasicMaterial());
    quad.frustumCulled = false;
    this.quadScene.add(quad);
    this.quadMesh = quad;

    this.resize();

    this.brightMat = new ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: BRIGHT_FRAG,
      uniforms: {
        tDiffuse: { value: this.rt.texture },
        uTexel: { value: new Vector2(1 / 4, 1 / 4) },
        uThreshold: { value: 1.05 },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.blurMat = new ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: BLUR_FRAG,
      uniforms: {
        tDiffuse: { value: this.bloomA.texture },
        uDir: { value: new Vector2(1 / 4, 0) },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.finalMat = new ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: FINAL_FRAG,
      uniforms: {
        tScene: { value: this.rt.texture },
        tBloom: { value: this.bloomA.texture },
        uRes: { value: new Vector2(1, 1) },
        uTime: { value: 0 },
        uBloom: { value: 1 },
        uGrain: { value: 0.05 },
        uVignette: { value: 0.8 },
        uExposure: { value: 1 },
        uTint: { value: new Color('#eef2f8') },
      },
      depthTest: false,
      depthWrite: false,
    });

    window.addEventListener('resize', this.resize);
  }

  private quadMesh!: Mesh;

  private buildTargets(): void {
    const q = this.warming ? 0.4 : 1;
    const w = Math.max(2, Math.floor(this.width * this.pixel * q));
    const h = Math.max(2, Math.floor(this.height * this.pixel * q));
    const bw = Math.max(2, Math.floor(w / 4));
    const bh = Math.max(2, Math.floor(h / 4));

    this.rt?.dispose();
    this.bloomA?.dispose();
    this.bloomB?.dispose();

    if (this.warming) {
      /* First frame: a light 8-bit target, no multisample. Full targets on the next frame. */
      this.rt = new WebGLRenderTarget(w, h, { depthBuffer: true, stencilBuffer: false });
      this.bloomA = new WebGLRenderTarget(2, 2, { depthBuffer: false, stencilBuffer: false });
      this.bloomB = new WebGLRenderTarget(2, 2, { depthBuffer: false, stencilBuffer: false });
      return;
    }
    this.rt = new WebGLRenderTarget(w, h, {
      type: HalfFloatType,
      depthBuffer: true,
      stencilBuffer: false,
      samples: this.width < 720 ? 2 : 4,
    });
    const opts = { type: HalfFloatType, depthBuffer: false, stencilBuffer: false };
    this.bloomA = new WebGLRenderTarget(bw, bh, opts);
    this.bloomB = new WebGLRenderTarget(bw, bh, opts);
  }

  resize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    // keep the fill rate sane on tall phones
    const cap = Math.min(1.6, Math.max(0.85, Math.sqrt(2_100_000 / (w * h))));
    this.pixel = Math.min(window.devicePixelRatio || 1, cap);
    this.renderer.setPixelRatio(this.pixel);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.buildTargets();
    this.bindTargets();
  };

  /** Render-target textures are recreated on resize; point the passes at the new ones. */
  private bindTargets(): void {
    if (!this.brightMat) return;
    this.brightMat.uniforms.tDiffuse.value = this.rt.texture;
    this.brightMat.uniforms.uTexel.value.set(1 / this.rt.width, 1 / this.rt.height);
    this.finalMat.uniforms.tScene.value = this.rt.texture;
    this.finalMat.uniforms.tBloom.value = this.bloomA.texture;
    this.finalMat.uniforms.uRes.value.set(this.rt.width, this.rt.height);
  }

  setMotion(on: boolean): void {
    this.motion = on;
  }

  setScene(data: Scene): void {
    const t0 = performance.now();
    this.clearScene();
    this.data = data;
    this.pal = PALETTES[data.mood];
    this.camera.fov = data.mood === 'divine' ? 44 : 48;
    this.camera.updateProjectionMatrix();
    this.t = 0;
    for (const spec of data.layers) {
      const built = this.buildLayer(spec);
      if (!built) continue;
      this.built.push(built);
      if (this.warming && (spec.kind === 'motes' || spec.kind === 'smoke')) {
        this.deferred.push(built);
      } else {
        this.root.add(built.obj);
      }
    }
    this.applyMood(data.mood);
    this.applyCamera(0);
    this.marks.build = performance.now() - t0;
  }

  /** The light of the frame can change with the ayah. Layers keep their build colours. */
  setMood(mood: Mood): void {
    this.pal = PALETTES[mood];
    this.applyMood(mood);
  }

  private applyMood(mood: Mood): void {
    const f = this.finalMat.uniforms;
    (f.uBloom.value as number) = this.pal.bloom;
    (f.uGrain.value as number) = this.pal.grain;
    (f.uVignette.value as number) = this.pal.vignette;
    (f.uExposure.value as number) = this.pal.exposure;
    (f.uTint.value as Color).set(mood === 'ominous' ? '#e8eef7' : '#f2eee4');
  }

  private applyCamera(u: number): void {
    const cam = this.data?.cam;
    if (!cam || cam.length === 0) return;
    const span = 1 / (cam.length - 1);
    const i = Math.min(cam.length - 2, Math.floor(u / span));
    const local = Math.min(1, (u - i * span) / span);
    const e = local * local * (3 - 2 * local);
    const a = cam[i];
    const b = cam[i + 1];
    const p = new Vector3().fromArray(a.p).lerp(new Vector3().fromArray(b.p), e);
    const t = new Vector3().fromArray(a.t).lerp(new Vector3().fromArray(b.t), e);
    // a wide frame looks a little further down, so the film fills the taller crop
    if (this.camera.aspect > 1.25) t.y -= 1.9;
    this.camera.position.copy(p);
    this.camera.lookAt(t);
  }

  /**
   * Build the shader programs before the first frame, while the still frame is
   * on screen. The scene and the post passes are both warmed.
   */
  precompile(): Promise<void> {
    const t0 = performance.now();
    return this.renderer
      .compileAsync(this.scene, this.camera)
      .then(() => this.renderer.compileAsync(this.quadScene, this.quadCam))
      .then(() => {
        this.marks.compile = performance.now() - t0;
        this.compiled = true;
        for (const m of this.retired) m.dispose();
        this.retired = [];
      });
  }

  start(): void {
    if (this.raf) return;
    this.marks.start = performance.now();
    this.clock.start();
    const loop = (): void => {
      this.raf = requestAnimationFrame(loop);
      this.update();
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private update(): void {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.t += dt;
    const time = this.motion ? this.t : 0;
    const period = this.data?.period ?? 60;
    const raw = period <= 0 ? 0.5 : (time % period) / period;
    const u = period <= 0 ? 0.5 : raw < 0.5 ? raw * 2 : (1 - raw) * 2;

    this.applyCamera(u);
    for (const b of this.built) b.update(time, u);

    const f = this.finalMat.uniforms;
    (f.uTime.value as number) = time;

    const r = this.renderer;
    const warmFrame = !this.firstFrame;
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(this.scene, this.camera);

    const q = this.quadMesh;
    if (warmFrame) {
      // First frame: the scene and its grading only. Bloom, the motes and the
      // full-size targets join on the next frame.
      this.finalMat.uniforms.tBloom.value = this.blackTex;
      q.material = this.finalMat;
      r.setRenderTarget(null);
      r.render(this.quadScene, this.quadCam);
    } else {
      // bloom: bright pass, blur, blur
      q.material = this.brightMat;
      r.setRenderTarget(this.bloomA);
      r.render(this.quadScene, this.quadCam);

      q.material = this.blurMat;
      this.blurMat.uniforms.tDiffuse.value = this.bloomA.texture;
      this.blurMat.uniforms.uDir.value.set(1 / this.bloomA.width, 0);
      r.setRenderTarget(this.bloomB);
      r.render(this.quadScene, this.quadCam);

      this.blurMat.uniforms.tDiffuse.value = this.bloomB.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1 / this.bloomA.height);
      r.setRenderTarget(this.bloomA);
      r.render(this.quadScene, this.quadCam);

      q.material = this.finalMat;
      r.setRenderTarget(null);
      r.render(this.quadScene, this.quadCam);
    }

    if (!this.firstFrame) {
      this.firstFrame = true;
      this.marks.first = performance.now() - (this.marks.start ?? performance.now());
      this.onFirstFrame?.();
      if (this.warming) {
        this.warming = false;
        for (const b of this.deferred) this.root.add(b.obj);
        this.deferred = [];
        for (const swap of this.swaps) swap();
        this.swaps = [];
        this.buildTargets();
        this.bindTargets();
      }
    }
  }

  private clearScene(): void {
    for (const b of this.built) {
      this.root.remove(b.obj);
      b.dispose();
    }
    this.built = [];
    this.deferred = [];
    this.swaps = [];
  }

  dispose(): void {
    this.stop();
    this.clearScene();
    window.removeEventListener('resize', this.resize);
    for (const m of this.retired) m.dispose();
    this.retired = [];
    this.renderer.dispose();
  }

  /* ---------------------------------------------------------------- layers */

  private buildLayer(spec: LayerSpec): Built | null {
    switch (spec.kind) {
      case 'water':
        return this.water(spec);
      case 'smoke':
        return this.particles(spec, 'smoke');
      case 'motes':
        return this.particles(spec, 'mote');
      case 'stars':
        return this.stars(spec);
      case 'glow':
        return this.glow(spec);
      case 'shafts':
        return this.shafts(spec);
      case 'rings':
        return this.rings(spec);
      case 'shells':
        return this.shells(spec);
      case 'ridge':
        return this.ridge(spec);
      case 'stroke':
        return this.stroke(spec);
      case 'wings':
        return this.wings(spec);
      case 'constellation':
        return this.constellation(spec);
      default:
        return null;
    }
  }

  private water(spec: LayerSpec): Built {
    const geo = new PlaneGeometry(700, 700, 1, 1);
    const u = {
      uTime: { value: 0 },
      uCalm: { value: spec.calm ?? 1 },
      uDeep: { value: this.pal.void.clone().multiplyScalar(1.3) },
      uBlue: { value: this.pal.blue.clone().multiplyScalar(1.15) },
      uGold: { value: this.pal.gold.clone() },
      uFog: { value: this.pal.fog.clone() },
      uLight: { value: new Vector3(0, 9.5, -58) },
    };
    const mat = new ShaderMaterial({
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      uniforms: u,
    });
    /* Heavier shader: compiles after the first frame, on the fade. */
    const warm = this.warming
      ? new ShaderMaterial({ vertexShader: WATER_VERT, fragmentShader: WATER_WARM_FRAG, uniforms: u })
      : null;
    const mesh = new Mesh(geo, warm ?? mat);
    if (warm) {
      this.swaps.push(() => {
        mesh.material = mat;
        /* compileAsync may still be watching this material's program: keep it until then. */
        if (this.compiled) warm.dispose();
        else this.retired.push(warm);
      });
    }
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0;
    return {
      obj: mesh,
      update: (t) => {
        mat.uniforms.uTime.value = t;
      },
      dispose: () => {
        geo.dispose();
        mat.dispose();
        warm?.dispose();
      },
    };
  }

  private particles(spec: LayerSpec, kind: 'smoke' | 'mote'): Built {
    const count = Math.round((spec.count ?? 500) * (this.width < 720 ? 0.62 : 1));
    const spread = spec.spread ?? 40;
    const geo = new BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spread - spread * 0.25;
      seed[i] = Math.random();
      size[i] = 0.6 + Math.random() * 0.8;
    }
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new BufferAttribute(seed, 1));
    geo.setAttribute('aSize', new BufferAttribute(size, 1));

    const mat = new ShaderMaterial({
      vertexShader: ADDITIVE_VERT,
      fragmentShader: ADDITIVE_FRAG,
      uniforms: {
        uMap: { value: kind === 'smoke' ? this.tex.smoke : this.tex.glow },
        uTime: { value: 0 },
        uPixel: { value: this.pixel },
        uScale: { value: spec.size ?? 1 },
        uSpread: { value: spread },
        uRise: { value: spec.lift ?? spec.rise ?? 0.3 },
        uDrift: { value: kind === 'smoke' ? 2.2 : 1.3 },
        uMaxSize: { value: kind === 'smoke' ? 120 : 26 },
        uColor: {
          value: (kind === 'smoke' ? this.pal.smoke : this.pal.mote)
            .clone()
            .multiplyScalar(kind === 'smoke' ? (spec.dim ?? 1) * 0.85 : 1),
        },
        uOpacity: { value: kind === 'smoke' ? 0.3 : 0.34 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const pts = new Points(geo, mat);
    pts.frustumCulled = false;
    return {
      obj: pts,
      update: (t) => {
        mat.uniforms.uTime.value = t;
      },
      dispose: () => {
        geo.dispose();
        mat.dispose();
      },
    };
  }

  private stars(spec: LayerSpec): Built {
    const count = Math.round((spec.count ?? 900) * (this.width < 720 ? 0.7 : 1));
    const depth = spec.depth ?? 200;
    const geo = new BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      // a dome ahead of the camera: wide, high, never behind the reader
      const r = 50 + Math.random() * depth;
      const spread = 0.15 + Math.random() * 0.85;
      pos[i * 3] = (Math.random() - 0.5) * 2 * r * spread;
      pos[i * 3 + 1] = 6 + Math.random() * r * 0.62;
      pos[i * 3 + 2] = -30 - Math.random() * depth;
      seed[i] = Math.random();
      const s = Math.random();
      size[i] = s > 0.96 ? 3.2 : s > 0.8 ? 1.5 : 0.7 + s * 0.5;
    }
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new BufferAttribute(seed, 1));
    geo.setAttribute('aSize', new BufferAttribute(size, 1));
    const mat = new ShaderMaterial({
      vertexShader: ADDITIVE_VERT,
      fragmentShader: ADDITIVE_FRAG,
      uniforms: {
        uMap: { value: this.tex.glow },
        uTime: { value: 0 },
        uPixel: { value: this.pixel },
        uScale: { value: spec.size ?? 1 },
        uSpread: { value: 400 },
        uRise: { value: 0 },
        uDrift: { value: 0 },
        uMaxSize: { value: 22 },
        uColor: { value: this.pal.pale.clone() },
        uOpacity: { value: 0.95 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const pts = new Points(geo, mat);
    pts.frustumCulled = false;
    return {
      obj: pts,
      update: (t) => {
        mat.uniforms.uTime.value = t;
        pts.rotation.y = t * 0.004;
      },
      dispose: () => {
        geo.dispose();
        mat.dispose();
      },
    };
  }

  private glow(spec: LayerSpec): Built {
    const size = spec.size ?? 20;
    const geo = new PlaneGeometry(size, size, 1, 1);
    const mat = new ShaderMaterial({
      vertexShader: SPRITE_VERT,
      fragmentShader: SPRITE_FRAG,
      uniforms: {
        uMap: { value: this.tex.glow },
        uColor: { value: this.pal.pale.clone().lerp(this.pal.gold, 0.55) },
        uIntensity: { value: (spec.intensity ?? 0.7) * 0.55 },
        uTime: { value: 0 },
        uPulse: { value: 0.22 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const m = new Mesh(geo, mat);
    m.position.set(spec.x ?? 0, spec.y ?? 4, spec.z ?? -30);
    m.renderOrder = 2;
    return {
      obj: m,
      update: (t) => {
        mat.uniforms.uTime.value = t;
      },
      dispose: () => {
        geo.dispose();
        mat.dispose();
      },
    };
  }

  private shafts(spec: LayerSpec): Built {
    const group = new Group();
    const count = Math.round(spec.count ?? 5);
    const geo = new PlaneGeometry(1, 1, 1, 1);
    const mats: ShaderMaterial[] = [];
    const base = new Vector3(spec.x ?? 0, spec.y ?? 6, spec.z ?? -34);
    for (let i = 0; i < count; i++) {
      const mat = new ShaderMaterial({
        vertexShader: SPRITE_VERT,
        fragmentShader: SPRITE_FRAG,
        uniforms: {
          uMap: { value: this.tex.shaft },
          uColor: { value: this.pal.pale.clone().lerp(this.pal.gold, 0.25) },
          uIntensity: { value: (0.009 + Math.random() * 0.007) * (spec.strength ?? 1) },
          uTime: { value: Math.random() * 30 },
          uPulse: { value: 0.12 + Math.random() * 0.1 },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      });
      const w = 4 + Math.random() * 7;
      const h = 30 + Math.random() * 24;
      const m = new Mesh(geo, mat);
      m.scale.set(w, h, 1);
      m.position.copy(base).add(
        new Vector3((Math.random() - 0.5) * 26, h * 0.3 - Math.random() * 6, (Math.random() - 0.5) * 8),
      );
      m.rotation.z = (Math.random() - 0.5) * 0.22;
      group.add(m);
      mats.push(mat);
    }
    group.renderOrder = 1;
    return {
      obj: group,
      update: (t) => {
        for (const mat of mats) mat.uniforms.uTime.value = t + (mat.uniforms.uPulse.value as number) * 40;
      },
      dispose: () => {
        geo.dispose();
        for (const m of mats) m.dispose();
      },
    };
  }

  private rings(spec: LayerSpec): Built {
    const group = new Group();
    const count = Math.round(spec.count ?? 6);
    const geos: BufferGeometry[] = [];
    const mats: LineBasicMaterial[] = [];
    for (let i = 0; i < count; i++) {
      const seg = 220;
      const pts: Vector3[] = [];
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * Math.PI * 2;
        pts.push(new Vector3(Math.cos(a), 0, Math.sin(a)));
      }
      const geo = new BufferGeometry().setFromPoints(pts);
      const mat = new LineBasicMaterial({
        color: this.pal.gold.clone().multiplyScalar(0.55),
        transparent: true,
        opacity: 0.34 - i * 0.035,
        blending: AdditiveBlending,
        depthWrite: false,
      });
      const line = new LineLoop(geo, mat);
      const r = 5 + i * 3.1;
      line.scale.setScalar(r * (spec.size ?? 1));
      line.position.y = (spec.y ?? 0) + i * 0.55;
      line.rotation.x = 0.04;
      group.add(line);
      geos.push(geo);
      mats.push(mat);
    }
    return {
      obj: group,
      update: (t) => {
        group.rotation.y = t * 0.035;
        group.children.forEach((c: Object3D, i: number) => {
          c.rotation.z = Math.sin(t * 0.12 + i) * 0.012;
        });
      },
      dispose: () => {
        for (const g of geos) g.dispose();
        for (const m of mats) m.dispose();
      },
    };
  }

  private shells(spec: LayerSpec): Built {
    const group = new Group();
    const count = Math.round(spec.count ?? 7);
    const geos: BufferGeometry[] = [];
    const mats: LineBasicMaterial[] = [];
    for (let i = 0; i < count; i++) {
      const seg = 160;
      const pts: Vector3[] = [];
      const r = 10 + i * 7;
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * Math.PI * 2;
        pts.push(new Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.72, 0));
      }
      const geo = new BufferGeometry().setFromPoints(pts);
      const mat = new LineBasicMaterial({
        color: this.pal.gold.clone().lerp(this.pal.pale, 0.35),
        transparent: true,
        opacity: 0.34 - i * 0.028,
        blending: AdditiveBlending,
        depthWrite: false,
      });
      const line = new Line(geo, mat);
      line.position.z = -i * 13 - 8;
      line.position.y = 3 - i * 0.4;
      group.add(line);
      geos.push(geo);
      mats.push(mat);
    }
    return {
      obj: group,
      update: (t) => {
        group.children.forEach((c: Object3D, i: number) => {
          c.rotation.z = Math.sin(t * 0.05 + i * 0.6) * 0.02;
          c.position.x = Math.sin(t * 0.03 + i) * 0.8;
        });
      },
      dispose: () => {
        for (const g of geos) g.dispose();
        for (const m of mats) m.dispose();
      },
    };
  }

  private ridge(spec: LayerSpec): Built {
    const geo = new PlaneGeometry(900, 240, 700, 1);
    const mat = new ShaderMaterial({
      vertexShader: RIDGE_VERT,
      fragmentShader: RIDGE_FRAG,
      uniforms: {
        uSeed: { value: Math.random() * 10 + (spec.z ?? 0) * 0.01 },
        uHeight: { value: spec.height ?? 1 },
        uDeep: { value: this.pal.void.clone().multiplyScalar(1.4) },
        uHigh: { value: this.pal.blue.clone().multiplyScalar(1.2) },
        uFog: { value: this.pal.fog.clone().multiplyScalar(1.6) },
        uTone: { value: spec.tone ?? 1 },
      },
    });
    const m = new Mesh(geo, mat);
    m.position.set(0, -126, spec.z ?? -90);
    return {
      obj: m,
      update: () => {},
      dispose: () => {
        geo.dispose();
        mat.dispose();
      },
    };
  }

  private stroke(spec: LayerSpec): Built {
    const pts: Vector3[] = [];
    const n = 9;
    const flat = spec.flat ?? 1;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      pts.push(
        new Vector3(
          -2.25 + k * 4.45,
          (Math.sin(k * 4.6 + 0.35) * 0.62 + Math.cos(k * 2.1) * 0.22) * flat,
          Math.sin(k * 2.4) * 0.7 - 2.4,
        ),
      );
    }
    const curve = new CatmullRomCurve3(pts);
    const geo = new TubeGeometry(curve, 460, 0.017, 8, false);
    const mat = new ShaderMaterial({
      vertexShader: STROKE_VERT,
      fragmentShader: STROKE_FRAG,
      uniforms: {
        uGold: { value: this.pal.gold.clone().multiplyScalar(1.1) },
        uPale: { value: this.pal.pale.clone() },
        uHead: { value: 0 },
        uTime: { value: 0 },
        uFade: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    });
    const tube = new Mesh(geo, mat);
    tube.position.y = spec.y ?? 0;
    const scale = spec.size ?? 1;
    tube.scale.setScalar(scale);

    // the nib: a small glow riding the head of the stroke
    const nibGeo = new PlaneGeometry(0.3, 0.3);
    const nibMat = new ShaderMaterial({
      vertexShader: SPRITE_VERT,
      fragmentShader: SPRITE_FRAG,
      uniforms: {
        uMap: { value: this.tex.glow },
        uColor: { value: this.pal.gold.clone().lerp(this.pal.pale, 0.5) },
        uIntensity: { value: 0.3 },
        uTime: { value: 0 },
        uPulse: { value: 0.4 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const tmp = new Vector3();
    const nib = new Mesh(nibGeo, nibMat);
    nib.position.y = tube.position.y;
    nib.scale.setScalar(scale);

    return {
      obj: (() => {
        const g = new Group();
        g.add(tube, nib);
        return g;
      })(),
      update: (t) => {
        const cycle = 52;
        const p = (t % cycle) / cycle;
        // the hand writes for the first seconds, then the ink holds and cools
        const head = Math.min(1, (p * cycle) / 4.5);
        const fade = p > 0.9 ? Math.max(0, 1 - (p - 0.9) / 0.1) : 1;
        mat.uniforms.uHead.value = head;
        mat.uniforms.uFade.value = fade;
        mat.uniforms.uTime.value = t;
        nibMat.uniforms.uTime.value = t;
        curve.getPointAt(Math.max(0.001, head * 0.998), tmp);
        nib.position.set(tmp.x * scale, tmp.y * scale + tube.position.y, tmp.z * scale);
        nibMat.uniforms.uIntensity.value =
          (0.24 + 0.1 * Math.sin(t * 1.1)) * fade * (head < 0.999 ? 1 : 0.1);
      },
      dispose: () => {
        geo.dispose();
        mat.dispose();
        nibGeo.dispose();
        nibMat.dispose();
      },
    };
  }

  private wings(spec: LayerSpec): Built {
    const group = new Group();
    const side = spec.side ?? 1;
    const feathers = 36;
    const pts: number[] = [];
    for (let i = 0; i < feathers; i++) {
      const k = i / (feathers - 1);
      // feathers fall from a short leading edge, each at its own angle
      const rootX = 0.05 + k * 1.55;
      const rootY = 1.3 - k * 1.05;
      const ang = 0.1 + k * 1.22;
      const len = 1.7 + Math.sin(k * Math.PI * 0.92) * 2.9;
      const tipX = rootX + Math.cos(ang) * len;
      const tipY = rootY - Math.sin(ang) * len;
      const bow = 0.3 * Math.sin(k * Math.PI);
      const seg = 10;
      let prev: Vector3 | null = null;
      for (let s = 0; s <= seg; s++) {
        const u = s / seg;
        const iu = 1 - u;
        const x = iu * iu * rootX + 2 * iu * u * (rootX + Math.cos(ang) * len * 0.55) + u * u * tipX;
        const y = iu * iu * rootY + 2 * iu * u * (rootY - Math.sin(ang) * len * 0.4 - bow) + u * u * tipY;
        const z = Math.sin(u * Math.PI) * -0.8 - k * 0.35;
        const v = new Vector3(x * side, y, z);
        if (prev) pts.push(prev.x, prev.y, prev.z, v.x, v.y, v.z);
        prev = v;
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
    const mat = new LineBasicMaterial({
      color: this.pal.gold.clone().lerp(this.pal.pale, 0.35),
      transparent: true,
      opacity: 0.3,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const lines = new LineSegments(geo, mat);
    group.add(lines);
    group.position.set(spec.x ?? 0, spec.y ?? 3, spec.z ?? -12);
    group.scale.setScalar(spec.size ?? 1);
    group.rotation.z = side > 0 ? -0.06 : 0.06;
    return {
      obj: group,
      update: (t) => {
        group.rotation.z = (side > 0 ? -0.06 : 0.06) + Math.sin(t * 0.16) * 0.022;
        group.position.y = (spec.y ?? 3) + Math.sin(t * 0.11 + side) * 0.16;
        mat.opacity = 0.24 + 0.07 * Math.sin(t * 0.25 + side * 2);
      },
      dispose: () => {
        geo.dispose();
        mat.dispose();
      },
    };
  }

  /** A quiet arc of small lights, joined only where they touch. */
  private constellation(_spec: LayerSpec): Built {
    const group = new Group();
    const nodes: Vector3[] = [];
    const n = 13;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      const arc = Math.sin(k * Math.PI) * 4.2;
      const jitter = ((i * 7919) % 13) / 13 - 0.5;
      nodes.push(new Vector3(-9.5 + k * 19, 3.4 + arc + jitter * 1.1, -24 - k * 8 - jitter * 2));
    }

    const dotGeo = new SphereGeometry(0.09, 8, 8);
    const dotMat = new MeshBasicMaterial({
      color: this.pal.pale.clone().multiplyScalar(1.25),
      transparent: true,
      opacity: 0.6,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    for (const p of nodes) {
      const d = new Mesh(dotGeo, dotMat);
      d.position.copy(p);
      group.add(d);
    }

    // short links, only between neighbours, so it reads as a drawn line not a web
    const linkPts: number[] = [];
    for (let i = 1; i < nodes.length; i++) {
      if (i % 3 === 0) continue;
      const a = nodes[i - 1];
      const b = nodes[i];
      linkPts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
    const lineGeo = new BufferGeometry();
    lineGeo.setAttribute('position', new BufferAttribute(new Float32Array(linkPts), 3));
    const lineMat = new LineBasicMaterial({
      color: this.pal.gold.clone().multiplyScalar(0.7),
      transparent: true,
      opacity: 0.14,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    group.add(new LineSegments(lineGeo, lineMat));

    return {
      obj: group,
      update: (t) => {
        lineMat.opacity = 0.09 + 0.06 * (0.5 + 0.5 * Math.sin(t * 0.15));
        dotMat.opacity = 0.45 + 0.16 * (0.5 + 0.5 * Math.sin(t * 0.22));
      },
      dispose: () => {
        lineGeo.dispose();
        lineMat.dispose();
        dotGeo.dispose();
        dotMat.dispose();
      },
    };
  }
}
