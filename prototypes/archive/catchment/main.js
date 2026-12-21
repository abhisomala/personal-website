import * as THREE from 'three';
import { N, HSCALE, WATER, KM_PER_UNIT, build, sampler, riverZ, lonlat, TOWN, RIDGE, lakeZ } from './world.js';
import { createSim } from './sim.js';
import { terrainVS, terrainFS } from './terrain-shader.js';
import { Spring, Rig } from './rig.js';
import { createTown } from './town.js';
import { createUI } from './ui.js';
import { sunVector, castShadows } from './shadow.js';

const $ = (s) => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $('#gl');
const live = $('#live');
let liveT = 0;
export function say(t) { clearTimeout(liveT); liveT = setTimeout(() => { live.textContent = t; }, 200); }

// ---------- renderer ----------
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch { document.body.classList.add('no-gl'); }
if (!renderer) {
  const ctxFallback = { THREE: null, renderer: null, scene: null, camera: null, rig: null, world: null, heightAt: () => 0, sim: null, town: null, U: null, S: { model: false, rain: 0 }, wind: { x: 0, y: 0 }, setWind() {}, ignite() {}, groundAt: () => null, cellOf: () => [0, 0], say, reduce, homeView: () => ({}), stepMany() {}, windShown: null, kmh: () => 0, compass8: () => 'north', nameMesh: null, flash() {}, KM_PER_UNIT: 1, lonlat: () => [42.44, -76.5] };
  const docFallback = createUI(ctxFallback);
  docFallback.doc.open('top', { dim: false });
  window.__catchment = { S: ctxFallback.S, ui: docFallback, noGL: true };
  window.__ready = true;
} else {
const gl = renderer.getContext();
const halfOK = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
renderer.setClearColor(0xf3f5f1, 1);
const TIERS = [Math.min(devicePixelRatio, 2), Math.min(devicePixelRatio, 1.5), 1];
let tier = 0;
renderer.setPixelRatio(TIERS[0]);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);

// ---------- world ----------
const world = build();
const heightAt = sampler(world);
const sim = createSim(renderer, world, { rgbaType: halfOK ? THREE.HalfFloatType : THREE.UnsignedByteType });

const coverTex = new THREE.DataTexture(world.rgb, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
for (let k = 0; k < N * N; k++) world.rgb[k * 4 + 3] = Math.max(0, Math.min(255, ((Math.log2(world.acc[k]) - 4.5) / 6) * 255));
coverTex.magFilter = THREE.LinearFilter; coverTex.minFilter = THREE.LinearMipmapLinearFilter; coverTex.generateMipmaps = true; coverTex.anisotropy = 8; coverTex.needsUpdate = true;

function terrainGeometry() {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2), idx = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, u = ((i + 0.5) / N) * 2 - 1, v = ((j + 0.5) / N) * 2 - 1;
    pos[k * 3] = u; pos[k * 3 + 1] = world.H[k] * HSCALE; pos[k * 3 + 2] = v;
    uv[k * 2] = (i + 0.5) / N; uv[k * 2 + 1] = (j + 0.5) / N;
  }
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i; idx.push(a, a + N, a + 1, a + 1, a + N, a + N + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a low sun from the west-south-west, so ridges throw long shadows across the valleys
const SUN = sunVector(246, 19);
const sunDir = new THREE.Vector3(...SUN).normalize();
const shadowTex = new THREE.DataTexture(castShadows(world.H, SUN), N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
shadowTex.magFilter = shadowTex.minFilter = THREE.LinearFilter; shadowTex.needsUpdate = true;
const U = {
  uCover: { value: coverTex }, uShadow: { value: shadowTex }, uTerr: { value: sim.tex.terr }, uFire: { value: null }, uHydro: { value: null }, uPred: { value: null },
  uAlt: { value: 1 }, uSwath: { value: 0 }, uTime: { value: 0 }, uModel: { value: 1 }, uRain: { value: 0 }, uModis: { value: 0 }, uDim: { value: 0 },
  uSun: { value: sunDir }, uCam: { value: new THREE.Vector3() }, uFogColor: { value: new THREE.Color(0xf3f5f1) }, uFog: { value: new THREE.Vector2(10, 20) },
  uReticle: { value: new THREE.Vector3() }, uHover: { value: new THREE.Vector3() }, uTown: { value: new THREE.Vector3(TOWN.u, TOWN.v, TOWN.r) }, uWind: { value: new THREE.Vector2() },
};
const terrain = new THREE.Mesh(terrainGeometry(), new THREE.ShaderMaterial({ vertexShader: terrainVS, fragmentShader: terrainFS, uniforms: U }));
scene.add(terrain);

// ---------- the valley's name, set along the river like a hydrography label ----------
const nameMesh = await drapedLabel('Abhijit Somala');
scene.add(nameMesh);
async function drapedLabel(text) {
  try { await document.fonts.load('400 120px "Public Sans"'); } catch {}
  const cv = document.createElement('canvas'), W = 4096, Hh = 452; cv.width = W; cv.height = Hh;
  const c = cv.getContext('2d');
  c.font = '400 300px "Public Sans", system-ui, sans-serif';
  c.letterSpacing = '46px';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineJoin = 'round'; c.strokeStyle = 'rgba(243,245,241,0.92)'; c.lineWidth = 34; c.strokeText(text, W / 2, Hh / 2 + 6);
  c.fillStyle = '#0F1B24'; c.fillText(text, W / 2, Hh / 2 + 6);
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8; tex.colorSpace = THREE.SRGBColorSpace;
  // ribbon along the river centreline, offset north of the water, conformed to the land
  const u0 = -0.84, u1 = 0.2, segs = 110, rows = 8, width = 0.118, off = -0.07;
  const pos = [], uv = [], idx = [];
  for (let s = 0; s <= segs; s++) {
    const u = u0 + ((u1 - u0) * s) / segs, z = riverZ(u), dz = (riverZ(u + 0.002) - riverZ(u - 0.002)) / 0.004;
    const nx = -dz / Math.hypot(1, dz), nz = 1 / Math.hypot(1, dz);
    for (let r = 0; r <= rows; r++) {
      const t = r / rows - 0.5, x = u + nx * (off + t * width), zz = z + nz * (off + t * width);
      pos.push(x, heightAt(x, zz) + 0.0035, zz); uv.push(s / segs, 1 - r / rows);
    }
  }
  for (let s = 0; s < segs; s++) for (let r = 0; r < rows; r++) { const a = s * (rows + 1) + r; idx.push(a, a + 1, a + rows + 1, a + 1, a + rows + 2, a + rows + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 2;
  mesh.userData.mid = new THREE.Vector3((u0 + u1) / 2, heightAt((u0 + u1) / 2, riverZ((u0 + u1) / 2)), riverZ((u0 + u1) / 2) + 0.0);
  return mesh;
}

// ---------- town, buildings, the OpenSight house ----------
const town = createTown(scene, heightAt, sunDir);

// ---------- camera ----------
const rig = new Rig(heightAt);
const portrait = () => innerWidth < innerHeight;
function homeView() {
  return portrait()
    ? { tx: -0.16, tz: 0.0, lift: 0, ld: Math.log(1.75), az: Math.PI / 2 - 0.12, pitch: 0.68 }
    : { tx: -0.02, tz: -0.06, lift: 0, ld: Math.log(1.62), az: 0.06, pitch: 0.5 };
}
rig.set(homeView());

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = portrait() ? 44 : 30; camera.updateProjectionMatrix();
  ui && ui.resize();
}

// ---------- picking: march the ray over the heightfield ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3();
function groundAt(clientX, clientY, out = new THREE.Vector3()) {
  ndc.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  let t = 0, prev = 0, step = Math.max(rig.dist() * 0.004, 1e-6);
  for (let i = 0; i < 900; i++) {
    tmp.copy(d).multiplyScalar(t).add(o);
    if (Math.abs(tmp.x) > 1.4 || Math.abs(tmp.z) > 1.4) break;
    if (tmp.y <= heightAt(tmp.x, tmp.z)) {
      let a = prev, b = t;
      for (let k = 0; k < 18; k++) { const m = (a + b) / 2; tmp.copy(d).multiplyScalar(m).add(o); if (tmp.y <= heightAt(tmp.x, tmp.z)) b = m; else a = m; }
      return out.copy(d).multiplyScalar(b).add(o);
    }
    prev = t; t += step; step *= 1.012;
  }
  // fall back to the plane through the camera target
  const py = rig.target.y; if (Math.abs(d.y) < 1e-6) return null;
  const tt = (py - o.y) / d.y; if (tt < 0) return null;
  return out.copy(d).multiplyScalar(tt).add(o);
}
const cellOf = (p) => [Math.floor(((p.x + 1) / 2) * N), Math.floor(((p.z + 1) / 2) * N)];
const inGrid = (c) => c[0] >= 0 && c[1] >= 0 && c[0] < N && c[1] < N;

// ---------- simulation control ----------
const wind = { x: 0.42, y: -0.18 };          // grid space: +x east, +y south (cells per step, roughly)
const windShown = { a: new Spring(Math.atan2(wind.y, wind.x), 170, 1), m: new Spring(Math.hypot(wind.x, wind.y), 170, 0.9) };
const S = { rain: 0, rainHeld: false, model: true, paused: false, acc: 0, hAcc: 0, forecastDirty: true, lastForecastStep: -99, swath: reduce.matches ? 1 : 0, started: performance.now(), firstAct: false };
function setWind(x, y, announce = true) {
  const m = Math.min(1.3, Math.hypot(x, y));
  const a = Math.atan2(y, x);
  wind.x = Math.cos(a) * m; wind.y = Math.sin(a) * m;
  sim.state.wind.set(wind.x, wind.y); S.forecastDirty = true;
  if (announce) say(m < 0.06 ? 'Wind calm. Forecast redrawn.' : `Wind ${kmh()} kilometres per hour toward the ${compass8(wind.x, wind.y)}. Forecast redrawn.`);
}
const kmh = () => Math.round(Math.hypot(wind.x, wind.y) * 30);
function compass8(x, y) { const a = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360; return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(a / 45) % 8]; }
function ignite(c, how = 'pointer') {
  if (!inGrid(c)) return false;
  const k = c[1] * N + c[0];
  if (world.fuel[k] < 0.06) { say(world.lake[k] ? 'That pixel is water. It does not burn.' : 'Nothing to burn there. Try the forested ridge.'); flash(world.lake[k] ? 'Water does not burn.' : 'Nothing to burn there.'); return false; }
  sim.spark(c[0], c[1], 1.5); S.forecastDirty = true; S.firstAct = true; hideHint();
  if (reduce.matches) { sim.step(); stepMany(12); }
  const [lat, lon] = lonlat(((c[0] + 0.5) / N) * 2 - 1, ((c[1] + 0.5) / N) * 2 - 1);
  say(`Fire lit at ${lat.toFixed(3)} north, ${Math.abs(lon).toFixed(3)} west.${S.model ? ' The model draws where it expects the front in one, two and three hours.' : ''}`);
  return true;
}
function stepMany(n) { for (let i = 0; i < n; i++) { sim.step(); sim.stepH(); sim.stepH(); } S.forecastDirty = true; }
sim.state.wind.set(wind.x, wind.y);
sim.reset();
sim.done();
// the valley opens with one small detection on the ridge so the first frame already shows the system alive
const RIDGE_CELL = [Math.floor(((RIDGE.u + 1) / 2) * N), Math.floor(((RIDGE.v + 0.05 + 1) / 2) * N)];

// ---------- UI (labels, HUD, sheet, OpenSight) ----------
const ctx = { THREE, renderer, scene, camera, rig, world, heightAt, sim, town, U, S, wind, setWind, ignite, groundAt, cellOf, say, reduce, homeView, stepMany, windShown, kmh, compass8, nameMesh, flash, KM_PER_UNIT, lonlat };
const ui = createUI(ctx);
if (reduce.matches) ui.swathDone();
resize();
addEventListener('resize', resize);

let hintHidden = false;
function hideHint() { if (!hintHidden) { hintHidden = true; $('#hint').classList.add('gone'); } }
let flashT = 0;
function flash(t) { const h = $('#hint'); h.textContent = t; h.classList.remove('gone'); clearTimeout(flashT); flashT = setTimeout(() => h.classList.add('gone'), 1600); }

// ---------- input on the map ----------
const pointers = new Map();
let gesture = null; // { kind: 'pending'|'wind'|'pan', ... }
const DRAG_PX = (e) => (e.pointerType === 'touch' ? 10 : 5);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: e.timeStamp });
  ui.userInput();
  if (pointers.size === 2) { startPan(); return; }
  if (e.button === 2 || e.shiftKey && e.pointerType === 'mouse') { gesture = { kind: 'pan1' }; startPan(); return; }
  gesture = { kind: 'pending', id: e.pointerId, x0: e.clientX, y0: e.clientY };
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) { hover(e); return; }
  p.x = e.clientX; p.y = e.clientY;
  if (!gesture) return;
  if (gesture.kind === 'pan' || gesture.kind === 'pan1') { movePan(); return; }
  if (gesture.kind === 'pending' && Math.hypot(e.clientX - gesture.x0, e.clientY - gesture.y0) > DRAG_PX(e)) {
    const g0 = groundAt(gesture.x0, gesture.y0);
    gesture = { kind: 'wind', id: e.pointerId, x0: gesture.x0, y0: gesture.y0, g0 };
    hideHint();
  }
  if (gesture.kind === 'wind') windDrag(e.clientX, e.clientY);
});
function endPointer(e) {
  const p = pointers.get(e.pointerId); pointers.delete(e.pointerId);
  if (!gesture) return;
  if (gesture.kind === 'pan' || gesture.kind === 'pan1') { if (pointers.size === 0) { rig.release(); gesture = null; } else startPan(); return; }
  if (gesture.kind === 'pending' && e.type === 'pointerup' && p) {
    const g = groundAt(e.clientX, e.clientY);
    if (g) ignite(cellOf(g));
  }
  if (gesture.kind === 'wind') { ui.windArrow(null); say(`Wind ${kmh()} kilometres per hour toward the ${compass8(wind.x, wind.y)}. Forecast redrawn.`); }
  gesture = null;
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => { U.uHover.value.z = 0; ui.hoverReadout(null); });

const gp = new THREE.Vector3();
function windDrag(x, y) {
  // the arrow follows the finger 1:1 in screen space; wind direction is the same drag measured on the ground
  ui.windArrow({ x0: gesture.x0, y0: gesture.y0, x, y });
  const g1 = groundAt(x, y, gp);
  const lenPx = Math.hypot(x - gesture.x0, y - gesture.y0);
  const m = Math.min(1.3, lenPx / (Math.min(innerWidth, innerHeight) * 0.32));
  let dx, dz;
  if (gesture.g0 && g1) { dx = g1.x - gesture.g0.x; dz = g1.z - gesture.g0.z; }
  else { const v = rig.screenToGround(x - gesture.x0, y - gesture.y0); dx = v.x; dz = v.z; }
  const l = Math.hypot(dx, dz) || 1;
  setWind((dx / l) * m, (dz / l) * m, false);
}
// pan / pinch / twist with two pointers (or right-drag): the ground under the fingers stays under the fingers
let pan0 = null;
function centroid() { let x = 0, y = 0; for (const p of pointers.values()) { x += p.x; y += p.y; } return { x: x / pointers.size, y: y / pointers.size }; }
function spread() { const a = [...pointers.values()]; if (a.length < 2) return { d: 1, a: 0 }; return { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), a: Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x) }; }
function startPan() {
  ui.windArrow(null);
  const c = centroid(), s = spread();
  pan0 = { c, s, g: groundAt(c.x, c.y), state: rig.snapshot() };
  gesture = { kind: gesture?.kind === 'pan1' ? 'pan1' : 'pan' };
  rig.grab();
}
function movePan() {
  if (!pan0 || !pan0.g) return;
  const c = centroid(), s = spread();
  const st = { ...pan0.state };
  if (pointers.size >= 2) { st.ld = pan0.state.ld - Math.log(s.d / pan0.s.d); st.az = pan0.state.az - (s.a - pan0.s.a); }
  rig.applyDirect(st);
  rig.update(0, camera, true);
  const g = groundAt(c.x, c.y);
  if (g) { st.tx += pan0.g.x - g.x; st.tz += pan0.g.z - g.z; rig.applyDirect(st); }
}
canvas.addEventListener('wheel', (e) => {
  e.preventDefault(); ui.userInput();
  const g = groundAt(e.clientX, e.clientY);
  const k = Math.exp((e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY) * (e.ctrlKey ? 0.01 : 0.0022));
  rig.zoomAbout(k, g);
}, { passive: false });

function hover(e) {
  if (e.pointerType !== 'mouse') return;
  const g = groundAt(e.clientX, e.clientY);
  if (!g) { U.uHover.value.z = 0; ui.hoverReadout(null); return; }
  const c = cellOf(g);
  if (!inGrid(c)) { U.uHover.value.z = 0; ui.hoverReadout(null); return; }
  U.uHover.value.set(c[0], c[1], rig.alt() > 0.55 ? 1 : 0);
  ui.hoverReadout({ x: e.clientX, y: e.clientY, c, g });
}

// keyboard on the map
const reticle = { i: RIDGE_CELL[0] + 4, j: RIDGE_CELL[1] + 6, on: false };
canvas.addEventListener('focus', () => { reticle.on = true; });
canvas.addEventListener('blur', () => { reticle.on = false; S.rainHeld = S.rainHeld && !S.keyRain; S.keyRain = false; });
canvas.addEventListener('keydown', (e) => {
  const k = e.key; let used = true;
  ui.userInput();
  if (e.shiftKey && k.startsWith('Arrow')) {
    const a = Math.atan2(wind.y, wind.x), m = Math.hypot(wind.x, wind.y) || 0.4;
    if (k === 'ArrowLeft') setWind(Math.cos(a - 0.26) * m, Math.sin(a - 0.26) * m);
    else if (k === 'ArrowRight') setWind(Math.cos(a + 0.26) * m, Math.sin(a + 0.26) * m);
    else { const nm = Math.max(0, Math.min(1.3, m + (k === 'ArrowUp' ? 0.12 : -0.12))); setWind(Math.cos(a) * nm, Math.sin(a) * nm); }
  } else if (k.startsWith('Arrow')) {
    const f = rig.screenAxes(); // move the reticle in screen directions, whatever the camera azimuth
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k];
    const gx = dir[0] * f.right.x + -dir[1] * f.up.x, gz = dir[0] * f.right.z + -dir[1] * f.up.z;
    reticle.i = Math.max(0, Math.min(N - 1, reticle.i + Math.round(gx * 2))); reticle.j = Math.max(0, Math.min(N - 1, reticle.j + Math.round(gz * 2)));
    const [lat, lon] = lonlat(((reticle.i + 0.5) / N) * 2 - 1, ((reticle.j + 0.5) / N) * 2 - 1);
    say(`${describe(reticle.i, reticle.j)}, ${lat.toFixed(2)} north ${Math.abs(lon).toFixed(2)} west`);
  } else if (k === 'Enter' || k === ' ') ignite([reticle.i, reticle.j], 'key');
  else if (k === 'r' || k === 'R') { if (!e.repeat) { S.keyRain = true; ui.rain(true); } }
  else if (k === 'm' || k === 'M') ui.toggleModel();
  else if (k === '+' || k === '=') rig.zoomAbout(0.7, null);
  else if (k === '-' || k === '_') rig.zoomAbout(1.4, null);
  else used = false;
  if (used) e.preventDefault();
});
canvas.addEventListener('keyup', (e) => { if ((e.key === 'r' || e.key === 'R') && S.keyRain) { S.keyRain = false; ui.rain(false); } });
function describe(i, j) {
  const k = j * N + i, c = world.cover[k], C = world.COVER;
  return c === C.forest ? 'Forest' : c === C.field ? 'Cropland' : c === C.soil ? 'Bare field' : c === C.urban ? 'Town' : c === C.wet ? 'Wetland' : c === C.water ? 'Lake' : 'River';
}

// ---------- loop ----------
let last = performance.now(), running = true, raf = 0;
const frameTimes = []; let slowSince = 0;
function frame(now) {
  raf = 0;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = (now - S.started) / 1000;

  // swath: the land is painted once, scan by scan, in 1.4 s
  if (S.swath < 1) { S.swath = Math.min(1, Math.max(0, (t - 0.25) / 1.4)); if (S.swath >= 1) ui.swathDone(); }
  if (S.swath >= 0.55 && !S.seeded) { S.seeded = true; sim.spark(RIDGE_CELL[0], RIDGE_CELL[1], 1.2); S.forecastDirty = true; if (reduce.matches) stepMany(14); } // reduced motion: a still, one step at a time

  // rain: ramps linearly while held (time passing), lets go quickly
  S.rain = S.rainHeld ? Math.min(1, S.rain + dt / 0.6) : Math.max(0, S.rain - dt / 1.4);
  sim.state.rain = S.rain;

  rig.update(dt, camera, false);
  const alt = rig.alt();

  // simulation pace follows altitude: orbit sees hours pass, the street sees minutes
  if (!reduce.matches && S.swath > 0.5 && !S.paused) {
    const sps = 6.5 * (0.25 + 0.75 * smooth(0.45, 0.92, alt)) * (tier === 2 ? 0.7 : 1);
    S.acc += dt * sps;
    let n = 0;
    while (S.acc >= 1 && n < 4) { S.acc -= 1; n++; sim.step(); sim.stepH(); sim.stepH(); if (S.rain > 0.05) { sim.stepH(); sim.stepH(); } }
    if (S.acc > 4) S.acc = 0;
  }
  if (S.model && (S.forecastDirty || sim.state.steps - S.lastForecastStep >= 6) && sim.state.steps !== S.lastForecastStep) {
    sim.forecast(); S.forecastDirty = false; S.lastForecastStep = sim.state.steps;
  } else if (S.model && S.forecastDirty) { sim.forecast(); S.forecastDirty = false; }
  sim.done();

  // compass needle springs toward the wind (the drag arrow itself is 1:1)
  const ta = Math.atan2(wind.y, wind.x);
  let da = ta - windShown.a.v; da = Math.atan2(Math.sin(da), Math.cos(da)); windShown.a.to = windShown.a.v + da; windShown.m.to = Math.hypot(wind.x, wind.y);
  if (reduce.matches) { windShown.a.snap(); windShown.m.snap(); } else { windShown.a.step(dt); windShown.m.step(dt); }

  U.uFire.value = sim.tex.fire(); U.uHydro.value = sim.tex.hydro(); U.uPred.value = sim.tex.pred();
  U.uAlt.value = alt; U.uSwath.value = S.swath; U.uTime.value = t; U.uRain.value = S.rain; U.uWind.value.set(wind.x, wind.y);
  U.uModel.value += ((S.model ? 1 : 0) - U.uModel.value) * Math.min(1, dt * 10);
  U.uCam.value.copy(camera.position);
  U.uReticle.value.set(reticle.i, reticle.j, reticle.on && document.activeElement === canvas ? 1 : 0);
  const d = rig.dist();
  // haze: aerial perspective from orbit swallows the sheet edge, ground haze near the street
  const ho = smooth(0.62, 0.92, alt);
  U.uFog.value.set(d * 5 + 0.004 + (d * 0.8 - d * 5 - 0.004) * ho, d * 38 + 0.05 + (d * 1.62 - d * 38 - 0.05) * ho);
  U.uFogColor.value.setRGB(...mix3([0.878, 0.906, 0.918], [0.86, 0.9, 0.925], 1 - smooth(0.3, 0.75, alt)));
  renderer.setClearColor(U.uFogColor.value);
  camera.near = Math.max(d * 0.02, 2e-7); camera.far = Math.min(60, d * 30 + 0.6); camera.updateProjectionMatrix();

  town.update(alt, t, camera);
  ui.frame(dt, t, alt);
  renderer.render(scene, camera);
  ui.afterRender(dt, t, alt);

  // quality tier: step down when frames run long for a while
  frameTimes.push(dt); if (frameTimes.length > 40) frameTimes.shift();
  const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
  if (avg > 1 / 45 && frameTimes.length >= 40) { if (!slowSince) slowSince = now; if (now - slowSince > 1500 && tier < 2) { tier++; renderer.setPixelRatio(TIERS[tier]); resize(); frameTimes.length = 0; slowSince = 0; town.setTier(tier); } }
  else slowSince = 0;

  if (running) raf = requestAnimationFrame(frame);
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function start() { if (!raf) { last = performance.now(); running = true; raf = requestAnimationFrame(frame); } }
function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
reduce.addEventListener('change', () => location.reload());
start();
window.__catchment = { sim, rig, S, wind, setWind, ignite, ui, camera, world, groundAt, cellOf, town, tier: () => tier };
window.__ready = true;
}
