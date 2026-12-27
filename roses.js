/* ==========================================================================
   Digital Rose Bouquet — a personalized gift for Ameen
   Procedural 3D roses built from curved petal geometry, thousands of glowing
   particles and ASCII glyphs, emerald stems, an ivory ribbon & bow, a hanging
   "For Ameen" tag, drifting petals, blue heart fireworks and cinematic bloom.
   ========================================================================== */

import * as THREE from './three.module.js';
import { EffectComposer } from './EffectComposer.js';
import { RenderPass } from './RenderPass.js';
import { UnrealBloomPass } from './UnrealBloomPass.js';
import { OutputPass } from './OutputPass.js';

/* ---------- utilities ---------- */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const isMobile = window.innerWidth < 720 || /Mobi|Android/i.test(navigator.userAgent);
const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.85);

/* ---------- DOM ---------- */
const canvas = document.getElementById('scene');
const topCopy = document.getElementById('topCopy');
const bottomCopy = document.getElementById('bottomCopy');
const hint = document.getElementById('hint');
const replayBtn = document.getElementById('replayBtn');
const loading = document.getElementById('loading');
const opening = document.getElementById('opening');
const openGiftBtn = document.getElementById('openGiftBtn');
const finale = document.getElementById('finale');
const soundToggle = document.getElementById('soundToggle');

/* ---------- renderer / scene / camera ---------- */
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !isMobile,
  alpha: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.setClearColor(0x050106, 1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a0208, 0.026);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
let cameraBaseZ = 10.4;
let cameraTargetY = 0.02;

function updateCameraFraming() {
  const aspect = window.innerWidth / window.innerHeight;
  if (aspect < 0.72) {
    camera.fov = 44;
    cameraBaseZ = 15.2;
    cameraTargetY = -0.25;
  } else if (aspect < 1.05) {
    camera.fov = 41;
    cameraBaseZ = 12.4;
    cameraTargetY = -0.25;
  } else {
    camera.fov = 37;
    cameraBaseZ = 9.0;
    cameraTargetY = -0.25;
  }
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}
updateCameraFraming();
camera.position.set(0, 0.55, cameraBaseZ);
camera.lookAt(0, cameraTargetY, 0);

/* Lighting for solid stems, leaves, ribbon and tag */
scene.add(new THREE.AmbientLight(0xff8ec0, 0.55));
const keyLight = new THREE.PointLight(0xff5aa2, 24, 18, 1.8);
keyLight.position.set(2.2, 3.0, 4.2);
scene.add(keyLight);
const rimLight = new THREE.PointLight(0xffc4dd, 14, 16, 2);
rimLight.position.set(-3.0, 1.4, -2.5);
scene.add(rimLight);
const leafLight = new THREE.PointLight(0x2affa0, 5.5, 12, 2);
leafLight.position.set(-0.8, -1.2, 3.0);
scene.add(leafLight);

/* Post-processing bloom */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.50,  // strength
  0.52,  // radius
  0.42   // threshold
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

/* ---------- ASCII glyph atlas ---------- */
const GLYPHS = ['.', ':', '+', '*', '~', '=', '#', '@', '%', '&', 'x', 'o', '/', '|', '^', '`'];
const GLYPH_COLS = 4;

function makeGlyphAtlas() {
  const cell = 64;
  const c = document.createElement('canvas');
  c.width = cell * GLYPH_COLS;
  c.height = cell * GLYPH_COLS;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 44px "IBM Plex Mono", Menlo, Consolas, monospace';
  ctx.shadowColor = 'rgba(255,255,255,0.85)';
  ctx.shadowBlur = 7;
  GLYPHS.forEach((ch, i) => {
    const x = (i % GLYPH_COLS) * cell + cell / 2;
    const y = Math.floor(i / GLYPH_COLS) * cell + cell / 2 + 2;
    ctx.fillText(ch, x, y);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
const glyphAtlas = makeGlyphAtlas();

function makeRadialTexture(inner, mid, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, inner);
  g.addColorStop(0.38, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* Burgundy / magenta atmospheric halo behind the bouquet */
const halo = new THREE.Mesh(
  new THREE.PlaneGeometry(6.4, 6.4),
  new THREE.MeshBasicMaterial({
    map: makeRadialTexture('rgba(255,52,138,0.12)', 'rgba(128,12,62,0.05)', 'rgba(20,2,12,0)'),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
halo.position.set(0, 0.05, -3.4);
scene.add(halo);

/* ---------- shared GLSL: petal deformation ---------- */
const ROSE_MOTION = /* glsl */ `
  attribute vec4 aBase;  // azimuth, baseRadius, baseY, layerT
  attribute vec4 aAnim;  // minTilt, maxTilt, stagger, seed
  attribute vec4 aShade; // v, u, layerT, random
  uniform float uTime;
  uniform float uBloom;
  uniform float uReveal;
  uniform float uPulse;

  vec3 roseDeform(vec3 pos, vec4 base, vec4 anim) {
    float bloom = smoothstep(anim.z, anim.z + 0.58, uBloom);
    float sway = sin(uTime * (0.62 + 0.28 * anim.w) + anim.w * 31.4159);
    float tilt = mix(anim.x, anim.y, bloom)
      + sway * (0.020 + 0.026 * bloom) * (0.45 + base.w)
      + uPulse * 0.065 * bloom;
    float c = cos(tilt), s = sin(tilt);
    vec3 p = pos;
    p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z);
    p.x += sin(uTime * 0.85 + anim.w * 19.0 + p.y * 4.5) * 0.006 * (0.35 + p.y * 1.8);

    float az = base.x;
    float th = 1.5707963 - az;
    float ct = cos(th), st = sin(th);
    vec3 rot = vec3(ct * p.x + st * p.z, p.y, -st * p.x + ct * p.z);
    return rot + vec3(cos(az) * base.y, base.z, sin(az) * base.y);
  }
`;

const PETAL_VERT = /* glsl */ `
  ${ROSE_MOTION}
  varying vec4 vShade;
  varying float vPulse;
  void main() {
    vShade = aShade;
    vPulse = uPulse;
    vec3 p = roseDeform(position, aBase, aAnim);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const PETAL_FRAG = /* glsl */ `
  uniform vec3 uDeep;
  uniform vec3 uPink;
  uniform vec3 uRim;
  uniform float uReveal;
  uniform float uTime;
  uniform float uPulse;
  varying vec4 vShade;
  varying float vPulse;

  void main() {
    float v = vShade.x;
    float u = vShade.y;
    float layerT = vShade.z;

    float edge = smoothstep(0.72, 1.0, v) * 0.95 + smoothstep(0.68, 1.0, abs(u)) * 0.55;
    vec3 col = mix(uDeep, uPink, smoothstep(0.18, 0.92, v));
    col = mix(col, uRim, clamp(edge * 0.58, 0.0, 1.0));
    col += vec3(0.22, 0.05, 0.13) * uPulse;

    // fine digital dot-matrix pattern across petal surface
    vec2 grid = floor(gl_FragCoord.xy / 3.2);
    float dither = fract(sin(dot(grid, vec2(12.9898, 78.233))) * 43758.5453);
    float micro = smoothstep(0.25, 0.92, dither);

    float alpha = (0.12 + 0.18 * v + 0.34 * edge) * (0.62 + 0.38 * micro) * uReveal;
    alpha *= 0.78 + 0.22 * layerT;
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(col * (0.95 + 0.75 * edge), alpha);
  }
`;

const DOT_VERT = /* glsl */ `
  ${ROSE_MOTION}
  attribute float aSize;
  attribute float aPhase;
  attribute float aGlyph;
  uniform float uPixelRatio;
  uniform float uScale;
  varying vec4 vShade;
  varying float vPhase;
  varying float vGlyph;
  varying float vScatter;

  void main() {
    vShade = aShade;
    vPhase = aPhase;
    vGlyph = aGlyph;
    float reveal = smoothstep(0.0, 1.0, uReveal);
    float inv = 1.0 - reveal;
    vec3 scatter = vec3(
      sin(aPhase * 57.3 + aShade.w * 12.0),
      cos(aPhase * 43.7 + aShade.w * 9.0),
      sin(aPhase * 81.1 + aShade.w * 15.0)
    ) * (0.55 + 1.15 * aShade.w);
    vScatter = inv;
    vec3 p = roseDeform(position, aBase, aAnim) + scatter * inv;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float twinkle = 0.82 + 0.18 * sin(uTime * (1.5 + aPhase * 2.4) + aPhase * 40.0);
    gl_PointSize = clamp(aSize * uPixelRatio * uScale * (115.0 / max(1.0, -mv.z)) * twinkle, 1.0, 24.0);
  }
`;

const DOT_FRAG = /* glsl */ `
  uniform vec3 uPink;
  uniform vec3 uRim;
  uniform float uReveal;
  uniform float uTime;
  uniform float uPulse;
  varying vec4 vShade;
  varying float vPhase;
  varying float vGlyph;
  varying float vScatter;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float glow = exp(-d * d * 19.0);
    float core = smoothstep(0.16, 0.03, d);
    float twinkle = 0.55 + 0.45 * sin(uTime * (1.7 + vPhase * 2.8) + vPhase * 44.0);
    vec3 col = mix(uPink, uRim, core * 0.7 + vShade.x * 0.25);
    col += vec3(0.35, 0.12, 0.22) * uPulse;
    float a = (glow * 0.12 + core * 0.26) * twinkle * (0.55 + 0.45 * uReveal);
    a *= 1.0 - vScatter * 0.18;
    if (a < 0.006) discard;
    gl_FragColor = vec4(col * (0.95 + 0.55 * core + 0.35 * uPulse), a);
  }
`;

const GLYPH_FRAG = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uPink;
  uniform vec3 uRim;
  uniform float uReveal;
  uniform float uTime;
  uniform float uPulse;
  varying vec4 vShade;
  varying float vPhase;
  varying float vGlyph;
  varying float vScatter;

  void main() {
    float idx = floor(vGlyph + 0.001);
    vec2 cell = vec2(mod(idx, 4.0), floor(idx / 4.0));
    vec2 uv = (cell + gl_PointCoord) / 4.0;
    float glyph = texture2D(uAtlas, uv).a;
    float twinkle = 0.45 + 0.55 * sin(uTime * (1.9 + vPhase * 3.2) + vPhase * 50.0);
    vec3 col = mix(uPink, uRim, 0.35 + 0.45 * vShade.x) + vec3(0.3, 0.12, 0.2) * uPulse;
    float a = glyph * twinkle * (0.16 + 0.20 * uReveal) * (0.85 - vScatter * 0.2);
    if (a < 0.015) discard;
    gl_FragColor = vec4(col * 1.15, a);
  }
`;

const RIM_FRAG = /* glsl */ `
  uniform vec3 uRim;
  uniform float uReveal;
  uniform float uTime;
  uniform float uPulse;
  varying vec4 vShade;
  void main() {
    float flick = 0.72 + 0.28 * sin(uTime * 1.6 + vShade.w * 37.0);
    float a = (0.20 + 0.18 * vShade.z) * uReveal * flick + uPulse * 0.16;
    gl_FragColor = vec4(uRim * (1.25 + uPulse * 0.5), a);
  }
`;

/* ---------- procedural rose geometry ---------- */
const LAYER_COUNTS = [4, 5, 6, 7, 8]; // 30 layered petals per rose

function petalSurface(layerT, u, v, seed, out) {
  const halfW = 0.105 + 0.175 * layerT;
  const h = 0.225 + 0.285 * layerT;
  const widthProfile = Math.pow(Math.sin(Math.PI * (0.07 + 0.85 * Math.pow(v, 0.84))), 0.68);
  const ruffle = 1 + 0.07 * Math.sin(seed * 9.3 + v * 5.2 + u * 2.1);
  const x = u * halfW * widthProfile * ruffle;
  const y = h * (v + 0.025 * Math.cos(u * Math.PI) * v * v)
          + 0.014 * Math.sin(u * 5.0 + seed * 13.0) * v * v;
  const cup = 0.052 + 0.06 * (1 - layerT);
  const z = -cup * u * u * (1 - 0.32 * v)
          + (0.018 + 0.105 * layerT) * Math.pow(v, 2.6)
          + 0.014 * Math.sin(u * 7.0 + seed * 5.0) * v;
  out.set(x, y, z);
  return out;
}

function buildRoseGeometry(seed, quality = 1) {
  const rand = mulberry32(seed);
  const petals = [];
  let pid = 0;

  for (let l = 0; l < LAYER_COUNTS.length; l++) {
    const layerT = l / (LAYER_COUNTS.length - 1);
    const count = LAYER_COUNTS[l];
    for (let j = 0; j < count; j++) {
      const az = (j / count) * TAU + l * 0.78 + seed * 0.017 + (rand() - 0.5) * 0.13;
      const r0 = 0.022 + 0.098 * layerT + (rand() - 0.5) * 0.008;
      const y0 = -0.028 - 0.038 * layerT;
      const minTilt = 0.05 + 0.25 * layerT + (rand() - 0.5) * 0.05;
      const maxTilt = 0.20 + 0.92 * layerT + (rand() - 0.5) * 0.10;
      const stagger = 0.02 + 0.38 * layerT + rand() * 0.13;
      const pseed = rand();
      petals.push({
        id: pid++,
        layerT,
        base: new THREE.Vector4(az, r0, y0, layerT),
        anim: new THREE.Vector4(minTilt, maxTilt, stagger, pseed),
      });
    }
  }

  /* --- surface mesh --- */
  const nu = 7, nv = 9;
  const vCount = petals.length * (nu + 1) * (nv + 1);
  const pos = new Float32Array(vCount * 3);
  const aBase = new Float32Array(vCount * 4);
  const aAnim = new Float32Array(vCount * 4);
  const aShade = new Float32Array(vCount * 4);
  const indices = [];
  const tmp = new THREE.Vector3();

  let vi = 0;
  for (const p of petals) {
    const start = vi;
    for (let iv = 0; iv <= nv; iv++) {
      const v = iv / nv;
      for (let iu = 0; iu <= nu; iu++) {
        const u = (iu / nu) * 2 - 1;
        petalSurface(p.layerT, u, v, p.anim.w, tmp);
        pos[vi * 3] = tmp.x;
        pos[vi * 3 + 1] = tmp.y;
        pos[vi * 3 + 2] = tmp.z;
        aBase.set(p.base.toArray(), vi * 4);
        aAnim.set(p.anim.toArray(), vi * 4);
        aShade[vi * 4] = v;
        aShade[vi * 4 + 1] = u;
        aShade[vi * 4 + 2] = p.layerT;
        aShade[vi * 4 + 3] = p.anim.w;
        vi++;
      }
    }
    for (let iv = 0; iv < nv; iv++) {
      for (let iu = 0; iu < nu; iu++) {
        const a = start + iv * (nu + 1) + iu;
        const b = a + 1;
        const c = a + (nu + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  }
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  petalGeo.setAttribute('aBase', new THREE.BufferAttribute(aBase, 4));
  petalGeo.setAttribute('aAnim', new THREE.BufferAttribute(aAnim, 4));
  petalGeo.setAttribute('aShade', new THREE.BufferAttribute(aShade, 4));
  petalGeo.setIndex(indices);
  petalGeo.computeVertexNormals();

  /* --- glowing dot particles + ASCII glyphs sampled on the petals --- */
  const dotsPerPetal = Math.round(18 * quality);
  const glyphsPerPetal = Math.round(5 * quality);
  const totalPts = petals.length * (dotsPerPetal + glyphsPerPetal);
  const pPos = new Float32Array(totalPts * 3);
  const pBase = new Float32Array(totalPts * 4);
  const pAnim = new Float32Array(totalPts * 4);
  const pShade = new Float32Array(totalPts * 4);
  const pSize = new Float32Array(totalPts);
  const pPhase = new Float32Array(totalPts);
  const pGlyph = new Float32Array(totalPts);
  const dotsIndex = [];
  const glyphIndex = [];

  let pi = 0;
  for (const p of petals) {
    for (let k = 0; k < dotsPerPetal + glyphsPerPetal; k++) {
      const isGlyph = k >= dotsPerPetal;
      const u = (rand() * 2 - 1) * 0.98;
      // bias slightly toward petal tips & rims for crisp silhouette
      const rawV = rand();
      const v = clamp(0.04 + Math.pow(rawV, 0.82) * 0.96, 0, 1);
      petalSurface(p.layerT, u, v, p.anim.w, tmp);
      pPos[pi * 3] = tmp.x;
      pPos[pi * 3 + 1] = tmp.y;
      pPos[pi * 3 + 2] = tmp.z;
      pBase.set(p.base.toArray(), pi * 4);
      pAnim.set(p.anim.toArray(), pi * 4);
      pShade[pi * 4] = v;
      pShade[pi * 4 + 1] = u;
      pShade[pi * 4 + 2] = p.layerT;
      pShade[pi * 4 + 3] = rand();
      pPhase[pi] = rand();
      const edgeBoost = smoothstep(0.68, 1.0, v) + smoothstep(0.7, 1.0, Math.abs(u)) * 0.5;
      pSize[pi] = isGlyph ? 0.30 + rand() * 0.16 : 0.05 + rand() * 0.08 + edgeBoost * 0.025;
      pGlyph[pi] = Math.floor(rand() * GLYPHS.length);
      if (isGlyph) glyphIndex.push(pi);
      else dotsIndex.push(pi);
      pi++;
    }
  }

  function subsetPointGeo(indices) {
    const n = indices.length;
    const g = new THREE.BufferGeometry();
    const pick = (src, stride) => {
      const out = new Float32Array(n * stride);
      for (let i = 0; i < n; i++) out.set(src.subarray(indices[i] * stride, indices[i] * stride + stride), i * stride);
      return new THREE.BufferAttribute(out, stride);
    };
    g.setAttribute('position', pick(pPos, 3));
    g.setAttribute('aBase', pick(pBase, 4));
    g.setAttribute('aAnim', pick(pAnim, 4));
    g.setAttribute('aShade', pick(pShade, 4));
    g.setAttribute('aSize', pick(pSize, 1));
    g.setAttribute('aPhase', pick(pPhase, 1));
    g.setAttribute('aGlyph', pick(pGlyph, 1));
    return g;
  }

  /* --- luminous petal rim outlines (layered petal definition) --- */
  const rimSegs = 9;
  const rimVerts = petals.length * rimSegs * 2;
  const rPos = new Float32Array(rimVerts * 3);
  const rBase = new Float32Array(rimVerts * 4);
  const rAnim = new Float32Array(rimVerts * 4);
  const rShade = new Float32Array(rimVerts * 4);
  let ri = 0;
  for (const p of petals) {
    for (let s = 0; s < rimSegs; s++) {
      for (let e = 0; e < 2; e++) {
        const u = ((s + e) / rimSegs) * 2 - 1;
        petalSurface(p.layerT, u, 1.0, p.anim.w, tmp);
        rPos[ri * 3] = tmp.x;
        rPos[ri * 3 + 1] = tmp.y;
        rPos[ri * 3 + 2] = tmp.z;
        rBase.set(p.base.toArray(), ri * 4);
        rAnim.set(p.anim.toArray(), ri * 4);
        rShade[ri * 4] = 1.0;
        rShade[ri * 4 + 1] = u;
        rShade[ri * 4 + 2] = p.layerT;
        rShade[ri * 4 + 3] = p.anim.w;
        ri++;
      }
    }
  }
  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  rimGeo.setAttribute('aBase', new THREE.BufferAttribute(rBase, 4));
  rimGeo.setAttribute('aAnim', new THREE.BufferAttribute(rAnim, 4));
  rimGeo.setAttribute('aShade', new THREE.BufferAttribute(rShade, 4));

  return {
    petalGeo,
    dotsGeo: subsetPointGeo(dotsIndex),
    glyphGeo: subsetPointGeo(glyphIndex),
    rimGeo,
  };
}

/* ---------- rose color palettes ---------- */
const PALETTES = [
  { deep: 0x3a041d, pink: 0xf23c88, rim: 0xff9cc8 }, // hero pink
  { deep: 0x440626, pink: 0xf8519d, rim: 0xffadd4 },
  { deep: 0x2e0319, pink: 0xe22f7f, rim: 0xff87bc },
  { deep: 0x4a082c, pink: 0xff61a9, rim: 0xffbfe0 },
  { deep: 0x36041f, pink: 0xee4393, rim: 0xffa2cf },
];

const UNIFORMS_COMMON = () => ({
  uTime: { value: 0 },
  uBloom: { value: 0 },
  uReveal: { value: 0 },
  uPulse: { value: 0 },
  uPixelRatio: { value: pixelRatio },
  uScale: { value: 1 },
  uDeep: { value: new THREE.Color() },
  uPink: { value: new THREE.Color() },
  uRim: { value: new THREE.Color() },
  uAtlas: { value: glyphAtlas },
});

function makeRoseShaders(shared, geo) {
  const common = {
    uTime: shared.uTime,
    uBloom: shared.uBloom,
    uReveal: shared.uReveal,
    uPulse: shared.uPulse,
    uPixelRatio: shared.uPixelRatio,
    uScale: shared.uScale,
    uDeep: shared.uDeep,
    uPink: shared.uPink,
    uRim: shared.uRim,
    uAtlas: shared.uAtlas,
  };

  const petalMat = new THREE.ShaderMaterial({
    uniforms: common,
    vertexShader: PETAL_VERT,
    fragmentShader: PETAL_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });

  const dotMat = new THREE.ShaderMaterial({
    uniforms: common,
    vertexShader: DOT_VERT,
    fragmentShader: DOT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const glyphMat = new THREE.ShaderMaterial({
    uniforms: common,
    vertexShader: DOT_VERT,
    fragmentShader: GLYPH_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const rimMat = new THREE.ShaderMaterial({
    uniforms: common,
    vertexShader: PETAL_VERT,
    fragmentShader: RIM_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const group = new THREE.Group();
  group.add(new THREE.Mesh(geo.petalGeo, petalMat));
  group.add(new THREE.Points(geo.dotsGeo, dotMat));
  group.add(new THREE.Points(geo.glyphGeo, glyphMat));
  group.add(new THREE.LineSegments(geo.rimGeo, rimMat));
  return group;
}

/* ---------- stem & leaf construction ---------- */
const stemMat = new THREE.MeshStandardMaterial({
  color: 0x042818,
  emissive: 0x0ec473,
  emissiveIntensity: 0.48,
  roughness: 0.42,
  metalness: 0.08,
  transparent: true,
  opacity: 0,
});

const leafMat = new THREE.MeshStandardMaterial({
  color: 0x052e1b,
  emissive: 0x10cc78,
  emissiveIntensity: 0.42,
  roughness: 0.38,
  metalness: 0.05,
  transparent: true,
  opacity: 0,
  side: THREE.DoubleSide,
});

const leafEdgeMat = new THREE.LineBasicMaterial({
  color: 0x4df5ab,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
});

function makeLeafGeometry(length = 0.42, width = 0.13) {
  const nu = 6, nv = 10;
  const pos = [];
  const idx = [];
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const halfW = width * Math.pow(Math.sin(Math.PI * v), 0.82) * (1 - 0.15 * v);
    for (let iu = 0; iu <= nu; iu++) {
      const u = (iu / nu) * 2 - 1;
      const x = u * halfW;
      const y = length * v;
      const z = 0.032 * (1 - u * u) * Math.sin(Math.PI * v) - 0.035 * u * u + 0.018 * Math.sin(Math.PI * v);
      pos.push(x, y, z);
    }
  }
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iv * (nu + 1) + iu;
      const b = a + 1;
      const c = a + nu + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const leafGeoSmall = makeLeafGeometry(0.30, 0.10);
const leafGeoLarge = makeLeafGeometry(0.44, 0.14);

function makeLeafOutline(length = 0.42, width = 0.13) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const v = i / 16;
    const halfW = width * Math.pow(Math.sin(Math.PI * v), 0.82) * (1 - 0.15 * v);
    pts.push(new THREE.Vector3(halfW, length * v, -0.035 + 0.018 * Math.sin(Math.PI * v)));
  }
  for (let i = 16; i >= 0; i--) {
    const v = i / 16;
    const halfW = width * Math.pow(Math.sin(Math.PI * v), 0.82) * (1 - 0.15 * v);
    pts.push(new THREE.Vector3(-halfW, length * v, -0.035 + 0.018 * Math.sin(Math.PI * v)));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}
const leafOutlineSmall = makeLeafOutline(0.30, 0.10);
const leafOutlineLarge = makeLeafOutline(0.44, 0.14);

function makeStemAndLeaves(headPos, seed, leafGroupIndex) {
  const group = new THREE.Group();
  const rand = mulberry32(seed);
  const gather = new THREE.Vector3(0, -2.12, 0.04);
  const headBase = headPos.clone().add(new THREE.Vector3(0, -0.07, 0));
  const mid = headBase.clone().lerp(gather, 0.5);
  mid.x += (rand() - 0.5) * 0.18;
  mid.z += (rand() - 0.5) * 0.16;

  const curve = new THREE.CatmullRomCurve3([headBase, mid, gather]);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.022 + rand() * 0.005, 6, false), stemMat);
  group.add(tube);

  /* tiny emerald digital particles along stem */
  const nStem = 42;
  const sPos = new Float32Array(nStem * 3);
  const sPhase = new Float32Array(nStem);
  for (let i = 0; i < nStem; i++) {
    const t = rand();
    const p = curve.getPoint(t);
    sPos[i * 3] = p.x + (rand() - 0.5) * 0.06;
    sPos[i * 3 + 1] = p.y + (rand() - 0.5) * 0.03;
    sPos[i * 3 + 2] = p.z + (rand() - 0.5) * 0.06;
    sPhase[i] = rand();
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sg.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
  const stemDotsMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uReveal: { value: 0 }, uPixelRatio: { value: pixelRatio } },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vPhase;
      void main() {
        vPhase = aPhase;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((0.11 + aPhase * 0.11) * uPixelRatio * (110.0 / max(1.0, -mv.z)), 1.0, 8.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uReveal;
      varying float vPhase;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = exp(-d * d * 20.0) * (0.4 + 0.6 * sin(uTime * 1.5 + vPhase * 30.0) * 0.5 + 0.3) * uReveal;
        if (a < 0.01) discard;
        gl_FragColor = vec4(0.28, 1.0, 0.64, a * 0.8);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  group.add(new THREE.Points(sg, stemDotsMat));

  /* 2-3 leaves per stem */
  const leafCount = leafGroupIndex < 2 ? 2 : 1;
  for (let k = 0; k < leafCount; k++) {
    const t = 0.45 + k * 0.25 + rand() * 0.06;
    const pos = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const side = (k % 2 === 0 ? 1 : -1) * (rand() > 0.25 ? 1 : -1);
    const large = leafGroupIndex >= 5 && k === 0;
    const leaf = new THREE.Group();
    leaf.add(new THREE.Mesh(large ? leafGeoLarge : leafGeoSmall, leafMat));
    leaf.add(new THREE.LineLoop(large ? leafOutlineLarge : leafOutlineSmall, leafEdgeMat));
    leaf.position.copy(pos);
    const az = Math.atan2(pos.z, pos.x) + side * (0.75 + rand() * 0.55);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = az;
    leaf.rotation.x = -0.85 - rand() * 0.35;
    leaf.rotation.z = side * 0.16;
    leaf.userData.baseRotX = leaf.rotation.x;
    leaf.userData.phase = rand() * TAU;
    group.add(leaf);
  }
  group.userData.stemDotsMat = stemDotsMat;
  return group;
}

/* ---------- ribbon wrap, bow & gift tag ---------- */
const ribbonMat = new THREE.MeshStandardMaterial({
  color: 0xfff2e2,
  emissive: 0xffe0c4,
  emissiveIntensity: 0.62,
  roughness: 0.32,
  metalness: 0.04,
  transparent: true,
  opacity: 0,
  side: THREE.DoubleSide,
});

const ribbonEdgeMat = new THREE.LineBasicMaterial({
  color: 0xfff7ec,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
});

function makeRibbonStrip(pathFn, steps, widthFn, twistFn = () => 0) {
  const pos = [];
  const idx = [];
  const edgeA = [];
  const edgeB = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = pathFn(t);
    const pNext = pathFn(Math.min(1, t + 0.002));
    const tangent = pNext.clone().sub(p).normalize();
    let side = new THREE.Vector3().crossVectors(tangent, up);
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);
    side.normalize();
    let normal = new THREE.Vector3().crossVectors(side, tangent).normalize();
    const tw = twistFn(t);
    if (tw !== 0) {
      const c = Math.cos(tw), s = Math.sin(tw);
      const s2 = side.clone().multiplyScalar(c).addScaledVector(normal, s);
      normal = normal.clone().multiplyScalar(c).addScaledVector(side, -s);
      side = s2;
    }
    const hw = widthFn(t) * 0.5;
    const a = p.clone().addScaledVector(side, -hw);
    const b = p.clone().addScaledVector(side, hw);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    edgeA.push(a);
    edgeB.push(b);
    if (i < steps) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const edges = new THREE.BufferGeometry().setFromPoints([...edgeA, ...edgeB.reverse()]);
  return { geo: g, edges, totalIndices: idx.length };
}

const RIBBON_Y = -1.60;
const ribbonGroup = new THREE.Group();

/* helical wrap around gathered stems */
const wrapResult = makeRibbonStrip(
  (t) => {
    const a = -0.6 + t * TAU * 2.35;
    const r = 0.235 + 0.012 * Math.sin(t * 9.0);
    return new THREE.Vector3(Math.cos(a) * r, RIBBON_Y + 0.24 - t * 0.48, Math.sin(a) * r);
  },
  96,
  () => 0.115,
  (t) => 0.08 * Math.sin(t * 14)
);
const wrapMesh = new THREE.Mesh(wrapResult.geo, ribbonMat);
const wrapEdge = new THREE.LineLoop(wrapResult.edges, ribbonEdgeMat);
ribbonGroup.add(wrapMesh, wrapEdge);

/* ivory particles sprinkled on the ribbon */
const ribRand = mulberry32(7712);
const ribPts = new Float32Array(120 * 3);
for (let i = 0; i < 120; i++) {
  const t = ribRand();
  const p = wrapResult.geo.attributes.position;
  const k = Math.floor(ribRand() * p.count);
  ribPts[i * 3] = p.getX(k) + (ribRand() - 0.5) * 0.02;
  ribPts[i * 3 + 1] = p.getY(k) + (ribRand() - 0.5) * 0.02;
  ribPts[i * 3 + 2] = p.getZ(k) + (ribRand() - 0.5) * 0.02;
}
const ribPtGeo = new THREE.BufferGeometry();
ribPtGeo.setAttribute('position', new THREE.BufferAttribute(ribPts, 3));
const ribbonDotsMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uReveal: { value: 0 }, uPixelRatio: { value: pixelRatio } },
  vertexShader: /* glsl */ `
    uniform float uPixelRatio;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(0.12 * uPixelRatio * (110.0 / max(1.0, -mv.z)), 1.0, 6.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uReveal;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = exp(-d * d * 18.0) * uReveal;
      if (a < 0.01) discard;
      gl_FragColor = vec4(1.0, 0.95, 0.86, a);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
ribbonGroup.add(new THREE.Points(ribPtGeo, ribbonDotsMat));

/* bow at the front of the wrap */
const bowGroup = new THREE.Group();
bowGroup.position.set(0, RIBBON_Y + 0.02, 0.27);
ribbonGroup.add(bowGroup);

for (const side of [-1, 1]) {
  const loop = makeRibbonStrip(
    (t) => {
      const a = t * TAU;
      return new THREE.Vector3(
        side * (0.30 * Math.sin(Math.PI * t) + 0.03 * Math.sin(a)),
        0.115 * Math.sin(a) + 0.045,
        0.075 * Math.sin(Math.PI * t) + 0.02 * Math.cos(a)
      );
    },
    52,
    (t) => 0.055 + 0.075 * Math.sin(Math.PI * t),
    (t) => side * 0.55 * Math.sin(Math.PI * t)
  );
  bowGroup.add(new THREE.Mesh(loop.geo, ribbonMat));
  bowGroup.add(new THREE.LineLoop(loop.edges, ribbonEdgeMat));

  const tail = makeRibbonStrip(
    (t) => new THREE.Vector3(
      side * (0.035 + 0.20 * Math.pow(t, 0.85)),
      -0.04 - 0.60 * t,
      0.02 + 0.09 * Math.sin(Math.PI * t) - 0.03 * t
    ),
    40,
    (t) => 0.075 + 0.035 * t,
    (t) => side * 0.28 * t
  );
  bowGroup.add(new THREE.Mesh(tail.geo, ribbonMat));
  bowGroup.add(new THREE.LineLoop(tail.edges, ribbonEdgeMat));
}

const knot = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 10), ribbonMat);
knot.scale.set(1.2, 0.88, 0.72);
bowGroup.add(knot);

/* hanging gift tag with "For Ameen" printed texture */
function makeTagTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');

  // burgundy card with soft cream border
  ctx.fillStyle = '#270716';
  ctx.fillRect(0, 0, c.width, c.height);
  const glow = ctx.createRadialGradient(256, 175, 10, 256, 175, 260);
  glow.addColorStop(0, 'rgba(135, 20, 72, 0.55)');
  glow.addColorStop(1, 'rgba(20, 3, 11, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = 'rgba(255, 228, 206, 0.88)';
  ctx.lineWidth = 5;
  ctx.strokeRect(20, 20, c.width - 40, c.height - 40);
  ctx.strokeStyle = 'rgba(255, 180, 212, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(32, 32, c.width - 64, c.height - 64);

  // punched hole
  ctx.beginPath();
  ctx.arc(256, 58, 10, 0, TAU);
  ctx.fillStyle = '#080207';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 228, 206, 0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // "For Ameen" — naturally printed ivory ink on the burgundy card
  const text = 'For Ameen';
  ctx.font = 'italic 600 58px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillText(text, 257, 187); // subtle letterpress shadow
  ctx.fillStyle = '#ffeadc';
  ctx.fillText(text, 256, 185);

  // fine printed rule & small heart
  ctx.strokeStyle = 'rgba(255, 214, 200, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(170, 228);
  ctx.lineTo(342, 228);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 158, 196, 0.9)';
  ctx.font = '400 26px Georgia, serif';
  ctx.fillText('♥', 256, 264);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const tagGroup = new THREE.Group();
tagGroup.position.set(0.30, -0.30, 0.11);
tagGroup.rotation.set(0.04, 0.18, -0.10);
bowGroup.add(tagGroup);

const tagTex = makeTagTexture();
const tagMat = new THREE.MeshStandardMaterial({
  map: tagTex,
  emissiveMap: tagTex,
  emissive: new THREE.Color(0xffe4d8),
  emissiveIntensity: 0.58,
  roughness: 0.45,
  transparent: true,
  opacity: 0,
  side: THREE.DoubleSide,
});
const tagMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.31), tagMat);
tagGroup.add(tagMesh);

const stringCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.25, 0.36, 0.0),
  new THREE.Vector3(-0.13, 0.24, 0.05),
  new THREE.Vector3(0.0, 0.02, 0.02),
]);
const stringMat = new THREE.MeshBasicMaterial({ color: 0xffe8d6, transparent: true, opacity: 0 });
tagGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stringCurve, 12, 0.004, 4, false), stringMat));

/* ---------- bouquet assembly ---------- */
const bouquet = new THREE.Group();
scene.add(bouquet);

const ROSES = [
  { pos: [0.0, 0.68, 0.50], scale: 1.08, tilt: [0.28, 0.0, 0.0], palette: 0, start: 0.35 },
  { pos: [-1.02, 0.48, 0.12], scale: 0.90, tilt: [0.34, -0.42, 0.28], palette: 1, start: 2.65 },
  { pos: [1.04, 0.50, 0.10], scale: 0.92, tilt: [0.34, 0.44, -0.28], palette: 2, start: 3.35 },
  { pos: [-0.58, 0.90, -0.55], scale: 0.84, tilt: [0.18, -0.20, 0.12], palette: 3, start: 4.05 },
  { pos: [0.62, 0.92, -0.52], scale: 0.85, tilt: [0.18, 0.22, -0.12], palette: 4, start: 4.75 },
  { pos: [-1.78, 0.06, -0.22], scale: 0.78, tilt: [0.44, -0.55, 0.36], palette: 2, start: 5.45 },
  { pos: [1.78, 0.08, -0.24], scale: 0.78, tilt: [0.44, 0.56, -0.36], palette: 1, start: 6.15 },
  { pos: [-1.05, -0.16, -0.95], scale: 0.76, tilt: [0.32, -0.30, 0.18], palette: 4, start: 6.85 },
  { pos: [1.02, -0.14, -0.98], scale: 0.76, tilt: [0.32, 0.30, -0.18], palette: 3, start: 7.55 },
];

const quality = isMobile ? 0.58 : 1.0;
const roseStates = [];

ROSES.forEach((cfg, i) => {
  const holder = new THREE.Group();
  holder.position.set(...cfg.pos);
  holder.rotation.set(...cfg.tilt);
  holder.scale.setScalar(cfg.scale * 0.12);
  bouquet.add(holder);

  const geo = buildRoseGeometry(1407 + i * 997, quality);
  const shared = UNIFORMS_COMMON();
  const pal = PALETTES[cfg.palette];
  shared.uDeep.value.setHex(pal.deep);
  shared.uPink.value.setHex(pal.pink);
  shared.uRim.value.setHex(pal.rim);
  shared.uScale.value = cfg.scale;

  const head = makeRoseShaders(shared, geo);
  holder.add(head);

  /* luminous phyllotaxis spiral at the heart of each rose */
  const coreRand = mulberry32(9101 + i * 113);
  const coreN = 72;
  const corePos = new Float32Array(coreN * 3);
  const corePhase = new Float32Array(coreN);
  for (let k = 0; k < coreN; k++) {
    const a = k * 2.3999632;
    const r = 0.013 * Math.sqrt(k) + 0.008;
    corePos[k * 3] = Math.cos(a) * r;
    corePos[k * 3 + 1] = 0.02 + 0.004 * k + (coreRand() - 0.5) * 0.01;
    corePos[k * 3 + 2] = Math.sin(a) * r;
    corePhase[k] = coreRand();
  }
  const coreGeo = new THREE.BufferGeometry();
  coreGeo.setAttribute('position', new THREE.BufferAttribute(corePos, 3));
  coreGeo.setAttribute('aPhase', new THREE.BufferAttribute(corePhase, 1));
  const coreMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uReveal: shared.uReveal,
      uPulse: shared.uPulse,
      uPixelRatio: shared.uPixelRatio,
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uReveal;
      varying float vPhase;
      void main() {
        vPhase = aPhase;
        vec3 p = position * (0.35 + 0.65 * uReveal);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((0.10 + aPhase * 0.09) * uPixelRatio * (110.0 / max(1.0, -mv.z)), 1.0, 7.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uReveal;
      uniform float uPulse;
      varying float vPhase;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float tw = 0.5 + 0.5 * sin(uTime * 2.1 + vPhase * 30.0);
        float a = exp(-d * d * 18.0) * tw * uReveal;
        if (a < 0.01) discard;
        vec3 col = mix(vec3(1.0, 0.55, 0.78), vec3(1.0, 0.92, 0.80), vPhase);
        gl_FragColor = vec4(col * (1.1 + uPulse), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  holder.add(new THREE.Points(coreGeo, coreMat));

  /* green receptacle / sepals under the rose head */
  const calyx = new THREE.Mesh(
    new THREE.ConeGeometry(0.075, 0.14, 7),
    new THREE.MeshStandardMaterial({
      color: 0x0b5c37,
      emissive: 0x0e7f4a,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0,
    })
  );
  calyx.position.y = -0.12;
  calyx.rotation.x = Math.PI;
  holder.add(calyx);

  const stemGroup = makeStemAndLeaves(holder.position, 2200 + i * 313, i);
  bouquet.add(stemGroup);

  roseStates.push({ cfg, holder, shared, calyx, stemGroup, reveal: 0, bloom: 0, stem: 0 });
});

/* outer framing foliage (slightly bigger leaves around the bouquet edge) */
const foliageLeaves = [];
const FRAME_LEAVES = [
  { pos: [-1.55, -0.60, -0.35], rot: [0.25, -2.1, -0.55], large: true },
  { pos: [1.60, -0.58, -0.40], rot: [0.25, 2.0, 0.55], large: true },
  { pos: [-1.10, -0.95, 0.30], rot: [0.35, -1.2, -0.70], large: true },
  { pos: [1.12, -0.92, 0.28], rot: [0.35, 1.2, 0.70], large: true },
  { pos: [-0.58, -0.35, -1.10], rot: [-0.25, -2.8, -0.30], large: false },
  { pos: [0.62, -0.32, -1.12], rot: [-0.25, 2.8, 0.30], large: false },
  { pos: [-1.85, -0.16, -0.75], rot: [0.15, -2.5, -0.85], large: false },
  { pos: [1.85, -0.15, -0.78], rot: [0.15, 2.5, 0.85], large: false },
];
FRAME_LEAVES.forEach((f, i) => {
  const leaf = new THREE.Group();
  leaf.add(new THREE.Mesh(f.large ? leafGeoLarge : leafGeoSmall, leafMat));
  leaf.add(new THREE.LineLoop(f.large ? leafOutlineLarge : leafOutlineSmall, leafEdgeMat));
  leaf.position.set(...f.pos);
  leaf.rotation.set(...f.rot);
  leaf.userData.baseRotX = f.rot[0];
  leaf.userData.phase = i * 0.9;
  bouquet.add(leaf);
  foliageLeaves.push(leaf);
});

bouquet.add(ribbonGroup);

/* ---------- ambient glowing particles & sparkles ---------- */
const AMBIENT_DOTS = isMobile ? 360 : 680;
const AMBIENT_GLYPHS = isMobile ? 100 : 190;

function makeAmbientPoints(count, withGlyphs) {
  const rand = mulberry32(withGlyphs ? 99117 : 44119);
  const pos = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  const size = new Float32Array(count);
  const glyph = new Float32Array(count);
  const tint = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const r = 1.9 + Math.pow(rand(), 0.7) * 2.9;
    const th = rand() * TAU;
    const y = (rand() - 0.46) * 5.2;
    pos[i * 3] = Math.cos(th) * r;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = Math.sin(th) * r - 0.4;
    phase[i] = rand();
    size[i] = withGlyphs ? 0.28 + rand() * 0.20 : 0.06 + rand() * 0.12;
    glyph[i] = Math.floor(rand() * GLYPHS.length);
    tint[i] = rand();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.setAttribute('aGlyph', new THREE.BufferAttribute(glyph, 1));
  g.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uPulse: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uAtlas: { value: glyphAtlas },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      attribute float aGlyph;
      attribute float aTint;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uPulse;
      varying float vPhase;
      varying float vGlyph;
      varying float vTint;
      void main() {
        vPhase = aPhase; vGlyph = aGlyph; vTint = aTint;
        vec3 p = position;
        p.y += mod(uTime * (0.06 + aPhase * 0.14) + aPhase * 5.0, 5.2) - 2.6;
        p.y = mod(p.y + 2.6, 5.2) - 2.6;
        p.x += sin(uTime * (0.35 + aPhase * 0.4) + aPhase * 20.0) * (0.10 + uPulse * 0.12);
        p.z += cos(uTime * (0.30 + aPhase * 0.35) + aPhase * 17.0) * 0.10;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixelRatio * (110.0 / max(1.0, -mv.z)), 1.0, 18.0);
      }
    `,
    fragmentShader: withGlyphs
      ? /* glsl */ `
          uniform sampler2D uAtlas;
          uniform float uTime;
          uniform float uIntensity;
          uniform float uPulse;
          varying float vPhase;
          varying float vGlyph;
          varying float vTint;
          void main() {
            vec2 cell = vec2(mod(floor(vGlyph), 4.0), floor(floor(vGlyph) / 4.0));
            float glyph = texture2D(uAtlas, (cell + gl_PointCoord) / 4.0).a;
            float tw = 0.35 + 0.65 * sin(uTime * (1.2 + vPhase * 2.0) + vPhase * 40.0);
            vec3 col = mix(vec3(1.0, 0.42, 0.72), vec3(1.0, 0.86, 0.78), vTint);
            float a = glyph * tw * uIntensity * (0.55 + uPulse * 0.5);
            if (a < 0.015) discard;
            gl_FragColor = vec4(col * 1.0, a);
          }
        `
      : /* glsl */ `
          uniform float uTime;
          uniform float uIntensity;
          uniform float uPulse;
          varying float vPhase;
          varying float vGlyph;
          varying float vTint;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float glow = exp(-d * d * 18.0);
            float core = smoothstep(0.14, 0.02, d);
            float tw = 0.4 + 0.6 * sin(uTime * (1.3 + vPhase * 2.6) + vPhase * 45.0);
            vec3 col = mix(vec3(1.0, 0.35, 0.68), vec3(1.0, 0.90, 0.82), vTint * 0.75);
            float a = (glow * 0.42 + core * 0.55) * tw * uIntensity * (0.65 + uPulse * 0.6);
            if (a < 0.01) discard;
            gl_FragColor = vec4(col * (0.85 + core * 0.5), a);
          }
        `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return { points: new THREE.Points(g, mat), mat };
}

const ambientDotSys = makeAmbientPoints(AMBIENT_DOTS, false);
const ambientGlyphSys = makeAmbientPoints(AMBIENT_GLYPHS, true);
scene.add(ambientDotSys.points, ambientGlyphSys.points);

/* click shimmer burst */
const BURST_N = isMobile ? 110 : 190;
const burstRand = mulberry32(6161);
const burstDir = new Float32Array(BURST_N * 3);
const burstPhase = new Float32Array(BURST_N);
const burstPos = new Float32Array(BURST_N * 3);
for (let i = 0; i < BURST_N; i++) {
  const th = burstRand() * TAU;
  const ph = Math.acos(burstRand() * 2 - 1);
  const s = 0.6 + burstRand() * 1.4;
  burstDir[i * 3] = Math.sin(ph) * Math.cos(th) * s;
  burstDir[i * 3 + 1] = Math.cos(ph) * s * 0.75;
  burstDir[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * s;
  burstPhase[i] = burstRand();
}
const burstGeo = new THREE.BufferGeometry();
burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
burstGeo.setAttribute('aPhase', new THREE.BufferAttribute(burstPhase, 1));
const burstMat = new THREE.ShaderMaterial({
  uniforms: {
    uProgress: { value: 0 },
    uPixelRatio: { value: pixelRatio },
  },
  vertexShader: /* glsl */ `
    attribute float aPhase;
    uniform float uProgress;
    uniform float uPixelRatio;
    varying float vAlpha;
    void main() {
      float t = clamp((uProgress - aPhase * 0.22) / 0.78, 0.0, 1.0);
      vec3 p = position * (0.15 + t * 1.15);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((0.13 + aPhase * 0.22) * uPixelRatio * (110.0 / max(1.0, -mv.z)) * (1.0 - t * 0.4), 1.0, 12.0);
      vAlpha = sin(t * 3.14159) * (1.0 - t * 0.35);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = exp(-d * d * 18.0) * vAlpha;
      if (a < 0.01) discard;
      gl_FragColor = vec4(1.0, 0.72, 0.88, a);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const burst = new THREE.Points(burstGeo, burstMat);
burst.position.set(0, 0.25, 0.35);
scene.add(burst);

/* ---------- falling rose petals (instanced) ---------- */
const FALL_N = isMobile ? 55 : 90;
const fallRand = mulberry32(3377);
function makeFallingPetalGeo() {
  const nu = 4, nv = 5;
  const pos = [];
  const idx = [];
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const w = 0.068 * Math.pow(Math.sin(Math.PI * (0.08 + 0.84 * Math.pow(v, 0.8))), 0.68);
    for (let iu = 0; iu <= nu; iu++) {
      const u = (iu / nu) * 2 - 1;
      pos.push(u * w, 0.13 * v, -0.025 * u * u + 0.02 * v * v);
    }
  }
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iv * (nu + 1) + iu;
      idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const fallMat = new THREE.MeshStandardMaterial({
  color: 0xff5ca3,
  emissive: 0xff3d93,
  emissiveIntensity: 0.85,
  roughness: 0.45,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0,
});
const fallingPetals = new THREE.InstancedMesh(makeFallingPetalGeo(), fallMat, FALL_N);
fallingPetals.frustumCulled = false;
const fallData = [];
for (let i = 0; i < FALL_N; i++) {
  fallData.push({
    y: fallRand() * 6.0 - 3.0,
    angle: fallRand() * TAU,
    radius: 0.5 + fallRand() * 2.6,
    speed: 0.22 + fallRand() * 0.35,
    spinX: (fallRand() - 0.5) * 1.4,
    spinY: (fallRand() - 0.5) * 1.4,
    spinZ: (fallRand() - 0.5) * 1.4,
    phase: fallRand() * TAU,
    scale: 0.55 + fallRand() * 0.55,
  });
  const col = new THREE.Color().setHSL(0.92 + fallRand() * 0.06, 0.92, 0.62 + fallRand() * 0.16);
  fallingPetals.setColorAt(i, col);
}
scene.add(fallingPetals);

/* ---------- blue heart fireworks (procedural animated particles) ---------- */
const HEART_N = isMobile ? 3200 : 6400;
const HEART_CENTER = new THREE.Vector3(0, 0.15, -1.55);
const HEART_SCALE = 2.25;
const heartRand = mulberry32(90210);

const BURST_ORIGINS = [
  new THREE.Vector3(-1.75, 1.20, 0.10),
  new THREE.Vector3(1.75, 1.15, 0.10),
  new THREE.Vector3(0.0, 1.75, -0.30),
  new THREE.Vector3(-1.15, -0.85, 0.25),
  new THREE.Vector3(1.15, -0.85, 0.25),
];

const hOrigin = new Float32Array(HEART_N * 3);
const hBurst = new Float32Array(HEART_N * 3);
const hTarget = new Float32Array(HEART_N * 3);
const hMeta = new Float32Array(HEART_N * 4); // phase, size, kind, delay
const hTint = new Float32Array(HEART_N);

// Classic implicit heart: (x² + y² - 1)³ - x² y³ <= 0
function insideHeart(x, y) {
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

for (let i = 0; i < HEART_N; i++) {
  // 0: luminous outline, 1: filled interior, 2: orbiting sparkles, 3: soft blue aura
  const kind = i < HEART_N * 0.38 ? 0 : i < HEART_N * 0.78 ? 1 : i < HEART_N * 0.88 ? 2 : 3;
  let hx = 0, hy = 0, hz = 0;

  if (kind === 0 || kind === 3) {
    /* luminous heart outline — parametric curve with a soft layered halo */
    const t = heartRand() * TAU;
    const px = (16 * Math.pow(Math.sin(t), 3)) / 14.2;
    const py = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.2) / 14.2;
    const jitter = (heartRand() - 0.5) * (kind === 3 ? 0.10 : 0.018 + heartRand() * 0.035);
    const len = Math.hypot(px, py) || 1;
    hx = px * HEART_SCALE + (px / len) * jitter * HEART_SCALE;
    hy = py * HEART_SCALE + (py / len) * jitter * HEART_SCALE;
    hz = (heartRand() - 0.5) * 0.34;
  } else if (kind === 1) {
    /* filled heart interior with edge-weighted density */
    let nx = 0, ny = 0, tries = 0;
    do {
      nx = (heartRand() * 2 - 1) * 1.2;
      ny = (heartRand() * 2 - 1) * 1.12;
      tries++;
    } while (!insideHeart(nx, ny) && tries < 40);
    // bias a portion of fill particles toward the heart edge for crisp definition
    if (heartRand() < 0.18) {
      const r = 0.80 + heartRand() * 0.20;
      nx *= r;
      ny *= r;
    }
    hx = nx * HEART_SCALE;
    hy = ny * HEART_SCALE;
    hz = (heartRand() - 0.5) * 0.45;
  } else {
    /* smaller blue sparkling particles orbiting around the heart */
    const t = heartRand() * TAU;
    const r = 1.12 + heartRand() * 0.42;
    hx = Math.cos(t) * r * HEART_SCALE;
    hy = Math.sin(t) * r * HEART_SCALE * 0.92;
    hz = (heartRand() - 0.5) * 1.1;
  }

  const origin = BURST_ORIGINS[i % BURST_ORIGINS.length];
  hOrigin[i * 3] = origin.x + (heartRand() - 0.5) * 0.18;
  hOrigin[i * 3 + 1] = origin.y + (heartRand() - 0.5) * 0.18;
  hOrigin[i * 3 + 2] = origin.z + (heartRand() - 0.5) * 0.18;

  const azimuth = heartRand() * TAU;
  const elevation = (heartRand() - 0.35) * Math.PI * 0.85;
  const speed = 0.8 + Math.pow(heartRand(), 0.65) * 2.6;
  hBurst[i * 3] = Math.cos(azimuth) * Math.cos(elevation) * speed;
  hBurst[i * 3 + 1] = Math.sin(elevation) * speed + 0.65;
  hBurst[i * 3 + 2] = Math.sin(azimuth) * Math.cos(elevation) * speed * 0.55;

  hTarget[i * 3] = HEART_CENTER.x + hx;
  hTarget[i * 3 + 1] = HEART_CENTER.y + hy;
  hTarget[i * 3 + 2] = HEART_CENTER.z + hz;

  hMeta[i * 4] = heartRand();                                       // phase
  hMeta[i * 4 + 1] = kind === 3 ? 0.22 + heartRand() * 0.14
    : kind === 0 ? 0.10 + heartRand() * 0.08
    : kind === 1 ? 0.070 + heartRand() * 0.075
    : 0.060 + heartRand() * 0.070;
  hMeta[i * 4 + 2] = kind;
  hMeta[i * 4 + 3] = (i % BURST_ORIGINS.length) * 0.032 + heartRand() * 0.085; // staggered bursts
  hTint[i] = heartRand();
}

const heartGeo = new THREE.BufferGeometry();
heartGeo.setAttribute('position', new THREE.BufferAttribute(hTarget, 3));
heartGeo.setAttribute('aOrigin', new THREE.BufferAttribute(hOrigin, 3));
heartGeo.setAttribute('aBurst', new THREE.BufferAttribute(hBurst, 3));
heartGeo.setAttribute('aTarget', new THREE.BufferAttribute(hTarget, 3));
heartGeo.setAttribute('aMeta', new THREE.BufferAttribute(hMeta, 4));
heartGeo.setAttribute('aTint', new THREE.BufferAttribute(hTint, 1));
heartGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 12);

const heartMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uActive: { value: 0 },
    uPulse: { value: 0 },
    uPixelRatio: { value: pixelRatio },
    uHeartCenter: { value: HEART_CENTER },
  },
  vertexShader: /* glsl */ `
    attribute vec3 aOrigin;
    attribute vec3 aBurst;
    attribute vec3 aTarget;
    attribute vec4 aMeta; // phase, size, kind, delay
    attribute float aTint;
    uniform float uTime;
    uniform float uProgress;
    uniform float uActive;
    uniform float uPulse;
    uniform float uPixelRatio;
    uniform vec3 uHeartCenter;
    varying float vAlpha;
    varying float vTint;
    varying float vKind;

    void main() {
      float phase = aMeta.x;
      float size = aMeta.y;
      float kind = aMeta.z;
      float delay = aMeta.w;
      vTint = aTint;
      vKind = kind;

      float t = clamp((uProgress - delay) / max(0.001, 1.0 - delay), 0.0, 1.0);

      // Stage 1: explosive fireworks burst with gentle gravity
      float bt = min(t / 0.44, 1.0);
      vec3 burstPos = aOrigin + aBurst * bt * (1.12 - 0.24 * bt)
        + vec3(0.0, -0.72 * bt * bt, 0.0);

      // Stage 2: magical gather & swirl into the blue heart
      float gt = smoothstep(0.22, 0.86, t);
      float formed = smoothstep(0.74, 1.0, t);
      vec3 rel = aTarget - uHeartCenter;
      float heartbeat = formed * pow(max(0.0, sin(uTime * 2.6)), 10.0);
      float breathe = 1.0 + formed * (0.018 * sin(uTime * 2.0) + heartbeat * 0.038) + uPulse * 0.05;
      float ang = (1.0 - gt) * (1.1 + phase * 1.6) * (phase > 0.5 ? 1.0 : -1.0);
      float ca = cos(ang), sa = sin(ang);
      vec3 swirl = uHeartCenter + vec3(ca * rel.x - sa * rel.y, sa * rel.x + ca * rel.y, rel.z) * breathe;
      swirl += vec3(
        sin(uTime * 2.1 + phase * 41.0),
        cos(uTime * 1.8 + phase * 33.0),
        sin(uTime * 1.4 + phase * 27.0)
      ) * (1.0 - gt) * 0.24;

      // small sparkles keep orbiting gently once the heart is formed
      if (kind > 1.5) {
        float a = uTime * (0.22 + phase * 0.25) + phase * 6.2831;
        swirl += vec3(cos(a), sin(a * 1.3), sin(a * 0.7)) * (0.08 + 0.10 * phase) * formed;
      }

      vec3 p = mix(burstPos, swirl, gt);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;

      float twinkle = 0.55 + 0.45 * sin(uTime * (2.2 + phase * 4.0) + phase * 50.0);
      gl_PointSize = clamp(size * uPixelRatio * (195.0 / max(1.0, -mv.z)) * (0.85 + 0.35 * twinkle), 1.0, 26.0);

      float burstFlash = smoothstep(0.0, 0.05, bt) * (1.0 - 0.35 * bt);
      float heartGlow = (kind < 0.5 ? 2.4 : kind < 1.5 ? 0.72 : kind < 2.5 ? 1.05 : 0.52)
        * twinkle * (1.0 + heartbeat * 0.40);
      if (kind > 2.5) heartGlow = 0.52 * (0.7 + 0.3 * twinkle) * (1.0 + heartbeat * 0.30);
      vAlpha = uActive * mix(burstFlash * 1.15, heartGlow, gt);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vAlpha;
    varying float vTint;
    varying float vKind;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float glow = exp(-d * d * 14.0);
      float core = smoothstep(0.18, 0.02, d);
      vec3 electricBlue = vec3(0.06, 0.40, 1.0);
      vec3 softCyan = vec3(0.30, 0.88, 1.0);
      vec3 iceWhite = vec3(0.84, 0.97, 1.0);
      vec3 col = mix(electricBlue, softCyan, vTint);
      col = mix(col, iceWhite, core * (0.55 + 0.25 * vTint));
      float a = vKind > 2.5
        ? (glow * 0.42) * vAlpha
        : (glow * 0.68 + core * 1.0) * vAlpha;
      if (a < 0.008) discard;
      gl_FragColor = vec4(col * (1.75 + core * 1.20), a);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const blueHeart = new THREE.Points(heartGeo, heartMat);
blueHeart.frustumCulled = false;
scene.add(blueHeart);

/* ---------- animation timeline (GSAP) ---------- */
const gsap = window.gsap;
gsap.ticker.lagSmoothing(0);
const state = {
  ribbonWrap: 0,
  ribbonOpacity: 0,
  bowScale: 0,
  tagOpacity: 0,
  ambient: 0,
  falling: 0,
  pulse: 0,
  burst: 0,
  bloomStrength: 0.50,
  heartActive: 0,
  heartProgress: 0,
};
const dummy = new THREE.Object3D();
let tl = null;
let finished = false;

function applyState() {
  roseStates.forEach((r) => {
    r.shared.uReveal.value = r.reveal;
    r.shared.uBloom.value = r.bloom;
    r.shared.uPulse.value = state.pulse;
    r.holder.scale.setScalar(r.cfg.scale * (0.12 + 0.88 * r.reveal));
    r.calyx.material.opacity = r.stem * 0.92;
    r.stemGroup.userData.stemDotsMat.uniforms.uReveal.value = r.stem;
    r.stemGroup.position.y = (1 - r.stem) * -0.14;
  });

  stemMat.opacity = Math.max(...roseStates.map((r) => r.stem));
  leafMat.opacity = Math.max(...roseStates.map((r) => r.stem)) * 0.98;
  leafEdgeMat.opacity = Math.max(...roseStates.map((r) => r.stem)) * 0.42;

  ribbonMat.opacity = state.ribbonOpacity;
  ribbonEdgeMat.opacity = state.ribbonOpacity * 0.55;
  ribbonDotsMat.uniforms.uReveal.value = state.ribbonOpacity;
  wrapMesh.geometry.setDrawRange(0, Math.floor(wrapResult.totalIndices * state.ribbonWrap / 6) * 6);
  wrapEdge.visible = state.ribbonWrap > 0.88;
  bowGroup.scale.setScalar(0.001 + state.bowScale * 0.999);
  bowGroup.visible = state.bowScale > 0.001;
  tagMat.opacity = state.tagOpacity;
  stringMat.opacity = state.tagOpacity * 0.9;

  ambientDotSys.mat.uniforms.uIntensity.value = state.ambient * 0.55;
  ambientGlyphSys.mat.uniforms.uIntensity.value = state.ambient * 0.36;
  fallMat.opacity = state.falling * 0.74;
  burstMat.uniforms.uProgress.value = state.burst;
  heartMat.uniforms.uActive.value = state.heartActive;
  heartMat.uniforms.uProgress.value = state.heartProgress;
  heartMat.uniforms.uPulse.value = state.pulse;
  bloomPass.strength = state.bloomStrength + state.pulse * 0.28;
}

function resetState() {
  if (tl) tl.kill();
  finished = false;
  topCopy.classList.remove('is-visible');
  bottomCopy.classList.remove('is-visible');
  hint.classList.remove('is-visible');
  replayBtn.classList.remove('is-visible');
  bottomCopy.classList.remove('is-faded');
  finale.classList.remove('is-visible');

  roseStates.forEach((r) => {
    r.reveal = 0;
    r.bloom = 0;
    r.stem = 0;
    r.shared.uPulse.value = 0;
  });
  Object.assign(state, {
    ribbonWrap: 0,
    ribbonOpacity: 0,
    bowScale: 0,
    tagOpacity: 0,
    ambient: 0.15,
    falling: 0,
    pulse: 0,
    burst: 0,
    bloomStrength: 0.50,
    heartActive: 0,
    heartProgress: 0,
  });
  userAutoDelay = 0;
  applyState();
}

function buildTimeline() {
  tl = gsap.timeline({ paused: true, onComplete: () => { finished = true; } });

  tl.to(topCopy, { duration: 0.01, onStart: () => topCopy.classList.add('is-visible') }, 0.25);
  tl.to(state, { ambient: 0.55, duration: 3.0, ease: 'sine.out' }, 0.2);

  roseStates.forEach((r, i) => {
    const t = r.cfg.start;
    tl.to(r, { reveal: 1, duration: 1.85, ease: 'power2.out' }, t);
    tl.to(r, { bloom: 1, duration: 2.75, ease: 'power2.inOut' }, t + 0.12);
    tl.to(r, { stem: 1, duration: 1.6, ease: 'power2.out' }, t + 0.15);
    if (i > 0) {
      tl.to(state, { pulse: 0.22, duration: 0.28, ease: 'sine.out' }, t + 0.35);
      tl.to(state, { pulse: 0, duration: 0.75, ease: 'sine.inOut' }, t + 0.63);
    }
  });

  tl.to(state, { ribbonWrap: 1, ribbonOpacity: 1, duration: 1.9, ease: 'power2.inOut' }, 8.55);
  tl.to(state, { bowScale: 1, duration: 1.05, ease: 'back.out(1.4)' }, 9.65);
  tl.to(state, { tagOpacity: 1, duration: 1.1, ease: 'sine.out' }, 10.25);
  tl.to(state, { falling: 1, ambient: 1, duration: 2.3, ease: 'sine.out' }, 9.9);
  tl.to(state, { bloomStrength: 0.55, duration: 2.0, ease: 'sine.inOut' }, 10.0);
  tl.call(() => {
    bottomCopy.classList.add('is-visible');
    hint.classList.add('is-visible');
  }, null, 11.8);

  /* Sound cues tied to the visual timeline:
     - 9 roses open at 0.35, 2.65, 3.35, 4.05, 4.75, 5.45, 6.15, 6.85, 7.55;
       each bloom takes 2.75s, so the full blooming sequence runs 0.35–10.30s.
       The single bloom WAV is stretched (6.5s / 10.05s ≈ 0.647) to start on
       rose 1 and fade out right as rose 9 finishes opening — no repeats,
       no overlapping playback.
     - Blue particles flash/burst as heartProgress rises (~12.35s), gather
       ~14–16.5s and finish forming the heart at 18.1s. The fireworks cue
       starts on that visible burst and stretches to ~18.6s. */
  tl.call(() => { playCue('bloom'); }, null, 0.35);
  tl.call(() => { stopAllSounds(); playCue('fireworks'); }, null, 12.35);
  tl.to(state, { heartActive: 1, duration: 0.01 }, 12.0);
  tl.to(state, { heartProgress: 1, duration: 6.1, ease: 'power1.inOut' }, 12.0);
  tl.to(state, { bloomStrength: 0.66, duration: 3.0, ease: 'sine.inOut' }, 12.3);

  /* Final Arabic message, handwritten signature and replay once the heart forms */
  tl.call(() => {
    bottomCopy.classList.add('is-faded');
    finale.classList.add('is-visible');
    hint.classList.remove('is-visible');
  }, null, 16.0);
  tl.call(() => {
    replayBtn.classList.add('is-visible');
  }, null, 18.4);

  return tl;
}

/* ---------- interaction: drag to rotate, click to shimmer ---------- */
let targetYaw = 0;
let currentYaw = 0;
let autoYaw = 0;
let targetPitch = -0.04;
let currentPitch = -0.04;
let userAutoDelay = 0;
let dragging = false;
let pointerMoved = 0;
let lastX = 0, lastY = 0;
let activePointer = null;

canvas.addEventListener('pointerdown', (e) => {
  if (activePointer !== null) return;
  activePointer = e.pointerId;
  dragging = true;
  pointerMoved = 0;
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.classList.add('is-dragging');
  try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragging || e.pointerId !== activePointer) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  pointerMoved += Math.abs(dx) + Math.abs(dy);
  targetYaw += dx * 0.0068;
  targetPitch = clamp(targetPitch + dy * 0.0042, -0.42, 0.48);
  userAutoDelay = 1.6;
});

function endPointer(e, allowClick) {
  if (e.pointerId !== activePointer) return;
  activePointer = null;
  dragging = false;
  canvas.classList.remove('is-dragging');
  try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  if (allowClick && pointerMoved < 8) triggerShimmer();
  userAutoDelay = 1.1;
}
canvas.addEventListener('pointerup', (e) => endPointer(e, true));
canvas.addEventListener('pointercancel', (e) => endPointer(e, false));

function triggerShimmer() {
  gsap.killTweensOf(state, 'pulse,burst');
  gsap.fromTo(state, { pulse: 0.95 }, { pulse: 0, duration: 1.2, ease: 'power2.out' });
  gsap.fromTo(state, { burst: 0 }, { burst: 1, duration: 1.35, ease: 'power1.out' });
}

/* ---------- sound (local WAVs, sample-accurate Web Audio, replay-safe) ---------- */
const AudioCtx = window.AudioContext || window.webkitAudioContext;
const SOUND_CUES = {
  // 6.5s WAV stretched to 10.05s: rose 1 (0.35s) through rose 9 bloom end (10.30s).
  bloom: { url: './bloom.wav', volume: 0.26, rate: 6.5 / 10.05 },
  // 5.5s WAV stretched to 6.25s: visible burst (12.35s) through heart formation (18.1s).
  fireworks: { url: './fireworks.wav', volume: 0.30, rate: 0.88 },
};
let audioCtx = null;
let masterGain = null;
let soundBuffers = {};
let activeSources = [];
let soundMuted = false;

async function loadSounds() {
  if (!AudioCtx) return;
  try {
    audioCtx = new AudioCtx();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = soundMuted ? 0 : 1;
    masterGain.connect(audioCtx.destination);
    await Promise.all(Object.entries(SOUND_CUES).map(async ([name, cue]) => {
      const res = await fetch(cue.url);
      if (!res.ok) return;
      soundBuffers[name] = await audioCtx.decodeAudioData(await res.arrayBuffer());
    }));
  } catch { audioCtx = null; }
}
loadSounds();

function unlockAudio() {
  // Resume within the user's click gesture (desktop and mobile autoplay rules).
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}

function stopAllSounds() {
  activeSources.forEach((entry) => { try { entry.src.stop(); } catch { /* ignore */ } });
  activeSources = [];
}

function playCue(name) {
  if (soundMuted || !audioCtx || !soundBuffers[name]) return;
  unlockAudio();
  const cue = SOUND_CUES[name];
  const buf = soundBuffers[name];
  const src = audioCtx.createBufferSource();
  const gain = audioCtx.createGain();
  const now = audioCtx.currentTime;
  const dur = buf.duration / cue.rate;
  src.buffer = buf;
  src.playbackRate.value = cue.rate;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(cue.volume, now + 0.05);
  gain.gain.setValueAtTime(cue.volume, now + Math.max(0.06, dur - 0.6));
  gain.gain.linearRampToValueAtTime(0.0001, now + dur);
  src.connect(gain);
  gain.connect(masterGain);
  const entry = { src, gain };
  activeSources.push(entry);
  src.onended = () => {
    activeSources = activeSources.filter((e) => e !== entry);
    try { src.disconnect(); gain.disconnect(); } catch { /* ignore */ }
  };
  src.start(now);
}

function syncSoundToggle() {
  soundToggle.classList.toggle('is-muted', soundMuted);
  soundToggle.setAttribute('aria-pressed', soundMuted ? 'true' : 'false');
  soundToggle.setAttribute('aria-label', soundMuted ? 'Unmute sound' : 'Mute sound');
  soundToggle.setAttribute('title', soundMuted ? 'Unmute sound' : 'Mute sound');
}

soundToggle.addEventListener('click', () => {
  soundMuted = !soundMuted;
  syncSoundToggle();
  if (masterGain && audioCtx) {
    masterGain.gain.setTargetAtTime(soundMuted ? 0 : 1, audioCtx.currentTime, 0.02);
  }
  if (soundMuted) stopAllSounds();
});
syncSoundToggle();
soundToggle.classList.add('is-visible');

let experienceStarted = false;

function startExperience() {
  if (experienceStarted) return;
  experienceStarted = true;
  unlockAudio();
  opening.classList.add('is-hidden');
  loading.classList.add('is-done');
  stopAllSounds();
  resetState();
  tl = buildTimeline();
  tl.play(0);
}

openGiftBtn.addEventListener('click', startExperience);

replayBtn.addEventListener('click', () => {
  stopAllSounds();
  resetState();
  gsap.to(bouquet.rotation, { y: 0, x: -0.04, z: 0, duration: 0.8, ease: 'power2.out' });
  targetYaw = 0;
  currentYaw = 0;
  autoYaw = 0;
  targetPitch = -0.04;
  currentPitch = -0.04;
  experienceStarted = false;
  loading.classList.add('is-done');
  opening.classList.remove('is-hidden');
  tl = buildTimeline(); // paused until "Open your gift" is clicked again
});

/* ---------- resize ---------- */
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
  updateCameraFraming();
}
window.addEventListener('resize', onResize);

/* ---------- main loop ---------- */
const clock = new THREE.Clock();
let elapsed = 0;

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  /* auto-rotation with gentle resume after user interaction */
  if (!dragging) {
    userAutoDelay = Math.max(0, userAutoDelay - dt);
    const speed = 0.055 * smoothstep(0, 1.2, 1.2 - userAutoDelay);
    autoYaw += dt * speed;
  }
  currentYaw += (targetYaw - currentYaw) * Math.min(1, dt * 6.5);
  currentPitch += (targetPitch - currentPitch) * Math.min(1, dt * 6.0);
  bouquet.rotation.y = currentYaw + autoYaw + Math.sin(elapsed * 0.22) * 0.04;
  bouquet.rotation.x = currentPitch + Math.sin(elapsed * 0.31) * 0.018;
  bouquet.rotation.z = Math.sin(elapsed * 0.19) * 0.016;
  bouquet.position.y = Math.sin(elapsed * 0.45) * 0.045;

  /* subtle cinematic camera drift */
  const camX = Math.sin(elapsed * 0.17) * 0.28;
  const camY = 0.52 + Math.sin(elapsed * 0.24) * 0.10;
  const camZ = cameraBaseZ + Math.sin(elapsed * 0.13) * 0.20;
  camera.position.set(camX, camY, camZ);
  camera.lookAt(0, cameraTargetY + Math.sin(elapsed * 0.21) * 0.03, 0);

  /* shader time uniforms */
  roseStates.forEach((r) => {
    r.shared.uTime.value = elapsed;
    r.stemGroup.userData.stemDotsMat.uniforms.uTime.value = elapsed;
  });
  ribbonDotsMat.uniforms.uTime.value = elapsed;
  ambientDotSys.mat.uniforms.uTime.value = elapsed;
  ambientGlyphSys.mat.uniforms.uTime.value = elapsed;
  ambientDotSys.mat.uniforms.uPulse.value = state.pulse;
  ambientGlyphSys.mat.uniforms.uPulse.value = state.pulse;
  heartMat.uniforms.uTime.value = elapsed;

  /* gentle pendulum sway on the hanging gift tag */
  tagGroup.rotation.z = -0.10 + Math.sin(elapsed * 0.85) * 0.045;

  /* leaf flutter */
  bouquet.traverse((obj) => {
    if (obj.userData && obj.userData.baseRotX !== undefined) {
      obj.rotation.x = obj.userData.baseRotX + Math.sin(elapsed * 0.85 + obj.userData.phase) * 0.045;
    }
  });

  /* falling petals */
  if (state.falling > 0.001) {
    for (let i = 0; i < FALL_N; i++) {
      const f = fallData[i];
      const y = ((f.y - elapsed * f.speed + 3.2) % 6.4 + 6.4) % 6.4 - 3.2;
      const a = f.angle + elapsed * 0.12;
      const r = f.radius + Math.sin(elapsed * 0.7 + f.phase) * 0.18;
      dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r - 0.25);
      dummy.rotation.set(
        f.phase + elapsed * f.spinX,
        f.phase * 1.3 + elapsed * f.spinY,
        elapsed * f.spinZ
      );
      const sc = f.scale * state.falling;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      fallingPetals.setMatrixAt(i, dummy.matrix);
    }
    fallingPetals.instanceMatrix.needsUpdate = true;
  }

  /* apply GSAP-driven reveal / bloom / ribbon / particle state */
  applyState();

  /* subtle halo pulse on click */
  halo.material.opacity = 0.40 + state.pulse * 0.20 + Math.sin(elapsed * 0.5) * 0.04;

  composer.render();
}

/* ---------- boot ---------- */
resetState();
applyState();
buildTimeline(); // paused: the opening screen starts the bouquet
requestAnimationFrame(tick);
requestAnimationFrame(() => {
  loading.classList.add('is-done');
});

/* expose tiny debug hook for automated verification */
window.__bouquet = {
  state, roseStates, bloomPass, halo, bouquet,
  get timeline() { return tl; },
  start: startExperience,
  replay: () => replayBtn.click(),
  triggerShimmer,
};
