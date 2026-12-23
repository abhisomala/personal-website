import { person, copy } from '../../shared/content.js';
import { createStations } from './stations.js';
import { createSheet } from './doc.js';

const $ = (s) => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const live = $('#live');
let liveT = 0;
export function say(t) {
  clearTimeout(liveT);
  liveT = setTimeout(() => { live.textContent = t; }, 160);
}

// Hydrate identity header immediately from content.js
$('#person-name').textContent = person.name;
$('#person-loc').textContent = person.based;
$('#person-role').textContent = copy?.person?.short || `${person.role}, ${person.org}`;
$('#person-line').textContent = person.line;

const stageEl = $('#stage');
const railEl = $('#rail');
const canvas = $('#gl');
const stageBox = () => {
  const r = stageEl.getBoundingClientRect();
  return { w: Math.max(1, r.width), h: Math.max(1, r.height), left: r.left, top: r.top };
};

// Shared Résumé & Contact modal sheet
const sheet = createSheet({ say, reduce });
document.querySelectorAll('[data-sheet]').forEach((b) => {
  b.addEventListener('click', () => sheet.open(b.dataset.sheet, b));
});

// Mutable station API: works offline / no-gl immediately, upgraded when WebGL boots
let stations = null;
const api = {
  reduce,
  say,
  selectStation: (id) => {
    stations.render(id);
    say(`Viewing ${id}.`);
  },
  triggerTowerRings: () => {}
};

stations = createStations(api);
stations.render('overview');

// Wire quick nav & station index immediately so dossier works even before/without Three.js
document.querySelectorAll('[data-nav]').forEach((b) => {
  b.addEventListener('click', () => api.selectStation(b.dataset.nav));
});
const indexEl = document.getElementById('station-index');
indexEl.addEventListener('click', (e) => {
  const pill = e.target.closest('.pill[data-station]');
  if (pill) api.selectStation(pill.dataset.station);
});
indexEl.addEventListener('keydown', (e) => {
  const pills = [...indexEl.querySelectorAll('.pill[data-station]')];
  const cur = pills.indexOf(document.activeElement);
  if (cur < 0) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    e.preventDefault();
    const next = pills[(cur + 1) % pills.length];
    next.focus();
    api.selectStation(next.dataset.station);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault();
    const prev = pills[(cur - 1 + pills.length) % pills.length];
    prev.focus();
    api.selectStation(prev.dataset.station);
  }
});

let handleEscape = () => {
  if (sheet.isOpen()) { sheet.close(); return; }
  if (stations.active() !== 'overview') api.selectStation('overview');
};
addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  if (e.key === 'Escape') { handleEscape(); return; }
  if (typing || sheet.isOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '1') api.selectStation('opensight');
  else if (e.key === '2') api.selectStation('wildfire');
  else if (e.key === '3') api.selectStation('algae');
  else if (e.key === '4') api.selectStation('serenade');
  else if (e.key === '0') api.selectStation('overview');
});

function enableNoGL() {
  document.body.classList.add('no-gl');
  window.__catchment2 = { noGL: true, stations, sheet };
  window.__ready = true;
}

async function boot3D() {
  let THREE, worldMod, simMod, shaderMod, rigMod, townMod, shadowMod, osMod, uiMod;
  let renderer = null;
  try {
    [THREE, worldMod, simMod, shaderMod, rigMod, townMod, shadowMod, osMod, uiMod] = await Promise.all([
      import('three'),
      import('../catchment/world.js'),
      import('../catchment/sim.js'),
      import('../catchment/terrain-shader.js'),
      import('../catchment/rig.js'),
      import('../catchment/town.js'),
      import('../catchment/shadow.js'),
      import('./opensight.js'),
      import('./ui.js')
    ]);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    enableNoGL();
    return;
  }

  const { N, HSCALE, KM_PER_UNIT, build, sampler, lonlat, TOWN, RIDGE, lakeZ } = worldMod;
  const { createSim } = simMod;
  const { terrainVS, terrainFS } = shaderMod;
  const { Spring, Rig } = rigMod;
  const { createTown } = townMod;
  const { sunVector, castShadows } = shadowMod;
  const { createOpenSight } = osMod;
  const { createMapUI } = uiMod;

  const gl = renderer.getContext();
  const halfOK = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  renderer.setClearColor(0xf3f5f1, 1);
  const TIERS = [Math.min(devicePixelRatio, 2), Math.min(devicePixelRatio, 1.5), 1];
  let tier = 0;
  renderer.setPixelRatio(TIERS[0]);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);

  // ---------- World & GPU Simulation (reused from ../catchment/) ----------
  const world = build();
  const heightAt = sampler(world);
  const sim = createSim(renderer, world, { rgbaType: halfOK ? THREE.HalfFloatType : THREE.UnsignedByteType });

  const coverTex = new THREE.DataTexture(world.rgb, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  for (let k = 0; k < N * N; k++) {
    world.rgb[k * 4 + 3] = Math.max(0, Math.min(255, ((Math.log2(world.acc[k]) - 4.5) / 6) * 255));
  }
  coverTex.magFilter = THREE.LinearFilter;
  coverTex.minFilter = THREE.LinearMipmapLinearFilter;
  coverTex.generateMipmaps = true;
  coverTex.anisotropy = 8;
  coverTex.needsUpdate = true;

  function terrainGeometry() {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(N * N * 3);
    const uv = new Float32Array(N * N * 2);
    const idx = [];
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const k = j * N + i, u = ((i + 0.5) / N) * 2 - 1, v = ((j + 0.5) / N) * 2 - 1;
        pos[k * 3] = u; pos[k * 3 + 1] = world.H[k] * HSCALE; pos[k * 3 + 2] = v;
        uv[k * 2] = (i + 0.5) / N; uv[k * 2 + 1] = (j + 0.5) / N;
      }
    }
    for (let j = 0; j < N - 1; j++) {
      for (let i = 0; i < N - 1; i++) {
        const a = j * N + i;
        idx.push(a, a + N, a + 1, a + 1, a + N, a + N + 1);
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  const SUN = sunVector(246, 19);
  const sunDir = new THREE.Vector3(...SUN).normalize();
  const shadowTex = new THREE.DataTexture(castShadows(world.H, SUN), N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  shadowTex.magFilter = shadowTex.minFilter = THREE.LinearFilter;
  shadowTex.needsUpdate = true;

  const U = {
    uCover: { value: coverTex },
    uShadow: { value: shadowTex },
    uTerr: { value: sim.tex.terr },
    uFire: { value: null },
    uHydro: { value: null },
    uPred: { value: null },
    uAlt: { value: 1 },
    uSwath: { value: 1 },
    uTime: { value: 0 },
    uModel: { value: 1 },
    uRain: { value: 0 },
    uModis: { value: 0 },
    uDim: { value: 0 },
    uSun: { value: sunDir },
    uCam: { value: new THREE.Vector3() },
    uFogColor: { value: new THREE.Color(0xf3f5f1) },
    uFog: { value: new THREE.Vector2(10, 20) },
    uReticle: { value: new THREE.Vector3() },
    uHover: { value: new THREE.Vector3() },
    uTown: { value: new THREE.Vector3(TOWN.u, TOWN.v, TOWN.r) },
    uWind: { value: new THREE.Vector2() }
  };

  const terrain = new THREE.Mesh(terrainGeometry(), new THREE.ShaderMaterial({ vertexShader: terrainVS, fragmentShader: terrainFS, uniforms: U }));
  scene.add(terrain);

  const town = createTown(scene, heightAt, sunDir);
  if (town.rings && town.rings.length >= 2) {
    town.rings[0].material.color.setHex(0x0f1b24);
    town.rings[1].material.color.setHex(0xff6a1a);
  }

  // ---------- Camera Rig ----------
  const rig = new Rig(heightAt);
  const portrait = () => innerWidth <= 760;
  function homeView() {
    return portrait()
      ? { tx: -0.06, tz: -0.02, lift: 0, ld: Math.log(1.62), az: 0.14, pitch: 0.62 }
      : { tx: -0.04, tz: -0.05, lift: 0, ld: Math.log(1.58), az: 0.06, pitch: 0.52 };
  }
  rig.set(homeView());

  // ---------- Simulation State ----------
  const wind = { x: 0.42, y: -0.18 };
  const windShown = { a: new Spring(Math.atan2(wind.y, wind.x), 170, 1), m: new Spring(Math.hypot(wind.x, wind.y), 170, 0.9) };
  const S = {
    rain: 0,
    rainPulseUntil: 0,
    model: true,
    pixels375: true,
    modis: false,
    acc: 0,
    forecastDirty: true,
    lastForecastStep: -99,
    swath: reduce.matches ? 1 : 0,
    started: performance.now(),
    seeded: false
  };

  function setWind(x, y, announce = false) {
    const m = Math.min(1.3, Math.hypot(x, y));
    const a = Math.atan2(y, x);
    wind.x = Math.cos(a) * m;
    wind.y = Math.sin(a) * m;
    sim.state.wind.set(wind.x, wind.y);
    S.forecastDirty = true;
    if (announce) say(`Wind set to ${kmh()} km/h.`);
  }
  const kmh = () => Math.round(Math.hypot(wind.x, wind.y) * 30);

  function stepMany(n) {
    for (let i = 0; i < n; i++) {
      sim.step();
      sim.stepH();
      sim.stepH();
    }
    S.forecastDirty = true;
  }

  const RIDGE_CELL = [Math.floor(((RIDGE.u + 1) / 2) * N), Math.floor(((RIDGE.v + 0.05 + 1) / 2) * N)];
  sim.state.wind.set(wind.x, wind.y);
  sim.reset();
  sim.done();

  function igniteCell(c) {
    if (c[0] < 0 || c[1] < 0 || c[0] >= N || c[1] >= N) return false;
    const k = c[1] * N + c[0];
    if (world.fuel[k] < 0.06) return false;
    sim.spark(c[0], c[1], 1.6);
    S.forecastDirty = true;
    if (reduce.matches) { sim.step(); stepMany(10); }
    return true;
  }

  // ---------- OpenSight & Map UI ----------
  const L = Math.log;
  const ctx = { THREE, renderer, scene, camera, rig, world, heightAt, sim, town, U, S, wind, kmh, KM_PER_UNIT, lonlat, reduce, stageBox };

  const os = createOpenSight(ctx, {
    say,
    onStageChange: (idx) => stations.syncOpenSightStage(idx)
  });

  const ringPulse = { active: false, elapsed: 0 };
  function triggerTowerRings() {
    ringPulse.active = true;
    ringPulse.elapsed = 0;
  }

  const portraitAz = (a) => (innerWidth <= 760 ? 0.25 + a * 0.4 : a);

  function flyToStation(id) {
    const isOverviewPose = id === 'overview' || id === 'projects' || id === 'experience';
    if (id !== 'opensight' && !isOverviewPose && os.active) {
      os.leave();
    }
    if (id !== 'algae' && S.modis) {
      S.modis = false;
      U.uModis.value = 0;
    }

    if (isOverviewPose) {
      if (os.active) {
        const sc = town.screen;
        rig.fly(
          [
            { tx: sc.center.x, tz: sc.center.z, lift: 0, ld: L(0.0055), az: sc.az + 0.38, pitch: 0.5 },
            homeView()
          ],
          { speed: 1.6, reduce: reduce.matches, tag: 'overview', onArrive: () => os.leave() }
        );
      } else {
        rig.fly([homeView()], { k: 18, reduce: reduce.matches, tag: id });
      }
      return;
    }

    if (id === 'opensight') {
      if (!os.active) os.fly(0);
      return;
    }

    if (id === 'wildfire') {
      const d = S.pixels375 ? 0.68 : 0.16;
      rig.fly([{ tx: RIDGE.u + 0.05, tz: RIDGE.v + 0.1, lift: 0, ld: L(d), az: portraitAz(0.24), pitch: 0.78 }], { k: 18, reduce: reduce.matches, tag: 'wildfire' });
      const sum = sim.summary();
      if (!sum || sum.burning < 1) igniteCell(RIDGE_CELL);
      return;
    }

    if (id === 'algae') {
      const low = S.modis;
      const u = low ? 0.32 : 0.45;
      rig.fly([{ tx: u, tz: lakeZ(u) + (low ? 0.01 : 0.025), lift: 0, ld: L(low ? 0.13 : 0.36), az: portraitAz(-0.15), pitch: low ? 0.94 : 0.82 }], { k: 18, reduce: reduce.matches, tag: 'algae' });
      return;
    }

    if (id === 'serenade') {
      rig.fly([{ tx: TOWN.u + 0.05, tz: TOWN.v - 0.01, lift: 0, ld: L(0.13), az: portraitAz(0.32), pitch: 0.62 }], { k: 18, reduce: reduce.matches, tag: 'serenade' });
      return;
    }

    const a = town.anchors[id];
    if (a) {
      rig.fly([{ tx: a.x, tz: a.z + 0.0004, lift: 0, ld: L(0.0055), az: 0.28, pitch: 0.5 }], {
        k: 18,
        reduce: reduce.matches,
        tag: id,
        onArrive: (end) => {
          if (end === 'end' && id === 'stealth-edtech') triggerTowerRings();
        }
      });
    }
  }

  let mapUI = null;
  function selectStation(id) {
    stations.render(id);
    mapUI.setActiveStation(id);
    flyToStation(id);
    say(`Selected ${id}.`);
  }

  Object.assign(api, {
    selectStation,
    getOpenSightStage: () => os.stage(),
    isOpenSightSoundOn: () => os.soundOn(),
    jumpOpenSightStage: (idx) => os.jumpToStage(idx),
    replayOpenSight: () => os.replay(),
    toggleOpenSightSound: () => os.toggleSound(),
    getWindState: () => {
      const rad = Math.atan2(wind.x, -wind.y);
      const deg = Math.round(((rad * 180) / Math.PI + 360) % 360);
      return { deg, kmh: kmh(), model: S.model, pixels375: S.pixels375 };
    },
    setWindPolar: (deg, speedKmh) => {
      const rad = (deg * Math.PI) / 180;
      const m = speedKmh / 30;
      setWind(Math.sin(rad) * m, -Math.cos(rad) * m, false);
    },
    runForecastDivergence: () => {
      S.model = true;
      igniteCell(RIDGE_CELL);
      say('Ignited ridge fire. Comparing stochastic 375 m detections against Huygens arrival contours.');
    },
    setViirsPixels: (on) => {
      S.pixels375 = on;
      const d = on ? 0.68 : 0.16;
      rig.fly([{ tx: RIDGE.u + 0.05, tz: RIDGE.v + 0.1, lift: 0, ld: L(d), az: portraitAz(0.24), pitch: 0.78 }], { k: 18, reduce: reduce.matches, tag: 'wildfire' });
      say(on ? 'Showing 375 meter VIIRS sensor resolution.' : 'Zoomed to ridge relief.');
    },
    toggleModel: () => {
      S.model = !S.model;
      S.forecastDirty = true;
      say(S.model ? 'Forecast contours shown.' : 'Forecast contours hidden.');
      return S.model;
    },
    stepHour: () => {
      stepMany(12);
      sim.done();
      say('Stepped simulation forward one hour.');
    },
    resetValley: () => {
      sim.reset();
      sim.done();
      S.forecastDirty = true;
      say('Valley simulation reset.');
    },
    getModis: () => S.modis,
    setModis: (on) => {
      S.modis = on;
      U.uModis.value = on ? 1 : 0;
      const u = on ? 0.32 : 0.45;
      rig.fly([{ tx: u, tz: lakeZ(u) + (on ? 0.01 : 0.025), lift: 0, ld: L(on ? 0.13 : 0.36), az: portraitAz(-0.15), pitch: on ? 0.94 : 0.82 }], { k: 18, reduce: reduce.matches, tag: 'algae' });
      say(on ? 'MODIS 500 meter mixed-pixel grid overlaid on the lake.' : 'MODIS overlay hidden.');
    },
    pulseRainRunoff: () => {
      const sum = sim.summary();
      if (!sum || sum.burnt < 5) {
        sim.spark(RIDGE_CELL[0], RIDGE_CELL[1], 2.0);
        stepMany(8);
      }
      if (reduce.matches) {
        S.rain = 0.8;
        sim.state.rain = 0.8;
        stepMany(14);
        S.rain = 0;
        sim.state.rain = 0;
        sim.done();
      } else {
        S.rainPulseUntil = performance.now() + 2600;
      }
      say('Rain runoff pulse active, mobilizing ash down streams into the Finger Lake.');
    },
    triggerTowerRings
  });

  mapUI = createMapUI(ctx, { selectStation, os });
  const initialActive = stations.active();
  mapUI.setActiveStation(initialActive);
  if (initialActive !== 'overview') flyToStation(initialActive);

  handleEscape = () => {
    if (sheet.isOpen()) { sheet.close(); return; }
    if (os.active || stations.active() !== 'overview') { selectStation('overview'); return; }
    rig.fly([homeView()], { k: 18, reduce: reduce.matches, tag: 'overview' });
  };

  // ---------- Resize & Optical Centering ----------
  function resize() {
    const box = stageBox();
    renderer.setSize(box.w, box.h, false);
    camera.aspect = box.w / box.h;
    camera.fov = box.w < box.h ? 40 : 30;
    if (innerWidth > 760) {
      const railRight = railEl.getBoundingClientRect().right;
      camera.setViewOffset(box.w, box.h, -railRight / 2, 0, box.w, box.h);
    } else {
      camera.clearViewOffset();
    }
    os.resize();
    mapUI.resize();
  }
  resize();
  addEventListener('resize', resize);

  // ---------- Map Picking & Intuitive Pan / Orbit / Zoom ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3();
  function groundAt(clientX, clientY, out = new THREE.Vector3()) {
    const box = stageBox();
    ndc.set(((clientX - box.left) / box.w) * 2 - 1, -((clientY - box.top) / box.h) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    let t = 0, prev = 0, step = Math.max(rig.dist() * 0.004, 1e-6);
    for (let i = 0; i < 900; i++) {
      tmp.copy(d).multiplyScalar(t).add(o);
      if (Math.abs(tmp.x) > 1.4 || Math.abs(tmp.z) > 1.4) break;
      if (tmp.y <= heightAt(tmp.x, tmp.z)) {
        let a = prev, b = t;
        for (let k = 0; k < 18; k++) {
          const m = (a + b) / 2;
          tmp.copy(d).multiplyScalar(m).add(o);
          if (tmp.y <= heightAt(tmp.x, tmp.z)) b = m;
          else a = m;
        }
        return out.copy(d).multiplyScalar(b).add(o);
      }
      prev = t; t += step; step *= 1.012;
    }
    const py = rig.target.y;
    if (Math.abs(d.y) < 1e-6) return null;
    const tt = (py - o.y) / d.y;
    if (tt < 0) return null;
    return out.copy(d).multiplyScalar(tt).add(o);
  }
  const cellOf = (p) => [Math.floor(((p.x + 1) / 2) * N), Math.floor(((p.z + 1) / 2) * N)];
  const inGrid = (c) => c[0] >= 0 && c[1] >= 0 && c[0] < N && c[1] < N;

  const pointers = new Map();
  let gesture = null;
  let pan0 = null;
  const centroid = () => {
    let x = 0, y = 0;
    for (const p of pointers.values()) { x += p.x; y += p.y; }
    return { x: x / pointers.size, y: y / pointers.size };
  };
  const spread = () => {
    const a = [...pointers.values()];
    if (a.length < 2) return { d: 1, a: 0 };
    return { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), a: Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x) };
  };

  function startPan(kind) {
    const c = centroid(), s = spread();
    pan0 = { c, s, g: groundAt(c.x, c.y), state: rig.snapshot() };
    gesture = { kind, x0: c.x, y0: c.y, moved: false };
    rig.grab();
  }

  function movePan() {
    if (!pan0) return;
    const c = centroid(), s = spread();
    const st = { ...pan0.state };
    if (gesture.kind === 'orbit') {
      const dx = c.x - gesture.x0, dy = c.y - gesture.y0;
      st.az = pan0.state.az - dx * 0.0055;
      st.pitch = Math.max(0.18, Math.min(1.25, pan0.state.pitch + dy * 0.0045));
      rig.applyDirect(st);
      return;
    }
    if (pointers.size >= 2) {
      st.ld = pan0.state.ld - Math.log(s.d / pan0.s.d);
      st.az = pan0.state.az - (s.a - pan0.s.a);
    }
    rig.applyDirect(st);
    rig.update(0, camera, true);
    if (pan0.g) {
      const g = groundAt(c.x, c.y);
      if (g) {
        st.tx += pan0.g.x - g.x;
        st.tz += pan0.g.z - g.z;
        rig.applyDirect(st);
      }
    }
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { startPan('pan2'); return; }
    if (e.button === 2 || e.shiftKey) { startPan('orbit'); return; }
    startPan('pan1');
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      if (e.pointerType !== 'mouse') return;
      const g = groundAt(e.clientX, e.clientY);
      if (!g) { U.uHover.value.z = 0; mapUI.hoverReadout(null); return; }
      const c = cellOf(g);
      if (!inGrid(c)) { U.uHover.value.z = 0; mapUI.hoverReadout(null); return; }
      U.uHover.value.set(c[0], c[1], rig.alt() > 0.55 ? 1 : 0);
      mapUI.hoverReadout({ x: e.clientX, y: e.clientY, c, g });
      return;
    }
    p.x = e.clientX; p.y = e.clientY;
    if (!gesture) return;
    if (Math.hypot(e.clientX - gesture.x0, e.clientY - gesture.y0) > 4) gesture.moved = true;
    movePan();
  });

  function endPointer(e) {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!gesture) return;
    if (!gesture.moved && e.type === 'pointerup' && p && stations.active() === 'wildfire') {
      const g = groundAt(e.clientX, e.clientY);
      if (g) igniteCell(cellOf(g));
    }
    if (pointers.size === 0) { rig.release(); gesture = null; }
    else startPan('pan2');
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', () => { U.uHover.value.z = 0; mapUI.hoverReadout(null); });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (os.active && os.arrived()) return;
    const g = groundAt(e.clientX, e.clientY);
    const k = Math.exp((e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY) * (e.ctrlKey ? 0.01 : 0.0022));
    rig.zoomAbout(k, g);
  }, { passive: false });

  canvas.addEventListener('keydown', (e) => {
    if (e.key === '+' || e.key === '=') { e.preventDefault(); rig.zoomAbout(0.75, null); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); rig.zoomAbout(1.35, null); }
  });

  // ---------- Render Loop ----------
  let last = performance.now(), running = true, raf = 0;
  const frameTimes = [];
  let slowSince = 0;

  function frame(now) {
    raf = 0;
    const rawDt = Math.max(0.001, (now - last) / 1000);
    const dt = Math.min(0.05, rawDt);
    const rigDt = Math.min(0.1, rawDt);
    last = now;
    const t = (now - S.started) / 1000;

    if (S.swath < 1) S.swath = Math.min(1, Math.max(0, (t - 0.1) / 1.1));
    if (S.swath >= 0.45 && !S.seeded) {
      S.seeded = true;
      sim.spark(RIDGE_CELL[0], RIDGE_CELL[1], 1.2);
      S.forecastDirty = true;
      if (reduce.matches) stepMany(14);
    }

    const raining = now < S.rainPulseUntil;
    S.rain = raining ? Math.min(1, S.rain + dt / 0.4) : Math.max(0, S.rain - dt / 1.2);
    sim.state.rain = S.rain;

    rig.update(rigDt, camera, false);
    const alt = rig.alt();

    if (!reduce.matches && S.swath > 0.5) {
      const sps = 5.5 * (0.25 + 0.75 * smooth(0.45, 0.92, alt)) * (tier === 2 ? 0.7 : 1);
      S.acc += dt * sps;
      let n = 0;
      while (S.acc >= 1 && n < 4) {
        S.acc -= 1; n++;
        sim.step(); sim.stepH(); sim.stepH();
        if (S.rain > 0.05) { sim.stepH(); sim.stepH(); }
      }
      if (S.acc > 4) S.acc = 0;
    }

    if (S.model && (S.forecastDirty || sim.state.steps - S.lastForecastStep >= 6) && sim.state.steps !== S.lastForecastStep) {
      sim.forecast();
      S.forecastDirty = false;
      S.lastForecastStep = sim.state.steps;
    } else if (S.model && S.forecastDirty) {
      sim.forecast();
      S.forecastDirty = false;
    }
    sim.done();

    const ta = Math.atan2(wind.y, wind.x);
    let da = ta - windShown.a.v;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    windShown.a.to = windShown.a.v + da;
    windShown.m.to = Math.hypot(wind.x, wind.y);
    if (reduce.matches) { windShown.a.snap(); windShown.m.snap(); }
    else { windShown.a.step(rigDt); windShown.m.step(rigDt); }

    if (ringPulse.active && town.rings && town.rings.length >= 2) {
      ringPulse.elapsed += rigDt * 1000;
      const a = town.anchors['stealth-edtech'];
      const M = town.M;
      const specs = [900, 500];
      let anyVis = false;
      for (let i = 0; i < 2; i++) {
        const dur = specs[i];
        const u = Math.min(1, ringPulse.elapsed / dur);
        const rMesh = town.rings[i];
        if (u < 1 && !reduce.matches) {
          rMesh.visible = true;
          anyVis = true;
          const rad = (10 + u * 52) * M;
          rMesh.position.set(a.x, a.y + 1.5 * M, a.z);
          rMesh.scale.set(rad, rad, 1);
          rMesh.material.opacity = (1 - u) * 0.9;
        } else {
          rMesh.visible = false;
        }
      }
      if (!anyVis) ringPulse.active = false;
    }

    U.uFire.value = sim.tex.fire();
    U.uHydro.value = sim.tex.hydro();
    U.uPred.value = sim.tex.pred();
    U.uAlt.value = alt;
    U.uSwath.value = S.swath;
    U.uTime.value = t;
    U.uRain.value = S.rain;
    U.uWind.value.set(wind.x, wind.y);
    U.uModel.value += ((S.model ? 1 : 0) - U.uModel.value) * Math.min(1, dt * 10);
    U.uCam.value.copy(camera.position);

    const d = rig.dist();
    const ho = smooth(0.62, 0.92, alt);
    U.uFog.value.set(d * 5 + 0.004 + (d * 0.8 - d * 5 - 0.004) * ho, d * 38 + 0.05 + (d * 1.62 - d * 38 - 0.05) * ho);
    U.uFogColor.value.setRGB(...mix3([0.878, 0.906, 0.918], [0.86, 0.9, 0.925], 1 - smooth(0.3, 0.75, alt)));
    renderer.setClearColor(U.uFogColor.value);
    camera.near = Math.max(d * 0.02, 2e-7);
    camera.far = Math.min(60, d * 30 + 0.6);
    camera.updateProjectionMatrix();

    town.update(alt, t, camera);
    mapUI.frame(dt, t, alt);
    renderer.render(scene, camera);
    mapUI.afterRender(dt, t, alt);

    frameTimes.push(dt);
    if (frameTimes.length > 40) frameTimes.shift();
    const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
    if (avg > 1 / 45 && frameTimes.length >= 40) {
      if (!slowSince) slowSince = now;
      if (now - slowSince > 1500 && tier < 2) {
        tier++;
        renderer.setPixelRatio(TIERS[tier]);
        resize();
        frameTimes.length = 0;
        slowSince = 0;
        town.setTier(tier);
      }
    } else {
      slowSince = 0;
    }

    if (running) raf = requestAnimationFrame(frame);
  }

  function start() { if (!raf) { last = performance.now(); running = true; raf = requestAnimationFrame(frame); } }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  reduce.addEventListener('change', () => location.reload());
  start();

  window.__catchment2 = { sim, rig, S, wind, stations, sheet, os, mapUI, selectStation, tier: () => tier };
  window.__ready = true;
}

boot3D();

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
