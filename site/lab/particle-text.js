/**
 * PARTICLE TEXT + WAVE
 * 16,000 particles spring together into words; the cursor scatters them.
 * Below, 276 hairlines form a slow wave.
 * Framework free ES module. Needs three@0.180.
 *
 *   import { createParticleText } from "./particle-text.js";
 *   const fx = createParticleText(element, { lines: ["LET'S BUILD", "INTELLIGENCE."] });
 *   fx.replay(); fx.setProgress(0.5); fx.setColors({...}); fx.destroy();
 *
 * `element` must have a size. The canvas fills it. Load your web font first
 * (CSS @font-face is enough): the module waits for it before sampling.
 */
import * as THREE from "three";

const DEFAULTS = {
  lines: ["LET'S BUILD", "INTELLIGENCE."],
  /** used when the element is portrait */
  tallLines: ["LET'S", "BUILD", "INTELLI-", "GENCE."],
  fontFamily: "Geist, 'Helvetica Neue', Arial, sans-serif",
  fontWeight: 800,
  colors: { bg: "#F5F4EF", ink: "#111111", accent: "#FF4D12" },
  /** particle count. Default: 16000, or 6500 on touch and small screens */
  count: null,
  /** share of particles in the accent colour */
  accentShare: 0.035,
  size: 3.0,
  wave: true,
  /** "auto" plays when scrolled into view. "manual" waits for setProgress(0..1), e.g. from ScrollTrigger */
  play: "auto",
  duration: 1.1,
  reducedMotion: typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
};
const VIEW_H = 7.5; // world units visible vertically: camera at z = 14, fov 30

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rgb = (hex, out = new THREE.Vector3()) => {
  const n = parseInt(hex.slice(1), 16);
  return out.set((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/* ------------------------------------------------------------ particle text */
/** Draws the words on a hidden canvas and gives every particle a random filled pixel. */
function textTargets(n, aspect, opt) {
  const compact = opt.compact?.() ?? false;
  const w = VIEW_H * aspect, tall = compact || aspect < 0.95, lines = tall ? opt.tallLines : opt.lines, rand = seeded(5);
  const c = document.createElement("canvas"), size = 200, font = `${opt.fontWeight} ${size}px ${opt.fontFamily}`;
  let g = c.getContext("2d", { willReadFrequently: true });
  const style = () => { g.font = font; g.textBaseline = "alphabetic"; g.letterSpacing = "-8px"; };
  style();
  const widest = Math.max(1, ...lines.map((l) => g.measureText(l).width));
  c.width = Math.max(1800, Math.ceil(widest) + 40);
  c.height = Math.round(size * 0.86 * lines.length + 40);
  style(); // resizing a canvas clears its state
  lines.forEach((l, i) => g.fillText(l, 10, size * 0.78 + i * size * 0.86));
  const px = g.getImageData(0, 0, c.width, c.height).data, spots = [];
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (px[(y * c.width + x) * 4 + 3] > 128) spots.push(x, y);
  let centerX = widest / 2;
  let scale = Math.min((w * 0.88) / widest, (VIEW_H * (tall ? 0.5 : 0.56)) / c.height), top = tall ? 3.1 : 2.95;
  if (compact && spots.length) {
    let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
    for (let i = 0; i < spots.length; i += 2) { minX = Math.min(minX, spots[i]); maxX = Math.max(maxX, spots[i]); minY = Math.min(minY, spots[i+1]); maxY = Math.max(maxY, spots[i+1]); }
    // Use more vertical room in the independent mobile art area and align
    // the bottom of the last line near the email, with a small safe inset.
    centerX = (minX + maxX + 2) / 2;
    scale = Math.min((w * 0.88) / Math.max(1, maxX - minX + 2), VIEW_H * 0.90 / Math.max(1, maxY - minY + 2));
    top = (maxY + 2) * scale - VIEW_H * 0.45;
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n && spots.length; i++) {
    const k = Math.floor(rand() * (spots.length / 2)) * 2;
    out.set([(spots[k] - centerX + rand() * 2) * scale, top - (spots[k + 1] + rand() * 2) * scale, (rand() - 0.5) * 0.05], i * 3);
  }
  return out;
}

function makeParticles(N, C, opt) {
  const rand = seeded(19), pos = new Float32Array(N * 3), geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(N).map(() => rand()), 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...C, uSize: { value: opt.size }, uDpr: { value: 1 }, uOpacity: { value: 0 }, uHot: { value: opt.accentShare } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
uniform float uDpr, uSize;
attribute float aSeed;
varying float vSeed;
void main() {
  vSeed = aSeed;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uDpr * (0.7 + 0.6 * aSeed) * (14.0 / -mv.z);
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uInk, uAcc;
uniform float uOpacity, uHot;
varying float vSeed;
void main() {
  float a = smoothstep(0.5, 0.36, length(gl_PointCoord - 0.5)) * uOpacity;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uInk, uAcc, step(1.0 - uHot, vSeed)), a);
}`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.renderOrder = 3;
  return { points, pos, mat };
}

/* --------------------------------------------------------------------- wave */
const DISC = 3.2, LINES = 276, POINTS = 129;
//             cx     cz     s     amp   phase
const HILLS = [
  [-1.25, -0.6, 0.62, 1.75, 0.0], [1.25, 0.85, 0.7, 1.25, 1.7], [0.45, -1.75, 0.5, 1.05, 3.1], [-0.5, 1.35, 0.72, -1.05, 4.4],
  [1.75, -0.95, 0.62, -0.85, 5.2], [-2.1, 1.0, 0.55, 0.75, 2.4], [0.25, 0.05, 0.5, -0.95, 0.9],
];
const f = (n) => n.toFixed(4);
function makeWave(C) {
  const geo = new THREE.InstancedBufferGeometry(), rand = seeded(7), id = new Float32Array(LINES * 2);
  geo.instanceCount = LINES;
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3));
  geo.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(POINTS).map((_, i) => i / (POINTS - 1)), 1));
  for (let i = 0; i < LINES; i++) id.set([(i / (LINES - 1)) * 2 - 1, rand()], i * 2);
  geo.setAttribute("aId", new THREE.InstancedBufferAttribute(id, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...C, uTime: { value: 0 }, uProgress: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
uniform float uTime, uProgress;
attribute float aT;
attribute vec2 aId; // position in the stack (-1..1), random
varying float vAlpha, vDepth;
float height(vec2 p, float t) {
  float h = 0.06 * sin(2.1 * p.x + 0.3 * t) * cos(1.7 * p.y);
${HILLS.map(([cx, cz, s, a, p]) => `  { vec2 d = p - vec2(${f(cx)}, ${f(cz)}); h += ${f(a)} * (1.0 + 0.14 * sin(0.4 * t + ${f(p)})) * exp(-dot(d, d) / ${f(2 * s * s)}); }`).join("\n")}
  return h;
}
void main() {
  float u = aT * 2.0 - 1.0;
  // resting shape: a section through a hilly disc, flattened and stretched
  float z = aId.x * ${DISC.toFixed(2)}, x = u * sqrt(max(0.0, ${(DISC * DISC).toFixed(3)} - z * z));
  vec3 rest = vec3(x * 2.4, height(vec2(x, z), uTime) * 0.14 - 1.35, z * 1.5);
  vec3 from = vec3(u * 9.0, aId.x * 4.6, -1.0);
  // lines arrive one after another, not all at once
  float e = smoothstep(0.0, 1.0, clamp(uProgress * 1.7 - (aId.x * 0.5 + 0.5) * 0.45 - aId.y * 0.25, 0.0, 1.0));
  vec3 p = mix(from, rest, e);
  float mid = sin(e * 3.14159);
  p.y += mid * sin(aT * 6.0 + aId.y * 40.0) * 0.35;
  p.z += mid * cos(aT * 5.0 + aId.y * 23.0) * 0.5;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vDepth = -mv.z; vAlpha = 0.2 * e;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uInk;
varying float vAlpha, vDepth;
void main() { gl_FragColor = vec4(uInk, vAlpha * mix(1.0, 0.28, smoothstep(11.5, 18.5, vDepth))); }`,
  });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false; line.renderOrder = 2;
  return { line, mat };
}

/* --------------------------------------------------------------------- main */
export function createParticleText(element, options = {}) {
  const opt = { ...DEFAULTS, ...options, colors: { ...DEFAULTS.colors, ...options.colors } };
  const N = opt.count ?? (matchMedia("(pointer: coarse)").matches || innerWidth < 760 ? 6500 : 16000);
  const C = { uInk: { value: rgb(opt.colors.ink) }, uAcc: { value: rgb(opt.colors.accent) } };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  const dpr = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(dpr); renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", display: "block", pointerEvents: "none" });
  if (getComputedStyle(element).position === "static") element.style.position = "relative";
  element.prepend(canvas);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.5, 60);
  camera.position.z = 14;
  const { points, pos, mat } = makeParticles(N, C, opt), wave = opt.wave ? makeWave(C) : null;
  points.material.uniforms.uDpr.value = dpr;
  scene.add(points); if (wave) scene.add(wave.line);

  const rand = seeded(23), k = new Float32Array(N).map(() => 20 + rand() * 24), vel = new Float32Array(N * 3), cloud = new Float32Array(N * 3);
  let text = cloud, builtAspect = 0, goal = 0, progress = 0, ready = false, dead = false, time = 0;

  const ptr = { x: 0, y: 0, vx: 0, vy: 0, lx: 0, ly: 0, lt: 0, on: false };
  const move = (e) => {
    const r = canvas.getBoundingClientRect(), now = performance.now(), dt = Math.max(1, now - ptr.lt) / 1000, q = Math.min(1, dt * 30);
    ptr.vx += ((e.clientX - ptr.lx) / dt - ptr.vx) * q; ptr.vy += ((e.clientY - ptr.ly) / dt - ptr.vy) * q;
    ptr.lx = e.clientX; ptr.ly = e.clientY; ptr.lt = now;
    const half = Math.tan(Math.PI / 12) * 14; // pointer to world coordinates on the text plane
    ptr.x = (((e.clientX - r.left) / r.width) * 2 - 1) * half * camera.aspect;
    ptr.y = -(((e.clientY - r.top) / r.height) * 2 - 1) * half;
    ptr.on = !e.target.closest?.("a,button,input,select,textarea,label");
  };
  const off = () => { ptr.on = false; };
  const lift = (e) => { if (e.pointerType === "touch") off(); };
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerdown", move, { passive: true });
  window.addEventListener("pointerup", lift); window.addEventListener("pointercancel", lift);
  document.documentElement.addEventListener("pointerleave", off);

  /** One step of F = -kx - cv for every particle, plus repulsion from the pointer. */
  const H = 1 / 60;
  function integrate(push) {
    const g = progress;
    for (let i = 0, j = 0; i < N; i++, j += 3) {
      const c = 2 * Math.sqrt(k[i]) * 0.68, K = k[i];
      let ax = K * (cloud[j] + (text[j] - cloud[j]) * g - pos[j]) - c * vel[j];
      let ay = K * (cloud[j + 1] + (text[j + 1] - cloud[j + 1]) * g - pos[j + 1]) - c * vel[j + 1];
      const az = K * (cloud[j + 2] + (text[j + 2] - cloud[j + 2]) * g - pos[j + 2]) - c * vel[j + 2];
      if (push > 0) {
        const dx = pos[j] - ptr.x, dy = pos[j + 1] - ptr.y, r2 = dx * dx + dy * dy;
        if (r2 < 1.1) { const m = (push * (1.1 - r2)) / (Math.sqrt(r2) + 0.08); ax += dx * m; ay += dy * m; }
      }
      vel[j] += ax * H; vel[j + 1] += ay * H; vel[j + 2] += az * H;
      pos[j] += vel[j] * H; pos[j + 1] += vel[j + 1] * H; pos[j + 2] += vel[j + 2] * H;
    }
  }

  let frame = 0, last = 0, visible = false, acc = 0;
  const loop = (now) => {
    frame = visible ? requestAnimationFrame(loop) : 0;
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
    last = now;
    const d = Math.exp(-9 * dt); ptr.vx *= d; ptr.vy *= d;
    if (ready) {
      if (opt.reducedMotion) progress = goal;
      else if (opt.play === "auto") progress = Math.min(goal, progress + dt / opt.duration);
      else progress += (goal - progress) * (1 - Math.exp(-7 * dt));
    }
    if (!opt.reducedMotion) time += dt;
    const near = Math.max(0, 1 - (1 - progress) * 3), push = near && ptr.on ? near * (75 + Math.min(260, Math.hypot(ptr.vx, ptr.vy) * 0.13)) : 0;
    acc = Math.min(acc + dt, H * 6);
    while (acc >= H) { integrate(push); acc -= H; }
    points.geometry.getAttribute("position").needsUpdate = true;
    mat.uniforms.uOpacity.value = Math.min(1, progress * 1.6);
    if (wave) { wave.mat.uniforms.uTime.value = time; wave.mat.uniforms.uProgress.value = progress; }
    renderer.render(scene, camera);
  };

  const layout = () => {
    if (dead) return;
    const a = (builtAspect = camera.aspect), r = seeded(29);
    for (let i = 0; i < N; i++) cloud.set([(r() - 0.5) * VIEW_H * a * 1.5, (r() - 0.5) * 10, (r() - 0.5) * 5], i * 3);
    text = textTargets(N, a, opt);
    if (!ready || opt.reducedMotion) { pos.set(opt.reducedMotion ? text : cloud); vel.fill(0); }
    if (wave) wave.line.visible = a >= 0.95 && !(opt.compact?.() ?? false); // no room for it on portrait screens
  };
  let timer = 0;
  const resize = () => {
    const w = element.clientWidth || 1, h = element.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    mat.uniforms.uSize.value = opt.size * Math.min(1.7, Math.max(0.9, h / 880));
    if (ready && Math.abs(camera.aspect - builtAspect) > 0.01) { clearTimeout(timer); timer = setTimeout(layout, 120); }
    renderer.render(scene, camera);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(element); resize();
  document.fonts.load(`${opt.fontWeight} 200px ${opt.fontFamily}`, opt.lines.join("")).catch(() => {}).then(() => { layout(); ready = !dead; });

  const seen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !frame) { last = performance.now(); frame = requestAnimationFrame(loop); }
    if (opt.play === "auto" && e.intersectionRatio > 0.35) goal = 1;
  }, { threshold: [0, 0.36] });
  seen.observe(element);

  return {
    /** 0 = cloud, 1 = words. For scroll-driven use with play: "manual". */
    setProgress(p) { goal = Math.min(1, Math.max(0, p)); },
    replay() { progress = 0; goal = 1; },
    setColors(c) { if (c.ink) rgb(c.ink, C.uInk.value); if (c.accent) rgb(c.accent, C.uAcc.value); },
    destroy() {
      dead = true; visible = false; cancelAnimationFrame(frame); clearTimeout(timer); seen.disconnect(); ro.disconnect();
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerdown", move);
      window.removeEventListener("pointerup", lift); window.removeEventListener("pointercancel", lift);
      document.documentElement.removeEventListener("pointerleave", off);
      points.geometry.dispose(); mat.dispose(); wave?.line.geometry.dispose(); wave?.mat.dispose();
      renderer.dispose(); canvas.remove();
    },
  };
}
