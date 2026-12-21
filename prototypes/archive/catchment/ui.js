// Everything in the DOM: place captions with leader lines, the instrument cluster, the drag arrow, the sheet.
import * as THREE from 'three';
import { projects, experience } from '../../shared/content.js';
import { N, RIDGE, lakeZ, TOWN } from './world.js';
import { pitchFor } from './rig.js';
import { createDoc } from './doc.js';
import { createOpenSight } from './opensight.js';

const $ = (s) => document.querySelector(s);
const SVGNS = 'http://www.w3.org/2000/svg';

export function createUI(ctx) {
  const { rig, camera, heightAt, sim, town, U, S, wind, say, reduce, homeView, windShown, kmh, KM_PER_UNIT, lonlat } = ctx;
  const overlay = $('#overlay'), placesEl = $('#places');
  const proj = Object.fromEntries(projects.map((p) => [p.id, p]));
  const exp = Object.fromEntries(experience.map((e) => [e.id, e]));

  if (!ctx.renderer) {
    const doc = createDoc(ctx, { flyProject() {}, flyOpenSight() {}, flyBuilding() {}, rain() {}, toggleModel() {}, os: { active: false, back() {} } });
    document.querySelectorAll('.blaze').forEach((b) => b.addEventListener('click', () => doc.open(b.dataset.open, { dim: false, from: b })));
    $('#skip').addEventListener('click', (e) => { e.preventDefault(); doc.open('top', { dim: false }); });
    return { frame() {}, afterRender() {}, windArrow() {}, hoverReadout() {}, rain() {}, toggleModel() {}, userInput() {}, swathDone() {}, resize() {}, doc, os: null };
  }

  // ---------- places: every one is a real button in tab order ----------
  const A = town.anchors;
  const P = [];
  function place(id, name, sub, anchor, band, offset, action, cls = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'place ' + cls; b.dataset.id = id;
    b.innerHTML = `<span class="pn">${name}</span>${sub ? `<span class="ps">${sub}</span>` : ''}`;
    b.addEventListener('click', action);
    placesEl.appendChild(b);
    const line = document.createElementNS(SVGNS, 'path'); line.setAttribute('class', 'leader ' + cls); overlay.appendChild(line);
    const dot = document.createElementNS(SVGNS, 'circle'); dot.setAttribute('r', 3.2); dot.setAttribute('class', 'anchor ' + cls); overlay.appendChild(dot);
    const p = { id, b, line, dot, anchor, band, offset, o: 0, w: 0, h: 0 };
    P.push(p); return p;
  }
  const ridgeY = heightAt(RIDGE.u, RIDGE.v + 0.05);
  const lakeU = 0.42;
  place('opensight', proj.opensight.name, proj.opensight.tag, new THREE.Vector3(A.opensight.x, A.opensight.top, A.opensight.z), [0.5, 1.01], { x: 26, y: -74, side: 'r' }, () => flyOpenSight(), 'major');
  place('wildfire', proj.wildfire.name, proj.wildfire.tag, new THREE.Vector3(RIDGE.u, ridgeY, RIDGE.v + 0.05), [0.6, 1.01], { x: -30, y: -70, side: 'l' }, () => flyProject('wildfire'), 'major');
  Object.assign(P[P.length - 1], { offsetP: { x: -16, y: -12, side: 'l' } });
  place('algae', proj.algae.name, proj.algae.tag, new THREE.Vector3(lakeU, heightAt(lakeU, lakeZ(lakeU)), lakeZ(lakeU)), [0.6, 1.01], { x: -20, y: 78, side: 'l' }, () => flyProject('algae'), 'major');
  Object.assign(P[P.length - 1], { offsetP: { x: 30, y: -34, side: 'r' }, anchorP: new THREE.Vector3(0.3, heightAt(0.3, lakeZ(0.3)), lakeZ(0.3)) });
  const expOffsets = { comsail: { x: 22, y: -52, side: 'r' }, 'stealth-edtech': { x: -24, y: -60, side: 'l' }, rebase: { x: 24, y: 46, side: 'r' }, armada: { x: 30, y: -30, side: 'r' }, 'vt-nlp': { x: -26, y: 40, side: 'l' }, nomic: { x: -30, y: -20, side: 'l' } };
  for (const e of experience) {
    const a = A[e.id]; if (!a) continue;
    place(e.id, e.org, e.metric ? metricText(e) : e.role, new THREE.Vector3(a.x, a.top, a.z), [0.28, 0.64], expOffsets[e.id] || { x: 24, y: -40, side: 'r' }, () => flyBuilding(e.id), 'minor');
  }
  function metricText(e) { const m = e.metric; return m.from ? `${m.from} to ${m.to}` : `${m.value} ${m.label}`; }

  // ---------- the statement under the name ----------
  const lineEl = $('#line'), roleEl = $('#role-line');
  // projects.js decides the copy; the line is the person's own
  import('../../shared/content.js').then(({ person, copy }) => {
    roleEl.textContent = copy.person?.short || `${person.role}, ${person.org}`;
    lineEl.textContent = person.line;
  });

  // ---------- instruments ----------
  const rainBtn = $('#rain'), modelBtn = $('#model'), resetBtn = $('#reset'), stepBtn = $('#step');
  const fill = rainBtn.querySelector('.fill');
  function rain(on) {
    S.rainHeld = on; rainBtn.setAttribute('aria-pressed', on);
    if (on) say('Rain. Runoff carries ash from the burn scar down the streams into the lake.');
    if (on && reduce.matches) { ctx.stepMany(6); S.rainHeld = false; setTimeout(() => rainBtn.setAttribute('aria-pressed', 'false'), 300); }
  }
  rainBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); rainBtn.setPointerCapture(e.pointerId); rain(true); });
  rainBtn.addEventListener('pointerup', () => rain(false));
  rainBtn.addEventListener('pointercancel', () => rain(false));
  rainBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  rainBtn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); rain(true); } });
  rainBtn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); rain(false); } });
  function toggleModel() {
    S.model = !S.model; S.forecastDirty = true; modelBtn.setAttribute('aria-pressed', S.model);
    say(S.model ? 'Model forecast shown. Lines mark where the model expects the fire front in one, two and three hours.' : 'Model forecast hidden.');
  }
  modelBtn.addEventListener('click', toggleModel);
  resetBtn.addEventListener('click', () => { sim.reset(); sim.done(); S.forecastDirty = true; say('Valley reset. No fire, clear lake.'); });
  if (reduce.matches) { stepBtn.hidden = false; rainBtn.querySelector('span:last-child').textContent = 'Rain 30 min'; }
  stepBtn.addEventListener('click', () => { ctx.stepMany(12); const s = sim.summary(); sim.done(); say(`One hour later. ${s ? Math.round(s.burning) + ' pixels burning, ' + Math.round(s.burnt) + ' burned.' : ''}`); });

  // compass + readouts
  const needle = $('#needle'), shaft = $('#shaft'), head = $('#head'), rose = $('#rose');
  const instruments = $('#instruments');
  const rClock = $('#r-clock'), rWind = $('#r-wind'), rAlt = $('#r-alt');
  let lastRead = 0;
  function frame(dt, t, alt) {
    const ax = rig.screenAxes();
    // world (grid) vector -> screen angle: x right, y down
    const toScreen = (gx, gz) => Math.atan2(-(gx * ax.up.x + gz * ax.up.z), gx * ax.right.x + gz * ax.right.z);
    const north = toScreen(0, -1);
    rose.setAttribute('transform', `rotate(${(north * 180) / Math.PI + 90})`);
    const a = windShown.a.v, m = windShown.m.v;
    const sa = toScreen(Math.cos(a), Math.sin(a));
    const len = 10 + Math.min(1.3, m) * 18;
    needle.setAttribute('transform', `rotate(${(sa * 180) / Math.PI + 90})`);
    shaft.setAttribute('y2', -len); head.setAttribute('transform', `translate(0 ${-len + 30})`);
    if (t - lastRead > 0.12) {
      lastRead = t;
      const mins = sim.state.steps * 5;
      rClock.textContent = `T+${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
      rWind.textContent = `Wind ${kmh()} km/h`;
      const altKm = (camera.position.y - heightAt(camera.position.x, camera.position.z)) * KM_PER_UNIT / 6 + 0.0; // true metres, undoing the 6x relief
      const hKm = Math.max(0.001, rig.dist() * KM_PER_UNIT * Math.sin(rig.cur.pitch));
      rAlt.textContent = hKm >= 1 ? `Alt ${hKm.toFixed(hKm < 10 ? 1 : 0)} km` : `Alt ${Math.round(hKm * 1000)} m`;
    }
    document.documentElement.style.setProperty('--alt', alt.toFixed(3));
    document.documentElement.style.setProperty('--os', os.amount().toFixed(3));
    instruments.style.visibility = os.amount() > 0.85 ? 'hidden' : '';
    os.frame(dt, t, alt);
  }

  // ---------- captions follow the land ----------
  const v = new THREE.Vector3();
  const titleEl = $('#title');
  function afterRender(dt, t, alt) {
    const W = innerWidth, H = innerHeight;
    for (const p of P) {
      const pt0 = innerWidth < innerHeight;
      v.copy((pt0 && p.anchorP) || p.anchor).project(camera);
      const vis = v.z < 1 && v.x > -1.2 && v.x < 1.2 && v.y > -1.2 && v.y < 1.2;
      const [a0, a1] = p.band;
      let o = vis && S.swath >= swathAt(p.anchor) ? Math.min(smooth(a0 - 0.05, a0 + 0.03, alt), 1 - smooth(a1 - 0.04, a1 + 0.02, alt)) : 0;
      if (p.b.classList.contains('minor') && rig.path) o = 0; // town captions wait until the camera settles
      if (p.b === document.activeElement) o = vis ? 1 : 0;
      if (os.active && p.id !== 'opensight') o *= 1 - os.amount();
      if (os.active && p.id === 'opensight') o *= 1 - smooth(0.2, 0.5, os.amount());
      p.o += (o - p.o) * Math.min(1, dt * 9);
      const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
      if (!p.w) { p.w = p.b.offsetWidth; p.h = p.b.offsetHeight; }
      const off = (innerWidth < innerHeight && p.offsetP) || p.offset;
      const bx = off.side === 'r' ? x + off.x : x + off.x - p.w, by = y + off.y - p.h;
      const ruleX = off.side === 'r' ? bx : bx + p.w, ruleY = by + p.h;
      p.b.style.transform = `translate3d(${bx.toFixed(1)}px,${by.toFixed(1)}px,0)`;
      p.b.style.opacity = p.o.toFixed(3);
      // always in tab order (focus reveals it), but never catches a drag meant for the map while faded
      p.b.style.pointerEvents = p.o < 0.3 ? 'none' : 'auto';
      const endX = off.side === 'r' ? bx + p.w : bx;
      p.line.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)} L${ruleX.toFixed(1)} ${ruleY.toFixed(1)} L${endX.toFixed(1)} ${ruleY.toFixed(1)}`);
      p.line.style.opacity = p.dot.style.opacity = p.o.toFixed(3);
      p.dot.setAttribute('cx', x.toFixed(1)); p.dot.setAttribute('cy', y.toFixed(1));
    }
    // statement beneath the draped name (in portrait the title sits in the collar instead, like a quad's title block)
    const pt = innerWidth < innerHeight && innerWidth < 760;
    document.body.classList.toggle('portrait', pt);
    ctx.nameMesh.visible = !pt;
    if (pt) return;
    v.copy(ctx.nameMesh.userData.mid).project(camera);
    const to = S.swath > 0.6 ? 1 - smooth(0.72, 0.86, 1 - alt + 0.0) : 0;
    const nx = (v.x * 0.5 + 0.5) * W, ny = (-v.y * 0.5 + 0.5) * H;
    titleEl.style.transform = `translate3d(${nx.toFixed(1)}px,${(ny + 28).toFixed(1)}px,0) translateX(-50%)`;
    titleEl.style.opacity = (to * (v.z < 1 ? 1 : 0) * (1 - os.amount())).toFixed(3);
  }
  // captions appear when the scanner has painted their pixel
  function swathAt(p) {
    const i = ((p.x + 1) / 2) * N, j = ((p.z + 1) / 2) * N;
    return (Math.floor((N - 1 - j) / 32) + (i / N) * 0.94) / 8 + 0.02;
  }

  // ---------- drag arrow (1:1 with the finger) ----------
  const arrow = document.createElementNS(SVGNS, 'g'); arrow.setAttribute('class', 'windarrow'); arrow.innerHTML = '<path class="halo"/><path class="ink"/><text class="mono"></text>'; overlay.appendChild(arrow);
  const [aHalo, aInk, aText] = arrow.children;
  function windArrow(d) {
    if (!d) { arrow.style.display = 'none'; return; }
    arrow.style.display = '';
    const ang = Math.atan2(d.y - d.y0, d.x - d.x0), L = Math.hypot(d.x - d.x0, d.y - d.y0);
    const hx = d.x, hy = d.y, k = Math.min(16, 6 + L * 0.06);
    const p = `M${d.x0} ${d.y0} L${hx} ${hy} M${hx - k * Math.cos(ang - 0.42)} ${hy - k * Math.sin(ang - 0.42)} L${hx} ${hy} L${hx - k * Math.cos(ang + 0.42)} ${hy - k * Math.sin(ang + 0.42)}`;
    aHalo.setAttribute('d', p); aInk.setAttribute('d', p);
    aText.setAttribute('x', hx + 14 * Math.cos(ang) + (Math.cos(ang) < 0 ? -64 : 0)); aText.setAttribute('y', hy + 14 * Math.sin(ang) + 4);
    aText.textContent = `${kmh()} km/h`;
  }
  windArrow(null);

  // hover pixel readout: the 375 m pixel under the pointer, its coordinates
  const hr = document.createElement('div'); hr.className = 'pixel mono'; hr.setAttribute('aria-hidden', 'true'); document.body.appendChild(hr);
  function hoverReadout(h) {
    if (!h || rig.alt() < 0.55) { hr.style.opacity = 0; return; }
    const [lat, lon] = lonlat(((h.c[0] + 0.5) / N) * 2 - 1, ((h.c[1] + 0.5) / N) * 2 - 1);
    hr.textContent = `${lat.toFixed(3)}°N ${Math.abs(lon).toFixed(3)}°W`;
    hr.style.transform = `translate3d(${h.x + 16}px,${h.y + 14}px,0)`; hr.style.opacity = 1;
  }

  // ---------- flights ----------
  const L = Math.log;
  function flyProject(id, { low = false } = {}) {
    S.firstAct = true;
    if (id === 'wildfire') {
      rig.fly([{ tx: RIDGE.u + 0.05, tz: RIDGE.v + 0.12, lift: 0, ld: L(0.62), az: portraitAz(0.25), pitch: 0.78 }], { k: 14, reduce: reduce.matches, tag: 'wildfire' });
      doc.open('wildfire', { dim: false });
    } else if (id === 'algae') {
      rig.fly([{ tx: low ? 0.32 : 0.5, tz: lakeZ(low ? 0.32 : 0.5) + (low ? 0.01 : 0.03), lift: 0, ld: L(low ? 0.13 : 0.42), az: portraitAz(-0.15), pitch: low ? 0.95 : 0.82 }], { k: 14, reduce: reduce.matches, tag: 'algae' });
      if (!low) doc.open('algae', { dim: false });
    }
  }
  function flyBuilding(id) {
    const a = A[id]; S.firstAct = true;
    rig.fly([{ tx: a.x, tz: a.z + 0.0004, lift: 0, ld: L(0.0055), az: -0.21 + 0.5, pitch: 0.5 }], { k: 12, reduce: reduce.matches, tag: id });
    doc.open(id, { dim: false });
  }
  const portraitAz = (a) => (innerWidth < innerHeight ? Math.PI / 2 + a * 0.3 : a);

  // ---------- OpenSight: orbit to street to screen ----------
  const os = createOpenSight(ctx, { say });
  function flyOpenSight() { S.firstAct = true; doc.close(true); os.fly(); }

  // ---------- the document sheet ----------
  const doc = createDoc(ctx, { flyProject, flyOpenSight, flyBuilding, rain, toggleModel, os });
  document.querySelectorAll('.blaze').forEach((b) => b.addEventListener('click', () => doc.open(b.dataset.open, { dim: true, from: b })));
  $('#skip').addEventListener('click', (e) => { e.preventDefault(); doc.open('top', { dim: true }); });

  // Escape: close the sheet first, then retrace the camera
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (doc.isOpen()) { doc.close(); return; }
    if (os.active) { os.back(); return; }
    const r = rig.retrace(reduce.matches);
    if (r) say('Flying back the way you came.');
  });

  function userInput() { if (os.active && os.amount() > 0.02 && !os.flying()) {} }
  function swathDone() { $('#hint').classList.add('on'); document.body.classList.add('painted'); }
  function resize() { for (const p of P) p.w = 0; os.resize(); doc.resize(); }

  return { frame, afterRender, windArrow, hoverReadout, rain, toggleModel, userInput, swathDone, resize, doc, os };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
