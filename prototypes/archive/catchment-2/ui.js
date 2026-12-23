// Cartographic map markers, leader lines, top-right collar telemetry, and hover coordinate readout.
import { projects, experience } from '../../shared/content.js';
import { N, RIDGE, lakeZ } from '../catchment/world.js';

const SVGNS = 'http://www.w3.org/2000/svg';

export function createMapUI(ctx, { selectStation, os }) {
  const { THREE, rig, camera, heightAt, sim, town, S, wind, kmh, KM_PER_UNIT, lonlat, stageBox } = ctx;
  const overlay = document.getElementById('overlay');
  const placesEl = document.getElementById('places');
  const collarRead = document.getElementById('collar-read');
  const collarHome = document.getElementById('collar-home');
  const railEl = document.getElementById('rail');

  const proj = Object.fromEntries(projects.map((p) => [p.id, p]));
  const A = town.anchors;
  const P = [];

  function place(id, name, sub, anchor, band, offset, cls = '') {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'place ' + cls;
    b.dataset.id = id;
    b.innerHTML = `<span class="pn">${name}</span>${sub ? `<span class="ps">${sub}</span>` : ''}`;
    b.addEventListener('click', () => selectStation(id));
    placesEl.appendChild(b);

    const line = document.createElementNS(SVGNS, 'path');
    line.setAttribute('class', 'leader ' + cls);
    overlay.appendChild(line);

    const dot = document.createElementNS(SVGNS, 'circle');
    dot.setAttribute('r', cls === 'minor' ? '2.6' : '3.3');
    dot.setAttribute('class', 'anchor ' + cls);
    overlay.appendChild(dot);

    const p = { id, b, line, dot, anchor, band, offset, o: 0, w: 0, h: 0 };
    P.push(p);
    return p;
  }

  const ridgeY = heightAt(RIDGE.u, RIDGE.v + 0.05);
  const lakeU = 0.42;
  place('opensight', proj.opensight.name, proj.opensight.tag, new THREE.Vector3(A.opensight.x, A.opensight.top, A.opensight.z), [0.48, 1.01], { x: 24, y: -62, side: 'r' }, 'major');
  place('wildfire', proj.wildfire.name, proj.wildfire.tag, new THREE.Vector3(RIDGE.u, ridgeY, RIDGE.v + 0.05), [0.55, 1.01], { x: -24, y: -56, side: 'l' }, 'major');
  place('algae', proj.algae.name, proj.algae.tag, new THREE.Vector3(lakeU, heightAt(lakeU, lakeZ(lakeU)), lakeZ(lakeU)), [0.55, 1.01], { x: -18, y: 66, side: 'l' }, 'major');

  const expOffsets = {
    comsail: { x: 20, y: -48, side: 'r' },
    'stealth-edtech': { x: -22, y: -54, side: 'l' },
    rebase: { x: 20, y: 42, side: 'r' },
    armada: { x: 24, y: -28, side: 'r' },
    'vt-nlp': { x: -22, y: 36, side: 'l' },
    nomic: { x: -24, y: -18, side: 'l' }
  };
  for (const e of experience) {
    const a = A[e.id];
    if (!a) continue;
    const sub = e.metric ? (e.metric.from ? `${e.metric.from} to ${e.metric.to}` : `${e.metric.value} ${e.metric.label}`) : e.role;
    place(e.id, e.org, sub, new THREE.Vector3(a.x, a.top, a.z), [0.24, 0.65], expOffsets[e.id] || { x: 22, y: -38, side: 'r' }, 'minor');
  }

  collarHome.addEventListener('click', () => selectStation('overview'));

  let activeStation = 'overview';
  const isOverviewMode = (id) => id === 'overview' || id === 'projects' || id === 'experience';
  function setActiveStation(id) {
    activeStation = id;
    for (const p of P) {
      const on = p.id === id;
      p.b.classList.toggle('active', on);
      p.line.classList.toggle('active', on);
      p.dot.classList.toggle('active', on);
    }
    collarHome.hidden = isOverviewMode(id) && rig.alt() > 0.88;
  }

  let lastRead = 0;
  function frame(dt, t, alt) {
    if (t - lastRead > 0.14) {
      lastRead = t;
      const mins = sim.state.steps * 5;
      const clock = `T+${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
      const hKm = Math.max(0.001, rig.dist() * KM_PER_UNIT * Math.sin(rig.cur.pitch));
      const altTxt = hKm >= 1 ? `Alt ${hKm.toFixed(hKm < 10 ? 1 : 0)} km` : `Alt ${Math.round(hKm * 1000)} m`;
      collarRead.textContent = `${clock} · Wind ${kmh()} km/h · ${altTxt}`;
      collarHome.hidden = isOverviewMode(activeStation) && alt > 0.88;
    }
    os.frame(dt, t, alt);
  }

  const v = new THREE.Vector3();
  function afterRender(dt, t, alt) {
    const box = stageBox();
    const W = box.w, H = box.h;
    const osAmt = os.amount();
    const desktop = innerWidth > 760;
    const minX = desktop && railEl ? Math.min(W * 0.45, railEl.getBoundingClientRect().right + 12) : 6;
    const maxX = Math.max(minX + 40, W - 6);
    const minY = 6;
    const maxY = Math.max(minY + 30, H - 6);
    const offScale = W < 520 ? 0.56 : 1;

    for (const p of P) {
      v.copy(p.anchor).project(camera);
      const x = (v.x * 0.5 + 0.5) * W;
      const y = (-v.y * 0.5 + 0.5) * H;
      const inStage = v.z < 1 && x >= minX - 24 && x <= W + 16 && y >= -12 && y <= H + 12;
      const edgeFade = smooth(minX - 24, minX + 16, x) * smooth(-12, 18, y) * smooth(-12, 18, W - x) * smooth(-12, 18, H - y);
      const [a0, a1] = p.band;
      let o = inStage && S.swath >= swathAt(p.anchor)
        ? Math.min(smooth(a0 - 0.05, a0 + 0.03, alt), 1 - smooth(a1 - 0.04, a1 + 0.02, alt)) * edgeFade
        : 0;
      if (p.b.classList.contains('minor') && rig.path) o = 0;
      if (p.b === document.activeElement) o = v.z < 1 ? 1 : 0;
      if (os.active) o *= 1 - smooth(0.08, 0.35, osAmt);
      p.o += (o - p.o) * Math.min(1, dt * 10);

      if (!p.w) { p.w = p.b.offsetWidth; p.h = p.b.offsetHeight; }

      const off = p.offset;
      const rawBx = off.side === 'r' ? x + off.x * offScale : x + off.x * offScale - p.w;
      const rawBy = y + off.y * offScale - p.h;
      const bx = Math.max(minX, Math.min(maxX - p.w, rawBx));
      const by = Math.max(minY, Math.min(maxY - p.h, rawBy));
      const ruleX = off.side === 'r' ? bx : bx + p.w;
      const ruleY = by + p.h;

      p.b.style.transform = `translate3d(${bx.toFixed(1)}px,${by.toFixed(1)}px,0)`;
      p.b.style.opacity = p.o.toFixed(3);
      p.b.style.pointerEvents = p.o < 0.3 ? 'none' : 'auto';

      const endX = off.side === 'r' ? bx + p.w : bx;
      p.line.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)} L${ruleX.toFixed(1)} ${ruleY.toFixed(1)} L${endX.toFixed(1)} ${ruleY.toFixed(1)}`);
      p.line.style.opacity = p.dot.style.opacity = p.o.toFixed(3);
      p.dot.setAttribute('cx', x.toFixed(1));
      p.dot.setAttribute('cy', y.toFixed(1));
    }
  }

  function swathAt(p) {
    const i = ((p.x + 1) / 2) * N, j = ((p.z + 1) / 2) * N;
    return (Math.floor((N - 1 - j) / 32) + (i / N) * 0.94) / 8 + 0.02;
  }

  // Hover 375 m pixel coordinate readout
  const hr = document.createElement('div');
  hr.className = 'pixel mono';
  hr.setAttribute('aria-hidden', 'true');
  document.body.appendChild(hr);
  function hoverReadout(h) {
    if (!h || rig.alt() < 0.55 || os.active) { hr.style.opacity = 0; return; }
    const [lat, lon] = lonlat(((h.c[0] + 0.5) / N) * 2 - 1, ((h.c[1] + 0.5) / N) * 2 - 1);
    hr.textContent = `${lat.toFixed(3)}°N ${Math.abs(lon).toFixed(3)}°W`;
    hr.style.transform = `translate3d(${h.x + 14}px,${h.y + 12}px,0)`;
    hr.style.opacity = 1;
  }

  return {
    frame,
    afterRender,
    hoverReadout,
    setActiveStation,
    resize: () => { for (const p of P) p.w = 0; }
  };
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
