// Rotor: navigate by kind. One document, one cursor, one dial, one camera.
import { person, education, experience, skills, projects, awards, contact, copy, leadership, stack } from '../../shared/content.js';
import { buildFigure, buildLive, specFor, sound } from './figures.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mod = (n, m) => ((n % m) + m) % m;

const KINDS = [
  { id: 'all', name: 'All', key: '0', unit: 'items' },
  { id: 'numbers', name: 'Numbers', key: '1', unit: 'numbers' },
  { id: 'projects', name: 'Projects', key: '2', unit: 'projects' },
  { id: 'roles', name: 'Roles', key: '3', unit: 'roles' },
  { id: 'code', name: 'Code', key: '4', unit: 'code items' },
  { id: 'reach', name: 'Reach', key: '5', unit: 'ways to reach me' },
];
const N = KINDS.length;

// ---------------------------------------------------------------- document
const find = (arr, re) => (arr || []).find((s) => re.test(s));
const byId = (id) => experience.find((e) => e.id === id);
const proj = (id) => projects.find((p) => p.id === id);
const SEC = copy.site?.sections || {};
const nums = (copy.numbers || []).map((n, i) => ({ ...n, i }));
const numsFor = (ref) => nums.filter((n) => n.ref === ref);

function it(tag, kinds, inner, { cls = '', say = '', attrs = '' } = {}) {
  const k = ['all', ...kinds].join(' ');
  return `<${tag} class="it ${cls}" data-k="${k}"${say ? ` data-say="${esc(say)}"` : ''} ${attrs}><span class="kmark" aria-hidden="true"></span>${inner}</${tag}>`;
}
const to = '<span class="to">to</span>';
function figItem(n) {
  const spec = specFor(n);
  const val = esc(n.figure).replace(' to ', to);
  return it('figure', ['numbers'], `<p class="val">${val}</p>${spec.type !== 'none' ? '<div class="viz" aria-hidden="true"></div>' : ''}<figcaption>${esc(n.line)}${spec.key ? `<span class="key">${esc(spec.key)}</span>` : ''}</figcaption>`, { cls: 'num', say: `${n.figure}. ${n.line}`, attrs: `data-n="${n.i}"` });
}
const figsOf = (ref) => numsFor(ref).map(figItem).join('\n');
const linkItem = (kinds, href, label, say, cls = '') => it('p', kinds, `<a href="${esc(href)}">${esc(label)}</a>`, { cls, say });

function buildDoc() {
  const h = [];
  const P = copy.person || {};
  const nameLine = P.nameLine || `${person.name}. ${person.role}, ${person.org}.`;
  const roleLine = nameLine.startsWith(person.name) ? nameLine.slice(person.name.length).replace(/^\.\s*/, '') : `${person.role}, ${person.org}.`;
  h.push(it('header', [], `<h1>${esc(person.name)}.</h1><p class="role">${esc(roleLine)}</p>`, { cls: 'intro', say: `${nameLine} Heading.` }));
  h.push(it('p', [], esc(P.line || person.line), { cls: 'lede' }));
  if (P.story) h.push(it('p', [], esc(P.story)));
  if (P.method) h.push(it('p', [], esc(P.method)));
  if (P.now?.items?.length) {
    h.push(`<section id="now" aria-labelledby="h-now">`);
    h.push(it('h2', [], esc(copy.site?.status?.current || 'Now'), { attrs: 'id="h-now" tabindex="-1"' }));
    for (const x of P.now.items) h.push(it('p', [], esc(x)));
    h.push(`</section>`);
  }
  h.push(it('p', [], `Based in ${esc(person.based)}.`, { cls: 'based' }));

  // Experience
  h.push(`<section id="experience" aria-labelledby="h-exp">`);
  h.push(it('h2', [], esc(SEC.experience || 'Experience'), { attrs: 'id="h-exp" tabindex="-1"' }));
  for (const e of experience) {
    const say = `${e.org}. ${e.role}. ${e.dates.replace('–', ' to ')}.${e.orgNote ? ' ' + e.orgNote + '.' : ''}`;
    h.push(`<article class="role" id="r-${e.id}">`);
    h.push(it('div', ['roles'], `<h3>${esc(e.org)}</h3><p class="meta">${esc(e.role)}. <span class="dates">${esc(e.dates)}</span></p>${e.orgNote ? `<p class="note">${esc(e.orgNote)}</p>` : ''}${e.earlier ? `<p class="note">Earlier: ${esc(e.earlier.role)}, <span class="dates">${esc(e.earlier.dates)}</span></p>` : ''}`, { cls: 'role-head', say }));
    const body = copy.experience?.[e.id]?.story || copy.experience?.[e.id]?.line || e.text;
    if (body) h.push(it('p', [], esc(body)));
    h.push(figsOf(e.id));
    h.push(`</article>`);
  }
  h.push(`</section>`);

  // Projects
  h.push(`<section id="projects" aria-labelledby="h-proj">`);
  h.push(it('h2', [], esc(SEC.projects || 'Projects'), { attrs: 'id="h-proj" tabindex="-1"' }));
  for (const p of projects) {
    const cp = copy.projects?.[p.id] || {};
    h.push(`<article class="proj" id="p-${p.id}">`);
    const live = `<div class="live" data-live="${p.id}"><div class="live-in"><div class="live-pad" data-live-body="${p.id}"></div></div></div>`;
    h.push(it('div', ['projects'], `<h3>${esc(p.name)}</h3><p class="meta">${esc(p.tier)}. <span class="dates">${esc(p.dates || '')}</span></p><p class="body">${esc(cp.line || p.oneLine)}</p>${live}<button type="button" class="live-btn" data-open-live="${p.id}" aria-expanded="false">Run the ${esc(p.name)} figure</button>`, { cls: 'proj-head', say: `${p.name}. ${p.tier} project. ${cp.line || p.oneLine}`, attrs: `data-proj="${p.id}"` }));
    if (cp.story) h.push(it('p', [], esc(cp.story)));
    if (cp.recognition) h.push(it('p', [], esc(cp.recognition)));
    if (cp.team) h.push(it('p', [], esc(cp.team), { cls: 'note' }));
    h.push(figsOf(p.id));
    if (cp.status) h.push(it('p', [], esc(cp.status), { cls: 'note' }));
    h.push(it('p', ['code'], `<b>Stack.</b> ${p.stack.map(esc).join(', ')}.`, { cls: 'skills-line', say: `${p.name} stack. ${p.stack.join(', ')}.` }));
    const repo = p.links?.repo || p.url;
    if (repo) h.push(linkItem(['code'], repo, repo.replace('https://', ''), `${p.name} repository on GitHub. Link.`, 'repo'));
    if (p.links?.demo) h.push(linkItem(['code'], p.links.demo, cp.demoLabel || 'Demo video', `${cp.demoLabel || 'Demo video'}. Link.`, 'repo'));
    h.push(`</article>`);
  }
  h.push(`</section>`);

  // Public impact
  if (leadership?.length) {
    h.push(`<section id="impact" aria-labelledby="h-imp">`);
    h.push(it('h2', [], esc(SEC.leadership || 'Public impact'), { attrs: 'id="h-imp" tabindex="-1"' }));
    for (const l of leadership) {
      const cl = copy.leadership?.[l.id] || {};
      h.push(`<article class="role" id="l-${l.id}">`);
      h.push(it('div', ['roles'], `<h3>${esc(l.name)}</h3><p class="meta">${esc(l.role)}. <span class="dates">${esc(l.dates)}</span></p><p class="note">${esc(l.place)}</p>`, { cls: 'role-head', say: `${l.name}. ${l.role}. ${l.dates.replace('–', ' to ')}.` }));
      h.push(it('p', [], esc(cl.story || cl.line || l.text)));
      h.push(figsOf(l.id));
      h.push(`</article>`);
    }
    h.push(`</section>`);
  }

  // Awards
  h.push(`<section id="awards" aria-labelledby="h-aw">`);
  h.push(it('h2', [], esc(SEC.awards || 'Awards'), { attrs: 'id="h-aw" tabindex="-1"' }));
  for (const a of awards) {
    const line = copy.awards?.[a.id]?.line || a.text;
    h.push(it('p', [], `<b>${esc(a.name)}.</b> ${esc(line)}`, { cls: 'award', say: `${a.name}. ${line}` }));
  }
  h.push(`</section>`);

  // Education
  h.push(`<section id="education" aria-labelledby="h-ed">`);
  h.push(it('h2', [], esc(SEC.education || 'Education'), { attrs: 'id="h-ed" tabindex="-1"' }));
  for (const e of education) h.push(it('div', [], `<h3>${esc(e.school)}</h3><p class="meta">${esc(e.standing)}. ${esc(e.degree)}.</p><p class="note">${esc(e.graduation)}. ${esc(e.place)}. ${esc(e.note)}</p>`, { cls: 'role-head', say: `${e.school}. ${e.standing}. ${e.degree}. ${e.graduation}. ${e.note}` }));
  h.push(`</section>`);

  // Stack
  h.push(`<section id="skills" aria-labelledby="h-sk">`);
  h.push(it('h2', [], 'Stack', { attrs: 'id="h-sk" tabindex="-1"' }));
  for (const [k, v] of Object.entries(stack || skills)) if (Array.isArray(v) && k !== 'src') h.push(it('p', ['code'], `<b>${esc(k)}.</b> ${v.map(esc).join(', ')}.`, { cls: 'skills-line', say: `${k}. ${v.join(', ')}.` }));
  h.push(`</section>`);

  // Contact
  const CL = copy.site?.contact || {};
  h.push(`<section id="contact" aria-labelledby="h-ct">`);
  h.push(it('h2', [], esc(SEC.contact || 'Contact'), { attrs: 'id="h-ct" tabindex="-1"' }));
  h.push(it('p', ['reach'], `<a href="mailto:${esc(contact.email)}" id="emailLink">${esc(contact.email)}</a>`, { cls: 'reach-item', say: `${CL.email || 'Email'}. ${contact.email}. Link.` }));
  h.push(linkItem(['reach', 'code'], contact.github, CL.github || 'GitHub', `GitHub. ${contact.github.replace('https://', '')}. Link.`, 'reach-item'));
  h.push(linkItem(['reach'], contact.linkedin, CL.linkedin || 'LinkedIn', `LinkedIn. ${contact.linkedin.replace('https://www.', '')}. Link.`, 'reach-item'));
  h.push(it('p', ['reach'], `<button type="button" data-go="resume">Résumé</button>`, { cls: 'reach-item', say: 'Résumé. One page, printable. Button.' }));
  h.push(`</section>`);

  h.push(it('p', [], 'This page moves like the VoiceOver rotor. Turn the dial to choose a kind of thing, then flick to step through every item of that kind. Set in Atkinson Hyperlegible Next and Mono, drawn by the Braille Institute for low-vision readers.', { cls: 'colophon' }));
  return h.join('\n');
}

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const doc = $('#doc');
doc.insertAdjacentHTML('beforeend', buildDoc());
const items = [...doc.querySelectorAll('.it')];
const lists = Object.fromEntries(KINDS.map((k) => [k.id, items.filter((el) => el.dataset.k.split(' ').includes(k.id))]));
// Numbers follow the curated recruiter path, not page order: the camera flies between them.
lists.numbers.sort((a, b) => +a.dataset.n - +b.dataset.n);
const figs = new Map();
for (const el of doc.querySelectorAll('[data-n]')) { const v = el.querySelector('.viz'); if (v) figs.set(el, buildFigure(specFor(nums[+el.dataset.n]), v)); }
const lives = new Map();
for (const el of doc.querySelectorAll('[data-live-body]')) lives.set(el.dataset.liveBody, buildLive(el.dataset.liveBody, el, proj(el.dataset.liveBody)));

// ---------------------------------------------------------------- springs
class Spring {
  constructor(v, k, zeta) { this.v = v; this.to = v; this.vel = 0; this.set(k, zeta); }
  set(k, zeta) { this.k = k; this.c = 2 * zeta * Math.sqrt(k); return this; }
  step(dt) { const a = this.k * (this.to - this.v) - this.c * this.vel; this.vel += a * dt; this.v += this.vel * dt; }
  rest(eps) { return Math.abs(this.to - this.v) < eps && Math.abs(this.vel) < eps * 8; }
  snap() { this.v = this.to; this.vel = 0; }
}

// ---------------------------------------------------------------- geometry
const ui = { cap: $('.caption'), dock: $('#dock'), direct: $('.direct') };
let view = { w: innerWidth, h: innerHeight };
let frameRect = { x: 0, y: 0, w: innerWidth, h: innerHeight, cx: innerWidth / 2, cy: innerHeight / 2 };
let mobile = false;
function measureFrame() {
  view = { w: innerWidth, h: innerHeight };
  mobile = innerWidth <= 720;
  const cap = ui.cap.getBoundingClientRect(), dock = ui.dock.getBoundingClientRect(), dir = ui.direct.getBoundingClientRect();
  let top, bottom, left = 0, right = view.w;
  if (mobile) { top = cap.bottom + 8; bottom = dock.top - 6; }
  else { top = dir.bottom + 6; bottom = cap.top - 6; right = dock.left - 12; }
  frameRect = { x: left, y: top, w: right - left, h: bottom - top, cx: (left + right) / 2, cy: (top + bottom) / 2 };
}
function rectOf(el) {
  let x = 0, y = 0, e = el;
  while (e && e !== doc) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

// ---------------------------------------------------------------- state
const settings = { sound: false, zoom: true, keys: true, theme: 'std' };
let cur = items[0];          // element the cursor holds
let kindIdx = 0;             // selected detent
let mode = 'free';           // 'focus': camera follows cursor; 'free': native scroll
const ZMAX = () => (mobile ? 1.7 : 2.4);
const cam = { x: new Spring(0, 70, 1), y: new Spring(0, 70, 1), z: new Spring(1, 60, 1), off: new Spring(0, 90, 1) };
const box = { x: new Spring(0, 360, 0.68), y: new Spring(0, 360, 0.68), w: new Spring(0, 360, 0.74), h: new Spring(0, 360, 0.74) };
let T0 = 0, L0 = 0, expectScroll = -1, lastDist = 0, camMoving = false;
const cursorEl = $('#cursor');

function naturalX() { return frameRect.cx - L0; }
function placeCameraFree() { cam.off.v = cam.off.to = 0; cam.y.v = cam.y.to = scrollY + frameRect.cy - T0; cam.x.v = cam.x.to = naturalX(); }
function layoutOrigin() { T0 = doc.offsetTop + doc.parentElement.offsetTop; L0 = doc.offsetLeft; }

function focusTarget() {
  const r = rectOf(cur);
  const pad = 26;
  let zf = Math.min(frameRect.w * 0.9 / (r.w + pad * 2), frameRect.h * 0.82 / (r.h + pad * 2), ZMAX());
  zf = settings.zoom ? Math.max(1, zf) : 1;
  const cy = r.y + Math.min(r.h / 2, (frameRect.h * 0.42) / zf);
  return { r, zf, cx: r.x + r.w / 2, cy };
}

// ---------------------------------------------------------------- dial physics
const dial = {
  u: 0, vel: 0, target: 0, drag: null, k: 230, zeta: 0.56,
  sel() { return mod(Math.round(this.u), N); },
};
const knurl = $('#knurl');
(function drawKnurl() {
  let s = '<circle r="97" fill="none" stroke="currentColor" stroke-opacity="0.18" stroke-width="1.2"/>';
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2, r0 = i % 12 === 0 ? 86 : 91, r1 = 97;
    s += `<line x1="${Math.sin(a) * r0}" y1="${-Math.cos(a) * r0}" x2="${Math.sin(a) * r1}" y2="${-Math.cos(a) * r1}" stroke="currentColor" stroke-opacity="${i % 12 === 0 ? 0.9 : 0.42}" stroke-width="${i % 12 === 0 ? 2.6 : 1.4}" stroke-linecap="round"/>`;
  }
  knurl.innerHTML = s;
})();
const ring = $('#dialRing');
const labs = KINDS.map((k, i) => { const s = document.createElement('span'); s.className = 'lab'; s.textContent = k.name; s.dataset.i = i; $('#dial').insertBefore(s, $('.hub')); return s; });
let labW = [];

function drawDial() {
  const u = dial.u;
  // Visual detent: the ring lingers near each stop and hurries between them.
  const ud = reduce.matches ? u : u - (0.16 / (2 * Math.PI)) * Math.sin(2 * Math.PI * u);
  knurl.style.transform = `rotate(${ud * 60}deg)`;
  const R = ui.dock.offsetWidth / 2, rr = R - (mobile ? 30 : 37);
  labs.forEach((el, i) => {
    let a = (ud - i) * 60; a = ((a + 180) % 360 + 360) % 360 - 180;
    const rad = (a * Math.PI) / 180;
    const x = Math.sin(rad) * rr, y = -Math.cos(rad) * rr;
    const near = 1 - Math.min(1, Math.abs(a) / 60);
    // engraved on the ring: text follows the circle, and turns over on the lower half so it never reads upside down
    const rot = Math.abs(a) > 90 ? a + 180 : a;
    el.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${(0.94 + near * 0.16).toFixed(3)})`;
    el.style.opacity = (0.78 + near * 0.22).toFixed(2);
  });
}

// ---------------------------------------------------------------- rAF loop
let raf = 0, last = 0;
function kick() { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } }
function tick(now) {
  raf = 0;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const snap = reduce.matches;
  let busy = false;

  // dial
  if (!dial.drag) {
    if (snap) { dial.u = dial.target; dial.vel = 0; }
    else {
      const n = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / n, c = 2 * dial.zeta * Math.sqrt(dial.k);
      for (let i = 0; i < n; i++) { const a = dial.k * (dial.target - dial.u) - c * dial.vel; dial.vel += a * h; dial.u += dial.vel * h; }
      if (Math.abs(dial.target - dial.u) < 0.002 && Math.abs(dial.vel) < 0.02) { dial.u = dial.target; dial.vel = 0; }
    }
    if (dial.u !== dial.target) busy = true;
  } else busy = true;
  drawDial();
  const s = dial.sel();
  if (s !== kindIdx) onKind(s, false);
  if (!dial.drag && dial.u === dial.target && pendingAnnounce) { pendingAnnounce = false; announceKind(); }

  // cursor target in content space
  const t = focusTarget();
  box.x.to = t.r.x; box.y.to = t.r.y; box.w.to = t.r.w; box.h.to = t.r.h;

  // camera
  if (mode === 'focus') {
    cam.x.to = t.cx; cam.y.to = t.cy;
    // Dolly: pull back while the subject is far, push in as it arrives.
    const dist = Math.hypot((cam.x.v - t.cx) * 0.6, cam.y.v - t.cy);
    lastDist = dist;
    cam.z.to = settings.zoom ? clamp(Math.min(t.zf, frameRect.h / (dist * 1.05 + 1)), 0.42, t.zf) : 1;
  } else {
    cam.z.to = 1; cam.x.to = naturalX();
    cam.y.v = cam.y.to = scrollY + frameRect.cy - T0 + cam.off.v;
  }
  const springs = [...Object.values(box), cam.x, cam.z, ...(mode === 'focus' ? [cam.y] : [cam.off])];
  if (snap) springs.forEach((sp) => sp.snap());
  else {
    const n = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / n;
    for (let i = 0; i < n; i++) springs.forEach((sp) => sp.step(h));
  }
  if (!springs.every((sp) => sp.rest(sp === cam.z ? 0.0008 : 0.25))) busy = true;
  else springs.forEach((sp) => sp.snap());

  applyCamera();
  if (figTick(now)) busy = true;
  if (busy) raf = requestAnimationFrame(tick);
}
function applyCamera() {
  const z = cam.z.v, S = scrollY;
  const dx = frameRect.cx - L0 - z * cam.x.v;
  const dy = frameRect.cy - (T0 - S) - z * cam.y.v;
  const ident = Math.abs(z - 1) < 1e-4 && Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3;
  doc.style.transform = ident ? '' : `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${z.toFixed(4)})`;
  // A compositor layer while the camera moves (no re-raster per frame), none at rest (crisp text at the final zoom).
  const moving = !cam.z.rest(0.0008) || (mode === 'focus' && !cam.y.rest(0.25)) || !cam.x.rest(0.25);
  if (moving !== camMoving) { camMoving = moving; doc.style.willChange = moving ? 'transform' : ''; if (!moving && mode === 'focus') reconcile(); }
  // cursor in viewport space: constant stroke, constant padding
  const pad = 12;
  const vx = L0 + dx + z * box.x.v - pad, vy = T0 - S + dy + z * box.y.v - pad;
  const vw = Math.max(24, z * box.w.v + pad * 2), vh = Math.max(24, z * box.h.v + pad * 2);
  cursorEl.style.transform = `translate(${vx.toFixed(1)}px, ${vy.toFixed(1)}px)`;
  cursorEl.style.width = vw.toFixed(1) + 'px';
  cursorEl.style.height = vh.toFixed(1) + 'px';
  if (marks.length) positionMarks();
}
// The camera flies on transform alone. Native scroll catches up once, invisibly, when it lands or when the reader takes over,
// so the page always scrolls on from exactly what is on screen.
function reconcile() {
  const maxS = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const S2 = clamp(Math.round(T0 + cam.y.v - frameRect.cy), 0, maxS);
  if (Math.abs(S2 - scrollY) >= 1) { expectScroll = S2; scrollTo(0, S2); applyCamera(); }
}
function release() { if (mode !== 'focus') return; reconcile(); toFree(); }
function toFree() { mode = 'free'; cam.off.v = cam.y.v - (scrollY + frameRect.cy - T0); cam.off.to = 0; cam.off.vel = 0; cam.y.vel = 0; kick(); }
// Only a scroll the reader asked for (wheel, drag, scroll keys, scrollbar) hands the camera back.
// Any other scroll (restoration, a focus scrolling into view) is harmless in focus mode: the camera
// recomputes from the live scroll offset every frame, so the cursor's item stays put.
let intent = -1e9;
const wantsScroll = () => { intent = performance.now(); };
addEventListener('scroll', () => {
  if (expectScroll >= 0 && Math.abs(scrollY - expectScroll) <= 1) return;
  expectScroll = -1;
  if (mode === 'focus' && performance.now() - intent < 900) toFree();
  kick();
}, { passive: true });
addEventListener('wheel', (e) => { if (!e.target.closest?.('#dock, [popover], dialog')) { wantsScroll(); release(); } }, { passive: true, capture: true });
addEventListener('keydown', (e) => { if (['PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key) && !e.target.closest?.('input, textarea, [role=slider], dialog, [popover], button')) { wantsScroll(); release(); } }, { capture: true });
doc.addEventListener('touchmove', () => { wantsScroll(); release(); }, { passive: true });
addEventListener('pointerdown', (e) => { if (e.target === document.documentElement) wantsScroll(); }, { capture: true, passive: true });

// ---------------------------------------------------------------- caption, kind, steps
const capKind = $('#capKind'), capText = $('#capText'), live = $('#live'), hubKind = $('#hubKind'), hubPos = $('#hubPos');
let pendingAnnounce = false;

function posInfo() {
  const k = KINDS[kindIdx], list = lists[k.id];
  const i = list.indexOf(cur);
  return { k, list, i, label: i >= 0 ? `${i + 1} of ${list.length}` : `${list.length} ${k.unit}` };
}
function sayOf(el) { return el.dataset.say || el.textContent.replace(/\s+/g, ' ').trim(); }
function renderCaption(text, extra = '') {
  const p = posInfo();
  capKind.innerHTML = `${esc(p.k.name)}<small>${esc(p.label)}</small>`;
  hubKind.textContent = p.k.name; hubPos.textContent = p.label;
  capText.innerHTML = esc(text) + (extra ? ` <span class="hint">${esc(extra)}</span>` : '');
}
function onKind(i, announce = true) {
  kindIdx = i;
  document.documentElement.dataset.kind = KINDS[i].id;
  for (const el of items) el.classList.toggle('is-kind', KINDS[i].id !== 'all' && lists[KINDS[i].id].includes(el));
  labs.forEach((el, j) => el.classList.toggle('sel', j === i));
  ring.setAttribute('aria-valuenow', i); ring.setAttribute('aria-valuetext', KINDS[i].name);
  sound.tick(i);
  vibrate(6);
  const p = posInfo();
  renderCaption(`${KINDS[i].name}. ${p.list.length} ${KINDS[i].unit}. Flick down for the next one.`, performance.now() - handback < 1800 ? 'You have the dial.' : '');
  pendingAnnounce = true;
  if (announce) announceKind();
}
function announceKind() {
  const p = posInfo();
  live.textContent = `${p.k.name}. ${p.list.length} ${p.k.unit}.`;
  if (settings.sound) sound.say(`${p.k.name}`);
}

function setCursor(el, { camera = true, speak = true, from = 'step' } = {}) {
  cur = el;
  if (camera) mode = 'focus';
  cursorEl.classList.add('on');
  const text = sayOf(el);
  renderCaption(text);
  live.textContent = `${text}`;
  if (speak && settings.sound) sound.say(text);
  // A link the cursor lands on takes keyboard focus, so Enter and Tab work natively.
  const ctl = el.matches('a, button') ? el : el.querySelector(':scope > a, :scope > button');
  if (ctl && from !== 'focus') ctl.focus({ preventScroll: true });
  const f = figs.get(el); if (f) playFig(f);
  if (KINDS[kindIdx].id === 'projects' && el.dataset.proj) openLive(el.dataset.proj);
  if (curtainOn && el.querySelector('#emailLink')) curtainDone();
  kick();
}
function bump(dir) {
  box.y.vel += dir * 900; cam.y.vel += dir * 120;
  const p = posInfo();
  renderCaption(dir > 0 ? `Last of the ${p.k.unit}.` : `First of the ${p.k.unit}.`, 'Turn the dial for another kind.');
  live.textContent = dir > 0 ? `End of ${p.k.unit}.` : `Start of ${p.k.unit}.`;
  sound.bonk(); vibrate([4, 30, 4]);
  kick();
}

// OpenSight's stages: a sub-flick inside Projects
let sub = -1;
function stagesEl() { return [...doc.querySelectorAll('[data-live-body="opensight"] .st')]; }
function step(dir) {
  const k = KINDS[kindIdx].id;
  const os = doc.querySelector('[data-proj="opensight"]');
  if (k === 'projects' && (cur === os || cur.closest?.('[data-proj="opensight"]'))) {
    const st = stagesEl();
    const ni = sub + dir;
    if (ni >= 0 && ni < st.length) {
      sub = ni; openLive('opensight');
      lives.get('opensight')?.light(sub);
      setCursor(st[sub], {});
      const p = posInfo();
      renderCaption(sayOf(st[sub]), `Stage ${sub + 1} of ${st.length}. Flick on for the next stage.`);
      capKind.innerHTML = `${esc(p.k.name)}<small>OpenSight, stage ${sub + 1}</small>`;
      return;
    }
    if (ni === -1 && sub === 0) { sub = -1; lives.get('opensight')?.light(-1); setCursor(os); return; }
    sub = -1; lives.get('opensight')?.light(-1);
    if (cur !== os) cur = os;
  }
  const list = lists[k];
  let idx = list.indexOf(cur), next;
  if (idx >= 0) next = list[idx + dir];
  else if (k === 'numbers') next = dir > 0 ? list[0] : list[list.length - 1]; // curated path starts at its top
  else if (dir > 0) next = list.find((el) => cur.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING && !cur.contains(el));
  else next = [...list].reverse().find((el) => cur.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING && !el.contains(cur));
  if (!next) return bump(dir);
  setCursor(next);
}
function openLive(id) {
  const box = doc.querySelector(`[data-live="${id}"]`);
  if (!box || box.classList.contains('open')) return;
  box.classList.add('open');
  const b = doc.querySelector(`[data-open-live="${id}"]`); if (b) { b.setAttribute('aria-expanded', 'true'); b.textContent = `Run the ${proj(id)?.name || ''} figure again`; }
  lives.get(id)?.start();
  // keep the camera on the growing item for the length of the expansion
  const t0 = performance.now(); const hold = () => { kick(); if (performance.now() - t0 < 700) requestAnimationFrame(hold); }; hold();
}

// ---------------------------------------------------------------- figures driver
const running = new Set();
function playFig(f, el = cur) {
  const n = el?.dataset?.n != null ? nums[+el.dataset.n] : null, m = n?.figure.match(/^(\d+)ms to (\d+)ms$/);
  if (m && settings.sound) sound.latency(+m[1], +m[2]);
  if (reduce.matches) { f.final?.(); return; }
  f.play(performance.now()); running.add(f); kick();
}
addEventListener('rotor:kick', () => kick());
function figTick(now) {
  let any = false;
  for (const f of running) { if (f.frame(now)) any = true; else running.delete(f); }
  for (const l of lives.values()) if (l.running?.() && l.frame(now)) any = true;
  return any;
}

// ---------------------------------------------------------------- dial input
function turnTo(target) { dial.target = target; kick(); }
function turnBy(d) { turnTo(Math.round(dial.target) + d); }
function turnToKind(i) { const base = Math.round(dial.u); let d = mod(i - mod(base, N), N); if (d > N / 2) d -= N; turnTo(base + d); }
const angleAt = (e, rect) => Math.atan2(e.clientX - (rect.left + rect.width / 2), -(e.clientY - (rect.top + rect.height / 2))) * 180 / Math.PI;

ring.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return;
  userInput();
  const rect = ring.getBoundingClientRect();
  ring.setPointerCapture(e.pointerId);
  dial.drag = { id: e.pointerId, rect, a0: angleAt(e, rect), last: angleAt(e, rect), acc: 0, u0: dial.u, samples: [[performance.now(), dial.u]], moved: false, x: e.clientX, y: e.clientY };
  dial.vel = 0; kick();
});
ring.addEventListener('pointermove', (e) => {
  const d = dial.drag; if (!d || d.id !== e.pointerId) return;
  const a = angleAt(e, d.rect); let da = a - d.last; if (da > 180) da -= 360; if (da < -180) da += 360; d.last = a; d.acc += da;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) d.moved = true;
  dragTo(d, d.u0 + d.acc / 60);
});
function dragTo(d, raw) {
  // Magnetic detents: the knob sticks near a stop and gives way between stops.
  dial.u = raw - (0.42 / (2 * Math.PI)) * Math.sin(2 * Math.PI * raw);
  const now = performance.now(); d.samples.push([now, dial.u]); while (d.samples.length > 2 && now - d.samples[0][0] > 90) d.samples.shift();
  kick();
}
function releaseDial(d) {
  const s = d.samples, a = s[0], b = s[s.length - 1];
  const v = b[0] - a[0] > 8 ? (b[1] - a[1]) / ((b[0] - a[0]) / 1000) : 0;
  dial.drag = null;
  dial.vel = reduce.matches ? 0 : clamp(v, -14, 14);
  const proj = dial.u + dial.vel * 0.2;
  dial.target = Math.round(clamp(proj, dial.u - 5, dial.u + 5));
  kick();
}
const endDrag = (e) => {
  const d = dial.drag; if (!d || d.id !== e.pointerId) return;
  if (!d.moved) {
    // a tap on a label turns straight to it
    const hit = labs.map((el, i) => { const r = el.getBoundingClientRect(); return { i, dd: Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) }; }).sort((p, q) => p.dd - q.dd)[0];
    dial.drag = null; dial.u = d.u0;
    if (hit && hit.dd < 40) turnToKind(hit.i); else turnTo(Math.round(dial.u));
    return;
  }
  releaseDial(d);
};
ring.addEventListener('pointerup', endDrag);
ring.addEventListener('pointercancel', endDrag);

let wheelAcc = 0, wheelT = 0;
$('#dial').addEventListener('wheel', (e) => {
  e.preventDefault(); userInput();
  const now = performance.now();
  if (now - wheelT > 220) wheelAcc = 0;
  wheelT = now;
  wheelAcc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  const th = e.deltaMode ? 1 : 46;
  while (Math.abs(wheelAcc) >= th) { turnBy(Math.sign(wheelAcc)); wheelAcc -= Math.sign(wheelAcc) * th * 1.6; }
}, { passive: false });

ring.addEventListener('keydown', (e) => {
  const m = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 1, PageDown: -1 }[e.key];
  if (m) { e.preventDefault(); e.stopPropagation(); userInput(); turnBy(m); }
  else if (e.key === 'Home') { e.preventDefault(); e.stopPropagation(); turnToKind(0); }
  else if (e.key === 'End') { e.preventDefault(); e.stopPropagation(); turnToKind(N - 1); }
});

// hub: tap halves to step, or flick up and down on it
const hub = $('#hub');
let hubP = null, hubFlicked = false;
hub.addEventListener('pointerdown', (e) => { e.stopPropagation(); userInput(); hubP = { y: e.clientY, x: e.clientX, t: performance.now() }; hubFlicked = false; });
hub.addEventListener('pointerup', (e) => {
  if (!hubP) return;
  const dy = e.clientY - hubP.y; hubP = null;
  if (Math.abs(dy) > 16) { hubFlicked = true; step(dy > 0 ? 1 : -1); }
});
$('#hubPrev').addEventListener('click', (e) => { if (hubFlicked) { hubFlicked = false; return; } step(-1); });
$('#hubNext').addEventListener('click', (e) => { if (hubFlicked) { hubFlicked = false; return; } step(1); });

// two-finger twist anywhere turns the dial; a pinch is left to the browser
let tw = null;
const tAng = (t) => Math.atan2(t[1].clientY - t[0].clientY, t[1].clientX - t[0].clientX) * 180 / Math.PI;
const tDist = (t) => Math.hypot(t[1].clientX - t[0].clientX, t[1].clientY - t[0].clientY);
document.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { tw = { a0: tAng(e.touches), last: tAng(e.touches), acc: 0, d0: tDist(e.touches), state: 'maybe', u0: dial.u }; } }, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!tw || e.touches.length !== 2) return;
  const a = tAng(e.touches); let da = a - tw.last; if (da > 180) da -= 360; if (da < -180) da += 360; tw.last = a; tw.acc += da;
  if (tw.state === 'maybe') {
    const sc = Math.abs(tDist(e.touches) / tw.d0 - 1);
    if (Math.abs(tw.acc) > 9 && sc < 0.12) { tw.state = 'twist'; userInput(); dial.drag = { samples: [[performance.now(), dial.u]], u0: dial.u - tw.acc / 60, acc: 0 }; }
    else if (sc > 0.14) tw.state = 'pinch';
  }
  if (tw.state === 'twist') { e.preventDefault(); dragTo(dial.drag, dial.drag.u0 + tw.acc / 60); }
}, { passive: false });
document.addEventListener('touchend', (e) => { if (tw && e.touches.length < 2) { if (tw.state === 'twist' && dial.drag) releaseDial(dial.drag); tw = null; } }, { passive: true });

// ---------------------------------------------------------------- document input: explore by touch, swipe to step
let dp = null;
doc.addEventListener('pointerdown', (e) => { dp = { x: e.clientX, y: e.clientY, t: performance.now(), type: e.pointerType }; });
doc.addEventListener('pointerup', (e) => {
  if (!dp) return;
  const dx = e.clientX - dp.x, dy = e.clientY - dp.y, dt = performance.now() - dp.t, type = dp.type; dp = null;
  if (type !== 'mouse' && Math.abs(dx) > 48 && Math.abs(dx) > 1.8 * Math.abs(dy) && dt < 450) { userInput(); step(dx > 0 ? 1 : -1); return; }
  if (Math.hypot(dx, dy) < 8 && !e.target.closest('a, button, canvas.hit') && !getSelection().toString()) {
    const el = e.target.closest('.it, .st');
    if (el && el !== cur) { userInput(); setCursor(el, { camera: mode === 'focus', from: 'tap' }); }
  }
});
doc.addEventListener('pointercancel', () => { dp = null; });

// Tab focus: the cursor is the focus ring
doc.addEventListener('focusin', (e) => {
  if (agentBusy) return;
  const el = e.target.closest('.it');
  if (el && el !== cur && e.target.matches(':focus-visible')) setCursor(el, { camera: mode === 'focus', speak: false, from: 'focus' });
});

// ---------------------------------------------------------------- keyboard
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  if (curtainOn && e.key === 'Escape') { e.preventDefault(); return curtainOff(); }
  const tgt = e.target;
  if (tgt.closest?.('input, textarea, select, [popover], dialog, [role=slider]')) return;
  if (agentBusy && !['Shift', 'Tab'].includes(e.key)) { userInput(); }
  if (!settings.keys && !curtainOn) return;
  const k = e.key;
  if (k === 'ArrowDown' || k === 'ArrowRight') { e.preventDefault(); step(1); }
  else if (k === 'ArrowUp' || k === 'ArrowLeft') { e.preventDefault(); step(-1); }
  else if (k === ']') { e.preventDefault(); turnBy(1); }
  else if (k === '[') { e.preventDefault(); turnBy(-1); }
  else if (/^[0-5]$/.test(k)) { e.preventDefault(); turnToKind(+k); }
  else if (k === '/') { e.preventDefault(); openDrive(); }
  else if (k === 'Enter' && tgt === document.body) {
    const f = figs.get(cur); if (f) { e.preventDefault(); playFig(f); }
    else if (cur.dataset.proj) { e.preventDefault(); openLive(cur.dataset.proj); }
  }
});

// ---------------------------------------------------------------- direct navigation
function go(where) {
  userInput();
  if (where === 'resume') return openResume();
  const plan = { experience: [3, lists.roles[0]], projects: [2, lists.projects[0]], contact: [5, lists.reach[0]] }[where];
  if (!plan) return;
  turnToKind(plan[0]);
  setCursor(plan[1]);
  if (where !== 'contact') { const h = doc.querySelector(`#${where} h2`); h?.focus({ preventScroll: true }); }
}
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.dataset.go); return; }
  const ol = e.target.closest('[data-open-live]');
  if (ol) { const id = ol.dataset.openLive; const box = doc.querySelector(`[data-live="${id}"]`); if (box.classList.contains('open')) lives.get(id)?.start(); else openLive(id); setCursor(ol.closest('.it'), { camera: mode === 'focus' }); }
});
document.querySelectorAll('.skips a').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href').slice(1);
  if (['experience', 'projects', 'contact'].includes(id)) { e.preventDefault(); go(id); }
  else if (id === 'doc') { e.preventDefault(); setCursor(items[0]); doc.focus({ preventScroll: true }); }
}));

// ---------------------------------------------------------------- résumé
const rs = $('#resume');
function buildResume() {
  const bl = (arr) => (arr?.length ? `<ul>${arr.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : '');
  const roles = experience.map((e) => `<div class="row"><b>${esc(e.role)}, ${esc(e.org)}</b><span class="d">${esc(e.dates)}</span>${e.bullets ? bl(e.bullets.slice(0, 3)) : e.text ? `<p>${esc(e.text)}</p>` : ''}</div>`).join('');
  const prj = projects.map((p) => `<div class="row"><b>${esc(p.name)}</b><span class="d">${esc(p.dates || p.tier)}</span><p>${esc(copy.projects?.[p.id]?.line || p.oneLine)}</p></div>`).join('');
  const lead = (leadership || []).map((l) => `<div class="row"><b>${esc(l.role)}, ${esc(l.name)}</b><span class="d">${esc(l.dates)}</span><p>${esc(l.text)}</p></div>`).join('');
  const ed = education.map((e) => `<div class="row"><b>${esc(e.school)}, ${esc(e.degree)}</b><span class="d">${esc(e.graduation)}</span><p>${esc(e.standing)}. ${esc(e.note)}</p></div>`).join('');
  const aw = awards.map((a) => `<li><b>${esc(a.name)}.</b> ${esc(copy.awards?.[a.id]?.short || a.text)}</li>`).join('');
  const sk = Object.entries(stack || skills).filter(([k, v]) => Array.isArray(v) && k !== 'src').map(([k, v]) => `<li><b>${esc(k)}.</b> ${v.map(esc).join(', ')}</li>`).join('');
  $('#rsBody').innerHTML = `<h1 id="rsName">${esc(person.name)}</h1><p class="rs-sub">${esc(copy.person?.short || `${person.role}, ${person.org}.`)} ${esc(person.based)}.</p><p class="rs-contact">${esc(contact.email)}  ${esc(contact.github.replace('https://', ''))}  ${esc(contact.linkedin.replace('https://www.', ''))}</p><h2>Experience</h2>${roles}<h2>Projects</h2>${prj}${lead ? `<h2>${esc(copy.site?.sections?.leadership || 'Public impact')}</h2>${lead}` : ''}<h2>Education</h2>${ed}<h2>Awards</h2><ul>${aw}</ul><h2>Stack</h2><ul>${sk}</ul>`;
}
buildResume();
function openResume() { if (!rs.open) rs.showModal(); $('#rsPrint').focus(); live.textContent = 'Résumé open. One page. Print or save as PDF.'; }
$('#rsClose').addEventListener('click', () => rs.close());
$('#rsPrint').addEventListener('click', () => print());
rs.addEventListener('click', (e) => { if (e.target === rs) rs.close(); });

// ---------------------------------------------------------------- settings
const setPanel = $('#settings');
setPanel.addEventListener('change', (e) => {
  const { name, value } = e.target;
  if (name === 'sound') { settings.sound = value === 'on'; sound.enable(settings.sound); if (settings.sound) sound.tick(kindIdx); }
  if (name === 'zoom') { settings.zoom = value === 'on'; kick(); }
  if (name === 'keys') settings.keys = value === 'on';
  if (name === 'theme') {
    settings.theme = value;
    if (value === 'std') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = value;
    $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim();
    for (const f of figs.values()) f.final?.(); for (const l of lives.values()) l.redraw?.();
  }
});

// ---------------------------------------------------------------- Screen Curtain
let curtainOn = false;
const curtain = $('#curtain');
$('#curtainBtn').addEventListener('click', () => {
  setPanel.hidePopover();
  curtainOn = true; curtain.hidden = false;
  settings.sound = true; sound.enable(true); setPanel.querySelector('input[name=sound][value=on]').checked = true;
  sound.say('Screen Curtain on. Find my email by sound. Press 5 or turn the dial to Reach, then press the down arrow. On a phone, swipe right to move. Escape lifts the curtain.');
  live.textContent = 'Screen Curtain on.';
  document.body.focus?.();
});
function curtainOff() { curtainOn = false; curtain.hidden = true; sound.say('Curtain lifted.'); }
function curtainDone() { setTimeout(() => { if (curtainOn) sound.say('You found it without the screen. That is the job OpenSight does.'); }, 2400); }
let lp = 0, cpt = null;
curtain.addEventListener('pointerdown', (e) => { cpt = { x: e.clientX, y: e.clientY }; lp = setTimeout(curtainOff, 1200); });
curtain.addEventListener('pointerup', (e) => {
  clearTimeout(lp); if (!cpt) return;
  const dx = e.clientX - cpt.x, dy = e.clientY - cpt.y; cpt = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) step(dx > 0 ? 1 : -1);
  else if (Math.abs(dy) > 40) turnBy(dy > 0 ? 1 : -1);
});
curtain.addEventListener('dblclick', () => { const a = cur.querySelector('a, button'); if (a) a.click(); });

// ---------------------------------------------------------------- vibration
function vibrate(p) { if (navigator.vibrate && navigator.userActivation?.hasBeenActive) try { navigator.vibrate(p); } catch {} }

// ---------------------------------------------------------------- Let OpenSight drive
const drive = $('#drive'), driveQ = $('#driveQ'), stagesOl = $('#stages'), marksEl = $('#marks');
let agentBusy = false, run = 0, marks = [], handback = -1e9;
function openDrive() { drive.showPopover(); driveQ.focus(); driveQ.select(); }
[$('#driveBtn'), $('#driveBtnM')].forEach((b) => b.addEventListener('click', () => (drive.matches(':popover-open') ? drive.hidePopover() : openDrive())));
drive.addEventListener('toggle', (e) => [$('#driveBtn'), $('#driveBtnM')].forEach((b) => b.setAttribute('aria-expanded', e.newState === 'open')));
$('#driveForm').addEventListener('submit', (e) => { e.preventDefault(); const q = driveQ.value.trim(); if (q) startAgent(q); });
$('#chips').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) { driveQ.value = b.dataset.q; startAgent(b.dataset.q); } });
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) {
  const mic = $('#mic'); mic.hidden = false;
  mic.addEventListener('click', () => { const r = new SR(); r.lang = 'en-US'; r.onresult = (ev) => { const t = ev.results[0][0].transcript; driveQ.value = t; startAgent(t, true); }; r.start(); });
}

const STAGES = proj('opensight').reasoningSteps || ['Classify intent', 'Extract constraints', 'Route to agent', 'Execute task', 'Generate response'];
const PLANS = [
  { re: /(e-?mail|contact|reach|hire|write|message)/i, kind: 5, pick: () => lists.reach[0], say: () => `Abhijit's email is ${contact.email}. The link has focus. Press Enter to write.` },
  { re: /(r[ée]sum[ée]|\bcv\b)/i, kind: 5, pick: () => lists.reach[3], after: () => openResume(), say: () => 'The résumé is open. One page, ready to print or save as PDF.' },
  { re: /(fire|wildfire|spread|viirs|modis)/i, kind: 2, pick: () => doc.querySelector('[data-proj="wildfire"]'), say: () => `Wildfire is open and an illustrative spread is running. ${copy.projects?.wildfire?.line || ''}` },
  { re: /(algae|bloom|auc|roc|lake)/i, kind: 2, pick: () => doc.querySelector('[data-proj="algae"]'), say: () => copy.projects?.algae?.line || find(proj('algae').facts, /0\.58/) },
  { re: /(opensight|flagship|blind|screen reader|voice)/i, kind: 2, pick: () => doc.querySelector('[data-proj="opensight"]'), say: () => proj('opensight').oneLine },
  { re: /(every|all) (the )?(number|figure|metric|result)s?|numbers|figures|metrics|impact/i, kind: 1, tour: true, say: () => `That was every number on the page, ${lists.numbers.length} of them.` },
  { re: /(latency|pipeline|edtech|900|500ms)/i, kind: 1, pick: () => lists.numbers.find((el) => nums[+el.dataset.n].ref === 'stealth-edtech'), say: () => { const e = byId('stealth-edtech'); return `${e.metric.label} went from ${e.metric.from} to ${e.metric.to}.`; } },
  { re: /(github|code|repo|source)/i, kind: 4, pick: () => lists.code.find((el) => el.textContent.includes('GitHub')) || lists.code[0], say: () => 'GitHub has focus. Press Enter to open it.' },
  { re: /(linkedin)/i, kind: 5, pick: () => lists.reach[2], say: () => 'LinkedIn has focus. Press Enter to open it.' },
  { re: /(experience|roles?|jobs?|work|career)/i, kind: 3, pick: () => lists.roles[0], say: () => `${lists.roles.length} roles. The cursor is on the first, ${experience[0].org}.` },
];

function setStage(name, ms) {
  const li = stagesOl.querySelector(`[data-s="${name}"]`);
  stagesOl.querySelectorAll('li').forEach((x) => x.classList.toggle('on', x === li));
  if (li && ms != null) li.querySelector('i').textContent = ms < 10 ? ms.toFixed(1) + ' ms' : Math.round(ms) + ' ms';
}
const sleep = (ms, id) => new Promise((res, rej) => setTimeout(() => (id === run ? res() : rej('cancel')), reduce.matches ? Math.min(ms, 80) : ms));

async function startAgent(q, spoken = false) {
  drive.hidePopover();
  const id = ++run; agentBusy = true;
  stagesOl.hidden = false;
  stagesOl.innerHTML = STAGES.map((s) => `<li data-s="${s}">${s}<i></i></li>`).join('');
  try {
    let t = performance.now();
    setStage('Classify intent'); const text = q.normalize('NFKC').trim(); setStage('Classify intent', performance.now() - t); renderCaption(`Heard: “${text}”.`);
    await sleep(240, id);
    t = performance.now(); setStage('Classify intent'); const plan = PLANS.find((p) => p.re.test(text)); setStage('Classify intent', performance.now() - t);
    await sleep(220, id);
    // Perceive: read every item the page exposes, and mark the ones of the kind the plan needs
    t = performance.now(); setStage('Extract constraints');
    const kindId = KINDS[plan ? plan.kind : 0].id;
    const seen = items.filter((el) => el.offsetParent !== null);
    const cands = plan ? lists[kindId] : seen;
    setStage('Extract constraints', performance.now() - t);
    // mark what is on screen as it reads it, then the plan picks among them
    const inView = seen.filter((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; }).slice(0, 40);
    showMarks(inView);
    renderCaption(`Perceive: read ${seen.length} items. ${cands.length} are ${KINDS[plan ? plan.kind : 0].unit}.`);
    await sleep(700, id);
    if (!plan) {
      setStage('Generate response'); clearMarks();
      const msg = 'I can open: email, résumé, the fire model, the algae model, OpenSight, GitHub, every number.';
      renderCaption(msg); live.textContent = msg; if (settings.sound) sound.say(msg);
      return;
    }
    // Plan: which kind, how many turns, how many flicks
    t = performance.now(); setStage('Route to agent');
    const base = Math.round(dial.u); let turns = mod(plan.kind - mod(base, N), N); if (turns > N / 2) turns -= N;
    const targetEl = plan.tour ? null : plan.pick();
    const list = lists[kindId];
    let flicks;
    if (plan.tour) flicks = list.length;
    else {
      const from = list.indexOf(cur);
      const ti = list.indexOf(targetEl);
      flicks = from >= 0 ? ti - from : (list.findIndex((el) => cur.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) >= 0 && ti >= list.findIndex((el) => cur.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) ? ti - list.findIndex((el) => cur.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) + 1 : null);
    }
    setStage('Route to agent', performance.now() - t);
    pickMark(targetEl);
    const pl = `Plan: turn ${Math.abs(turns)} ${Math.abs(turns) === 1 ? 'stop' : 'stops'} to ${KINDS[plan.kind].name}, then ${flicks == null ? 'jump' : `flick ${Math.abs(flicks)} ${Math.abs(flicks) === 1 ? 'time' : 'times'}`}.`;
    renderCaption(pl);
    await sleep(650, id);
    // Act: the dial turns itself, the cursor flies
    const ta = performance.now(); setStage('Execute task'); clearMarks();
    for (let i = 0; i < Math.abs(turns); i++) { turnBy(Math.sign(turns)); await sleep(300, id); }
    await sleep(160, id);
    if (plan.tour) {
      sub = -1; cur = items[0];
      for (const el of list) { setCursor(el, { speak: false }); await sleep(1250, id); }
    } else if (flicks != null && flicks !== 0) {
      for (let i = 0; i < Math.abs(flicks); i++) { step(Math.sign(flicks)); await sleep(flicks > 4 ? 300 : 460, id); }
      if (cur !== targetEl) setCursor(targetEl, { speak: false });
    } else setCursor(targetEl, { speak: false });
    if (kindId === 'projects' && targetEl?.dataset.proj) openLive(targetEl.dataset.proj);
    await sleep(420, id);
    setStage('Execute task', performance.now() - ta);
    // Speak
    setStage('Generate response');
    plan.after?.();
    const msg = plan.say();
    renderCaption(msg); live.textContent = msg; if (settings.sound) sound.say(msg);
    if (!plan.after) { const ctl = targetEl?.querySelector?.('a, button'); if (ctl && kindId !== 'projects') ctl.focus({ preventScroll: true }); }
  } catch (err) { if (err !== 'cancel') throw err; }
  finally { if (id === run) { agentBusy = false; setTimeout(() => { if (!agentBusy) stagesOl.hidden = true; }, 6000); } }
}
function userInput() {
  if (!agentBusy) return;
  run++; agentBusy = false; clearMarks(); handback = performance.now();
  stagesOl.hidden = true;
  turnTo(Math.round(dial.u + dial.vel * 0.05));
  renderCaption('You have the dial.', 'OpenSight stopped where it was.');
  live.textContent = 'You have the dial.';
  sound.stopSpeech();
}
['pointerdown', 'wheel'].forEach((t) => addEventListener(t, (e) => { if (agentBusy && e.isTrusted && !e.target.closest?.('#drive')) userInput(); }, { capture: true, passive: true }));

function showMarks(list) {
  clearMarks();
  marks = list.map((el, i) => { const m = document.createElement('div'); m.className = 'mark'; m.textContent = i + 1; marksEl.appendChild(m); return { el, m }; });
  positionMarks();
  marks.forEach((k, i) => { k.timer = setTimeout(() => k.m.classList.add('on'), reduce.matches ? 0 : Math.round(260 * Math.sqrt(i / marks.length))); });
}
function pickMark(el) { marks.forEach((k) => { k.m.classList.toggle('pick', k.el === el); k.m.classList.toggle('dim', !!el && k.el !== el); }); }
function positionMarks() { for (const { el, m } of marks) { const r = el.getBoundingClientRect(); m.style.setProperty('--x', Math.max(4, r.left - 36) + 'px'); m.style.setProperty('--y', r.top + 'px'); } }
function clearMarks() { marks.forEach((k) => { clearTimeout(k.timer); k.m.remove(); }); marks = []; }

// ---------------------------------------------------------------- boot
function relayout() { measureFrame(); layoutOrigin(); labW = labs.map((l) => l.offsetWidth); if (mode === 'free') placeCameraFree(); kick(); }
addEventListener('resize', relayout);
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
reduce.addEventListener?.('change', kick);

await document.fonts.ready.catch(() => {});
relayout();
onKind(0, false);
{
  const r = rectOf(cur);
  box.x.v = box.x.to = r.x; box.y.v = box.y.to = r.y; box.w.v = box.w.to = r.w; box.h.v = box.h.to = r.h;
  placeCameraFree();
  cursorEl.classList.add('on');
  renderCaption(`${person.name}. ${copy.person?.short || `${person.role}, ${person.org}.`}`, mobile ? 'Turn dial to Numbers, flick centre.' : 'Turn dial to Numbers, press ↓ or flick centre.');
}
for (const f of figs.values()) f.final?.();
kick();
// One nudge invites the hand: the dial leans toward Numbers and settles back.
if (!reduce.matches) setTimeout(() => { if (dial.u === 0 && !dial.drag && kindIdx === 0) { dial.vel = 2.4; kick(); } }, 2600);
window.__rotor = { step, turnToKind, turnBy, setCursor, lists, dial, cam, get mode() { return mode; }, startAgent };
window.__ready = true;
