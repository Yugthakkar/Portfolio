/**
 * PHYSICS BOX
 * Extruded 3D words as rigid bodies in a wireframe box. Drag, throw, stack, shake.
 * Framework free ES module. Needs three@0.180 and @dimforge/rapier3d-compat@0.21.
 *
 *   import { createPhysicsBox } from "./physics-box.js";
 *   const box = createPhysicsBox(element, { words: ["Python", "Docker"] });
 *   box.setGravity("moon"); box.shake(); box.reset(); box.setColors({...}); box.destroy();
 *
 * `element` must have a size. The canvas fills it.
 */
import * as THREE from "three";
import { FontLoader } from "three/addons/loaders/FontLoader.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";

export const GRAVITY = { earth: -9.81, moon: -1.62, zero: 0, reverse: 9.81 };

const DEFAULTS = {
  words: ["Python", "PyTorch", "Transformers", "NumPy", "FastAPI", "Docker", "Git", "SQL", "LLMs", "AI Agents"],
  /** relative size of each word, repeated if there are more words */
  sizes: [0.72, 0.92, 0.56, 0.7, 0.66, 0.78, 1.1, 1.0, 0.9, 0.68],
  colors: { bg: "#F5F4EF", ink: "#111111", accent: "#FF4D12" },
  gravity: "earth",
  /** three.js typeface JSON: a URL, or the parsed object */
  font: new URL("./geist-bold.typeface.json", import.meta.url).href,
  /** box size in world units. The view is 7.5 units tall. `tall` is used on portrait screens */
  box: (aspect) => (aspect < 0.95
    ? { w: 7.5 * aspect * 0.92, h: 3.05, d: 0.9, y: 0.42 }
    : { w: Math.min(7.5 * aspect * 0.8, 10.5), h: 4.35, d: 1.7, y: -0.42 }),
  reducedMotion: typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
};

/* ---------------------------------------------------------------- helpers */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
function seeded(seed) { // mulberry32: the same starting layout for everyone
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function fixedStep(h, fn, maxSteps = 6) {
  let acc = 0;
  return (dt) => { acc = Math.min(acc + dt, h * maxSteps); while (acc >= h) { fn(h); acc -= h; } return acc / h; };
}
const rgb = (hex, out = new THREE.Vector3()) => { // display values, not linear: the shaders write sRGB directly
  const n = parseInt(hex.slice(1), 16);
  return out.set((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/* Rapier must be initialised once per page. A second init() swaps its memory
   under any existing world and crashes the tab. */
let rapier = null;
const loadRapier = () => (rapier ??= import("@dimforge/rapier3d-compat").then(async (m) => {
  const R = m.World ? m : m.default;
  await R.init();
  return R;
}).catch((e) => { rapier = null; throw e; }));

/* --------------------------------------------------------------- materials */
const COLORS = "uniform vec3 uBg, uInk, uAcc;";
const solid = (C) => new THREE.ShaderMaterial({
  uniforms: { ...C, uHover: { value: 0 } },
  polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  vertexShader: /* glsl */ `
attribute float aTone; // 0 paper side, 1 ink face
varying float vTone;
varying vec3 vN;
void main() {
  vTone = aTone;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragmentShader: /* glsl */ `${COLORS}
uniform float uHover;
varying float vTone;
varying vec3 vN;
void main() {
  float l = clamp(dot(normalize(vN), normalize(vec3(-0.4, 0.75, 0.55))) * 0.5 + 0.5, 0.0, 1.0);
  vec3 paper = mix(uBg, uInk, (1.0 - l) * 0.2);
  vec3 face = mix(uInk, uBg, 0.04 + (1.0 - l) * 0.24);
  vec3 col = vTone < 0.5 ? paper : face;
  gl_FragColor = vec4(mix(col, uAcc, uHover * (vTone < 0.5 ? 0.12 : 0.9)), 1.0);
}`,
});
const hairline = (C, opacity) => new THREE.ShaderMaterial({
  uniforms: { ...C, uOpacity: { value: opacity } }, transparent: true, depthWrite: false,
  vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `${COLORS} uniform float uOpacity; void main() { gl_FragColor = vec4(uInk, uOpacity); }`,
});
const gridMaterial = (C) => new THREE.ShaderMaterial({
  uniforms: C, transparent: true, depthWrite: false,
  vertexShader: "varying float vD; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vD = -p.z; gl_Position = projectionMatrix * p; }",
  fragmentShader: `${COLORS} varying float vD; void main() { gl_FragColor = vec4(uInk, 0.2 * mix(1.0, 0.28, smoothstep(11.5, 18.5, vD))); }`,
});

/** 276 lines: back wall and floor. Indices wrap at 172, so the first 104 are drawn twice and read darker. */
function gridGeometry(c) {
  const x = c.w / 2, y = c.h / 2, z = c.d / 2, nx = 60, ny = 34, nz = 18, p = [];
  for (let i = 0; i < 276; i++) {
    const k = i % (nx + ny + nz + nx);
    if (k < nx) { const u = -x + (2 * x * k) / (nx - 1); p.push(u, -y, -z, u, y, -z); }
    else if (k < nx + ny) { const v = -y + (2 * y * (k - nx)) / (ny - 1); p.push(-x, v, -z, x, v, -z); }
    else if (k < nx + ny + nz) { const w = -z + (2 * z * (k - nx - ny)) / (nz - 1); p.push(-x, -y, w, x, -y, w); }
    else { const u = -x + (2 * x * (k - nx - ny - nz)) / (nx - 1); p.push(u, -y, -z, u, -y, z); }
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
}

/* ------------------------------------------------------------------- main */
export function createPhysicsBox(element, options = {}) {
  const opt = { ...DEFAULTS, ...options, colors: { ...DEFAULTS.colors, ...options.colors } };
  const C = { uBg: { value: rgb(opt.colors.bg) }, uInk: { value: rgb(opt.colors.ink) }, uAcc: { value: rgb(opt.colors.accent) } };
  let gravity = opt.gravity, stage = null, dead = false;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", display: "block", touchAction: "pan-y" });
  if (getComputedStyle(element).position === "static") element.style.position = "relative";
  element.prepend(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 60);
  camera.position.z = 14; // 7.5 world units tall at z = 0

  /* pointer, tracked relative to the canvas */
  const ptr = { nx: 0, ny: 0, vx: 0, vy: 0, inside: false, touch: false, lx: 0, ly: 0, lt: 0 };
  let held = null;
  const track = (e) => {
    const r = canvas.getBoundingClientRect(), now = performance.now(), dt = Math.max(1, now - ptr.lt) / 1000, k = Math.min(1, dt * 30);
    ptr.nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    ptr.ny = -((e.clientY - r.top) / r.height) * 2 + 1;
    ptr.vx += ((e.clientX - ptr.lx) / dt - ptr.vx) * k;
    ptr.vy += ((e.clientY - ptr.ly) / dt - ptr.vy) * k;
    ptr.lx = e.clientX; ptr.ly = e.clientY; ptr.lt = now;
    ptr.touch = e.pointerType === "touch";
    ptr.inside = e.target === canvas;
  };
  const down = (e) => {
    if (e.button !== 0) return;
    track(e); ptr.vx = ptr.vy = 0;
    if (stage?.grab()) e.pointerType !== "touch" && e.preventDefault();
  };
  const up = () => { held = null; if (ptr.touch) ptr.inside = false; };
  const hold = (e) => { if (held) e.preventDefault(); }; // a held word wins over page scrolling
  canvas.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", track, { passive: true });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  canvas.addEventListener("touchstart", hold, { passive: false });
  canvas.addEventListener("touchmove", hold, { passive: false });

  function build(R, font) {
    const aspect = camera.aspect, tall = aspect < 0.95, c = opt.box(aspect);
    const X = c.w / 2, Y = c.h / 2, Z = c.d / 2;
    const group = new THREE.Group();
    group.position.y = c.y;
    group.add(new THREE.LineSegments(gridGeometry(c), gridMaterial(C)));
    group.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(c.w, c.h, c.d)), hairline(C, 0.85)));
    scene.add(group);

    const world = new R.World({ x: 0, y: GRAVITY[gravity], z: 0 });
    world.timestep = 1 / 60;
    const T = 1; // thick walls, so fast throws cannot tunnel through
    const wall = (hx, hy, hz, x, y, z) => world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRestitution(0.25).setFriction(0.7));
    wall(X + T, T, Z + T, 0, -Y - T, 0); wall(X + T, T, Z + T, 0, Y + T, 0);
    wall(T, Y + T, Z + T, -X - T, 0, 0); wall(T, Y + T, Z + T, X + T, 0, 0);

    const rand = seeded(8), row = { x: -X + 0.12, y: Y - 0.08, h: 0 };
    const words = opt.words.map((label, i) => {
      const size = opt.sizes[i % opt.sizes.length] * (tall ? 0.52 : 1.06);
      const g = new TextGeometry(label, { font, size, depth: size * 0.44, curveSegments: 5, bevelEnabled: false });
      g.computeBoundingBox();
      const b = g.boundingBox, s = b.getSize(new THREE.Vector3());
      g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2);
      const tone = new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count), 1);
      for (const part of g.groups) if (part.materialIndex === 0) for (let k = 0; k < part.count; k++) tone.setX(part.start + k, 1);
      g.setAttribute("aTone", tone);
      const mesh = new THREE.Mesh(g, solid(C));
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 28), hairline(C, 0.9)));
      group.add(mesh);
      // start in rows along the ceiling, so nothing begins inside anything else
      if (row.x + s.x > X - 0.1) { row.x = -X + 0.12 + rand() * 0.5; row.y -= row.h + 0.08; row.h = 0; }
      const home = [row.x + s.x / 2, row.y - s.y / 2];
      row.x += s.x + 0.18; row.h = Math.max(row.h, s.y);
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(home[0], home[1], 0)
        .enabledTranslations(true, true, false) // one layer deep: words can turn but never hide each other
        .setLinearDamping(0.12).setAngularDamping(0.35).setCcdEnabled(true));
      world.createCollider(R.ColliderDesc.cuboid(s.x / 2, s.y / 2, s.z / 2).setRestitution(0.34).setFriction(0.55).setDensity(1.1), body);
      const p = new THREE.Vector3(home[0], home[1], 0);
      return { body, mesh, home, hx: s.x / 2, hy: s.y / 2, hot: 0, p, q: new THREE.Quaternion(), p0: p.clone(), q0: new THREE.Quaternion() };
    });

    const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), hitP = new THREE.Vector3(), w3 = new THREE.Vector3(), v = new THREE.Vector3(), q4 = new THREE.Quaternion();
    const grabAt = new THREE.Vector3(), goal = new THREE.Vector3();
    const pick = () => {
      ray.setFromCamera(v2.set(ptr.nx, ptr.ny), camera);
      const h = ray.intersectObjects(words.map((w) => w.mesh), false)[0];
      if (!h) return null;
      hitP.copy(h.point);
      return words.find((w) => w.mesh === h.object);
    };
    const kick = (n) => words.forEach(({ body }) => {
      const m = body.mass(), r = () => Math.random() - 0.5;
      body.applyImpulse({ x: r() * n * m, y: (Math.random() - 0.2) * n * m, z: r() * n * 0.4 * m }, true);
      body.applyTorqueImpulse({ x: r() * 0.3 * m, y: r() * 0.3 * m, z: r() * 0.3 * m }, true);
    });

    const solve = fixedStep(1 / 60, () => {
      if (held) {
        // damped spring from the grabbed point to the pointer: F = -kx - cv
        const b = held.body, t = b.translation(), r = b.rotation(), m = b.mass(), L = b.linvel();
        v.copy(grabAt).applyQuaternion(q4.set(r.x, r.y, r.z, r.w)).add(w3.set(t.x, t.y, t.z));
        b.applyImpulseAtPoint({
          x: ((goal.x - v.x) * 190 - L.x * 20) * m / 60,
          y: ((goal.y - v.y) * 190 - L.y * 20) * m / 60 - world.gravity.y * m / 60,
          z: ((0 - v.z) * 60 - L.z * 12) * m / 60,
        }, { x: v.x, y: v.y, z: v.z }, true);
        const W = b.angvel(); b.setAngvel({ x: W.x * 0.9, y: W.y * 0.9, z: W.z * 0.94 }, true);
      } else if (ptr.inside && !ptr.touch && Math.hypot(ptr.vx, ptr.vy) > 240) {
        for (const w of words) { // a fast pointer brushes words aside
          const t = w.body.translation();
          if (Math.abs(t.x - goal.x) < w.hx + 0.1 && Math.abs(t.y - goal.y) < w.hy + 0.15) {
            const m = w.body.mass() * 0.00022;
            w.body.applyImpulse({ x: ptr.vx * m, y: -ptr.vy * m, z: 0 }, true);
          }
        }
      }
      // a soft torsional spring turns words back towards the reader
      for (const w of words) if (w !== held && !w.body.isSleeping()) {
        const r = w.body.rotation(), W = w.body.angvel();
        v.set(0, 0, 1).applyQuaternion(q4.set(r.x, r.y, r.z, r.w));
        const flip = v.z < 0 ? -1 : 1;
        w.body.setAngvel({ x: W.x * 0.97 + v.y * 0.62 * flip, y: W.y * 0.97 - v.x * 0.62 * flip, z: W.z }, false);
      }
      for (const w of words) { w.p0.copy(w.p); w.q0.copy(w.q); }
      world.step();
      for (const w of words) { const t = w.body.translation(), r = w.body.rotation(); w.p.set(t.x, t.y, t.z); w.q.set(r.x, r.y, r.z, r.w); }
    });

    let quake = 0, clock = 0, wait = 0.25;
    if (opt.reducedMotion) { for (let i = 0; i < 60; i++) solve(1 / 12); wait = 0; } // already landed when first shown

    return {
      grab() {
        const w = pick();
        if (!w) return false;
        held = w; w.body.wakeUp();
        const t = w.body.translation(), q = w.body.rotation();
        grabAt.copy(hitP).sub(group.position).sub(w3.set(t.x, t.y, t.z)).applyQuaternion(q4.set(q.x, q.y, q.z, q.w).invert());
        return true;
      },
      tick(dt) {
        quake = damp(quake, 0, 5, dt); clock += dt;
        group.position.x = opt.reducedMotion ? 0 : Math.sin(clock * 60) * quake * 0.12;
        ray.setFromCamera(v2.set(ptr.nx, ptr.ny), camera);
        const { origin: o, direction: d } = ray.ray;
        goal.copy(o).addScaledVector(d, -o.z / d.z); goal.y -= group.position.y;
        if (held) { goal.x = clamp(goal.x, -X + 0.1, X - 0.1); goal.y = clamp(goal.y, -Y + 0.1, Y - 0.1); }
        const over = ptr.inside && !held && !ptr.touch ? pick() : null;
        canvas.style.cursor = held ? "grabbing" : over ? "grab" : "";
        wait -= dt;
        const a = wait <= 0 ? solve(dt) : 1;
        for (const w of words) {
          w.mesh.position.lerpVectors(w.p0, w.p, a); w.mesh.quaternion.slerpQuaternions(w.q0, w.q, a);
          w.hot = damp(w.hot, w === held || w === over ? 1 : 0, 14, dt);
          w.mesh.material.uniforms.uHover.value = w.hot;
        }
      },
      gravity() { world.gravity = { x: 0, y: GRAVITY[gravity], z: 0 }; words.forEach((w) => w.body.wakeUp()); if (gravity === "zero") kick(1.6); },
      shake() { kick(15); quake = 1; },
      reset() {
        for (const { body, home } of words) {
          body.setTranslation({ x: home[0], y: home[1], z: 0 }, true); body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
          body.setLinvel({ x: 0, y: 0, z: 0 }, true); body.setAngvel({ x: 0, y: 0, z: (Math.random() - 0.5) * 2 }, true);
        }
      },
      dispose() {
        held = null; scene.remove(group);
        group.traverse((n) => { n.geometry?.dispose(); n.material?.dispose(); });
        world.free();
      },
    };
  }

  /* size, visibility and the loop */
  let parts = null, builtAspect = 0, timer = 0, visible = false, frame = 0, last = 0;
  const rebuild = () => { if (dead || !parts) return; stage?.dispose(); builtAspect = camera.aspect; stage = build(...parts); };
  const resize = () => {
    const w = element.clientWidth || 1, h = element.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (stage && Math.abs(camera.aspect - builtAspect) > 0.01) { clearTimeout(timer); timer = setTimeout(rebuild, 150); }
    renderer.render(scene, camera);
  };
  const loop = (now) => {
    frame = visible ? requestAnimationFrame(loop) : 0;
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (!held) { const k = Math.exp(-9 * dt); ptr.vx *= k; ptr.vy *= k; }
    stage?.tick(dt);
    renderer.render(scene, camera);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(element); resize();

  let started = null;
  const start = () => (started ??= Promise.all([
    loadRapier(),
    typeof opt.font === "string" ? fetch(opt.font).then((r) => { if (!r.ok) throw new Error(`Font not found: ${opt.font}`); return r.json(); }) : opt.font,
  ]).then(([R, json]) => { parts = [R, new FontLoader().parse(json)]; rebuild(); }));
  // the engine loads one screen early; the simulation runs only while visible
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); start().catch((err) => console.error("Physics box failed to load", err)); } }, { rootMargin: "100%" });
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !frame) { last = performance.now(); frame = requestAnimationFrame(loop); } }, { threshold: 0.15 });
  near.observe(element); seen.observe(element);

  return {
    setGravity(name) { if (!(name in GRAVITY)) throw new Error(`Unknown gravity "${name}"`); gravity = name; stage?.gravity(); },
    shake: () => stage?.shake(),
    reset: () => stage?.reset(),
    setColors(c) { if (c.bg) rgb(c.bg, C.uBg.value); if (c.ink) rgb(c.ink, C.uInk.value); if (c.accent) rgb(c.accent, C.uAcc.value); },
    destroy() {
      dead = true; visible = false; cancelAnimationFrame(frame); clearTimeout(timer);
      near.disconnect(); seen.disconnect(); ro.disconnect();
      window.removeEventListener("pointermove", track); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      stage?.dispose(); stage = null; renderer.dispose(); canvas.remove();
    },
  };
}
