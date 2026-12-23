import * as C from '../../shared/content.js';
import { translate, toUnicode, selfCheck } from './braille.js';
import { createRenderer, PRIM_FLOATS, DOT } from './gl.js';
import { FIGURES } from './figures.js';

// ---------- facts ----------
const copy = C.copy || {};
const exp = (id) => C.experience.find((e) => e.id === id);
const proj = (id) => C.projects.find((p) => p.id === id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

selfCheck(); // throws before anything renders if a known cell is wrong

const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = reduceMQ.matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const live = $('#live');
const say = (t) => { live.textContent = ''; requestAnimationFrame(() => { live.textContent = t; }); };

// ---------- markup ----------
const br = (text, u, um, extra = '') => `<span class="br" data-br="${esc(text)}" data-u="${u}" data-um="${um ?? u}" aria-hidden="true" ${extra}></span>`;
const head = (id, title, lede) => `
  <div class="sheet-head">
    <a class="home" href="#">Abhijit Somala</a>
    <h2 id="h-${id}" tabindex="-1">${esc(title)}</h2>
    ${br(title, 11, 8, 'data-h="0.28"')}
    ${lede ? `<p class="lede">${esc(lede)}</p>` : ''}
  </div>`;
const fig = (kind, caption, extra = '') => `
  <figure class="fig" data-fig="${kind}">
    <div class="plate" aria-hidden="true"></div>
    ${extra}
    <figcaption>${caption}</figcaption>
  </figure>`;
const line = (e) => copy.experience?.[e.id]?.line || e.text || '';
const story = (e) => copy.experience?.[e.id]?.story || line(e);

function coverHTML() {
  const p = copy.person || {};
  return `<div class="paper cover">
    <h1 class="name" id="h-cover" tabindex="-1">${esc(C.person.name)}</h1>
    ${br(C.person.name, 24, 14, 'data-key="name" data-h="0.26"')}
    <p class="line">${esc(p.line || C.person.line)}</p>
    <p class="meta">${esc(p.short || C.person.role)} ${esc(C.person.based)}.</p>
    <p class="cover-reach"><a href="mailto:${esc(C.contact.email)}">${esc(C.contact.email)}</a> <span aria-hidden="true">/</span> <a href="${esc(C.contact.github)}">GitHub</a> <span aria-hidden="true">/</span> <a href="${esc(C.contact.linkedin)}">LinkedIn</a></p>
    <p class="howto"><span class="fine">Your pointer is a low lamp. Move it and the dots throw shadows. Press and drag along a line of dots to read it letter by letter.</span><span class="coarse">Tap anywhere to move the lamp, or let it follow the tilt of your phone. Drag along a line of dots to read it letter by letter.</span></p>
    <p class="note no-gl-note">${esc(copy.site?.states?.noWebGL || 'This view needs WebGL, which this browser does not have. The same content is on this page as text.')}</p>
    <p class="note">Braille: UEB grade 1, pending check by a Braille reader.<br><button type="button" class="tx-toggle" aria-expanded="false" aria-controls="tx">Show the transcription</button></p>
    <div class="transcript" id="tx" hidden></div>
  </div>`;
}

function resumeHTML() {
  const ed = C.education[0];
  const jobs = C.experience.map((e) => `<div class="r-item"><b>${esc(e.role)}</b>, ${esc(e.org)} <span class="d">${esc(e.dates)}</span>${line(e) ? `<p>${esc(line(e))}</p>` : ''}</div>`).join('');
  const projs = C.projects.map((p) => `<div class="r-item"><b>${esc(p.name)}</b> <span class="d">${esc(p.dates || p.tier || '')}</span><p>${esc(copy.projects?.[p.id]?.line || p.oneLine)}</p></div>`).join('');
  const lead = (C.leadership || []).map((l) => `<div class="r-item"><b>${esc(l.role)}</b>, ${esc(l.name)} <span class="d">${esc(l.dates)}</span><p>${esc(l.text)}</p></div>`).join('');
  const awards = C.awards.map((a) => `<div class="r-item"><b>${esc(a.name)}</b><p>${esc(a.text)}</p></div>`).join('');
  const stack = Object.entries(C.stack || C.skills).map(([k, v]) => `<div class="r-item"><b>${esc(k)}</b><p>${esc(v.join(', '))}</p></div>`).join('');
  return `<div class="paper resume">
    ${head('resume', 'Résumé')}
    <div class="contact-line"><a href="mailto:${esc(C.contact.email)}">${esc(C.contact.email)}</a><a href="${esc(C.contact.github)}">github.com/abhisomala</a><a href="${esc(C.contact.linkedin)}">linkedin.com/in/abhijitsomala</a><span>${esc(C.person.based)}</span></div>
    <button type="button" class="print-btn">Print this page or save it as a PDF</button>
    <div class="resume-grid">
      <div>
        <h3>Experience</h3>${jobs}
        <h3>Projects</h3>${projs}
      </div>
      <div>
        <h3>Education</h3><div class="r-item"><b>${esc(ed.school)}</b>, ${esc(ed.place)} <span class="d">${esc(ed.graduation)}</span><p>${esc(ed.degree)}. ${esc(ed.standing)}. ${esc(ed.note)}</p></div>
        <h3>Public impact</h3>${lead}
        <h3>Awards</h3>${awards}
        <h3>Skills</h3>${stack}
      </div>
    </div>
  </div>`;
}

function experienceHTML() {
  const plateFor = (e) => FIGURES[e.id] ? fig(e.id, FIGURES[e.id].caption(e, copy)) : '';
  const entries = C.experience.map((e) => `
    <article class="entry ${FIGURES[e.id] ? '' : 'compact'}">
      <h3>${esc(e.org)}</h3>
      <p class="who">${esc(e.role)}${e.orgNote ? `, ${esc(e.orgNote)}` : ''}</p>
      <p class="when">${esc(e.dates)}${e.earlier ? `. Earlier ${esc(e.earlier.role)}, ${esc(e.earlier.dates)}` : ''}</p>
      ${story(e) ? `<p class="what">${esc(story(e))}</p>` : ''}
      ${plateFor(e)}
    </article>`).join('');
  const ed = C.education[0];
  const lead = (C.leadership || []).map((l) => `<article class="entry compact"><h3>${esc(l.name)}</h3><p class="who">${esc(l.role)}</p><p class="when">${esc(l.dates)}</p><p class="what">${esc(copy.leadership?.[l.id]?.story || l.text)}</p></article>`).join('');
  const awards = C.awards.map((a) => `<li>${esc(copy.awards?.[a.id]?.line || `${a.name}. ${a.text}`)}</li>`).join('');
  return `<div class="paper">
    ${head('experience', 'Experience', copy.person?.method)}
    ${entries}
    <article class="entry compact"><h3>Education</h3><p class="who">${esc(ed.school)}, ${esc(ed.degree)}</p><p class="when">${esc(ed.standing)}. ${esc(ed.graduation)}. ${esc(ed.note)}</p></article>
    ${lead}
    <article class="entry compact"><h3>Awards</h3><ul class="facts awards">${awards}</ul></article>
  </div>`;
}

function projectsHTML() {
  const entries = C.projects.map((p) => {
    const c = copy.projects?.[p.id] || {};
    const f = FIGURES[p.id] ? fig(p.id, FIGURES[p.id].caption(p, copy), FIGURES[p.id].controls?.(p) || '') : '';
    const facts = (p.facts || []).map((x) => `<li>${esc(x)}</li>`).join('');
    const repo = p.links?.repo || p.url;
    return `<article class="entry ${f ? '' : 'compact'}" id="p-${p.id}">
      <h3>${esc(p.name)}</h3>
      <p class="who">${esc(c.line || p.oneLine)}</p>
      <p class="when">${esc([p.dates && !(c.status || '').includes(p.dates) ? p.dates : '', p.teamSize ? `Team of ${p.teamSize}` : '', c.status || ''].filter(Boolean).join('. ').replace(/\.?$/, '.'))}</p>
      ${f}
      <ul class="facts">${facts}</ul>
      ${c.team ? `<p class="stack">${esc(c.team)}</p>` : ''}
      <p class="stack">${esc((p.stack || []).join(', '))}</p>
      ${repo ? `<a class="repo" href="${esc(repo)}">${esc(copy.site?.links?.repo || 'Read the code on GitHub')}</a>` : ''}
      ${p.links?.demo ? `<a class="repo" href="${esc(p.links.demo)}">${esc(c.demoLabel || 'Watch the demo')}</a>` : ''}
    </article>`;
  }).join('');
  return `<div class="paper">${head('projects', 'Projects')}${entries}</div>`;
}

function contactHTML() {
  const s = copy.site?.contact || {};
  return `<div class="paper">
    ${head('contact', 'Contact')}
    <p class="contact-big"><a href="mailto:${esc(C.contact.email)}">${esc(C.contact.email)}</a></p>
    ${br(C.contact.email, 8.2, 5.4, 'style="margin-top:22px"')}
    <button type="button" class="print-btn copy-email">${esc(s.copyEmail || 'Copy my email address')}</button>
    <ul class="contact-list">
      <li><a href="${esc(C.contact.github)}">${esc(s.github || 'GitHub')}: github.com/abhisomala</a></li>
      <li><a href="${esc(C.contact.linkedin)}">${esc(s.linkedin || 'LinkedIn')}: linkedin.com/in/abhijitsomala</a></li>
      <li>${esc(C.person.based)}</li>
    </ul>
  </div>`;
}

const SHEETS = [
  { key: 'cover', title: C.person.name, html: coverHTML },
  { key: 'resume', title: 'Résumé', html: resumeHTML },
  { key: 'experience', title: 'Experience', html: experienceHTML },
  { key: 'projects', title: 'Projects', html: projectsHTML },
  { key: 'contact', title: 'Contact', html: contactHTML },
];
const main = $('#main');
main.innerHTML = SHEETS.map((s, i) => `<section class="sheet" id="s-${s.key}" data-i="${i}" aria-labelledby="h-${s.key}">${s.html()}</section>`).join('');
SHEETS.forEach((s, i) => { s.el = $(`#s-${s.key}`); s.i = i; s.o = { x: i ? 1 : 0, v: 0, t: i ? 1 : 0, wait: 0 }; s.figs = []; });
$('.tabs').innerHTML = SHEETS.slice(1).map((s) => `<a class="tab" href="#${s.key}" data-i="${s.i}"><span class="tl">${esc(s.title)}</span>${br(s.title, 4.4, 4.4, 'data-h="0.3"')}</a>`).join('');
const TABS = $$('.tab');

// lamp slip (UI chrome is ink on paper, no relief)
$('.slip').innerHTML = `
  <button type="button" class="b-high" aria-pressed="false"><span class="s">Raise lamp</span></button>
  <button type="button" class="b-hold" aria-pressed="false"><span class="s">Hold lamp</span></button>
  <button type="button" class="b-sound" aria-pressed="false"><span class="s">Sound</span><span class="k">off</span></button>
  <button type="button" class="b-tilt tilt" hidden><span class="s">Tilt lamp</span></button>`;

// ---------- Braille geometry ----------
// u = dot spacing in CSS px. Real paper: 2.5 mm dots, 6.1 mm cells, 10 mm lines, so pitch 2.45u, line 4u, dot radius .3u, height .2u.
const brEls = () => $$('.br');
function layoutBraille(el, mobile) {
  const cells = el._cells || (el._cells = translate(el.dataset.br));
  const u = +(mobile ? el.dataset.um : el.dataset.u);
  const pitch = u * 2.45, R = u * 0.36, rowH = 2 * u + 2 * R, gap = u * 1.8;
  const avail = Math.max(el.parentElement.clientWidth - 2, pitch * 4);
  // greedy wrap on space cells, never inside a word
  const words = []; let cur = [];
  for (const c of cells) { if (c.kind === 'space') { if (cur.length) words.push(cur); cur = []; } else cur.push(c); }
  if (cur.length) words.push(cur);
  const rows = []; let row = [];
  for (const w of words) {
    const need = (row.length ? row.length + 1 : 0) + w.length;
    if (row.length && need * pitch > avail) { rows.push(row); row = []; }
    if (row.length) row.push({ mask: 0, ink: ' ', kind: 'space' });
    row.push(...w);
  }
  if (row.length) rows.push(row);
  el._g = { u, pitch, R, rowH, gap, rows, H: u * (+el.dataset.h || 0.22) };
  el.style.height = `${rows.length * rowH + (rows.length - 1) * gap}px`;
  el.style.width = `${Math.max(...rows.map((r) => r.length)) * pitch}px`;
  el.textContent = rows.map((r) => toUnicode(r)).join('\n'); // shown only without WebGL
  el.style.fontSize = `${u * 2.6}px`; el.style.lineHeight = `${rowH + gap}px`; el.style.whiteSpace = 'pre';
}
function braillePrims(el, ox, oy, out) {
  const { u, pitch, R, rowH, gap, rows, H } = el._g;
  rows.forEach((row, ri) => row.forEach((c, ci) => {
    for (let k = 0; k < 6; k++) if (c.mask >> k & 1) {
      out.push(ox + ci * pitch + R + (k >= 3 ? u : 0), oy + ri * (rowH + gap) + R + (k % 3) * u, R, 0, DOT, H, 0, 0, 0, 0, 0, 0);
    }
  }));
}

// ---------- geometry ----------
const G = {};
function geometry() {
  const vw = innerWidth, vh = innerHeight;
  const mobile = vw < 900;
  G.vw = vw; G.vh = vh; G.mobile = mobile;
  if (!mobile) {
    const rail = 150, M = Math.max(16, Math.min(44, vw * 0.025));
    G.sheetW = Math.min(1240, vw - M - rail - 18);
    G.sheetX = Math.max(M, Math.round((vw - G.sheetW - rail) / 2));
    G.paperTop = 22; G.tabsH = 0; G.axis = 0;
    G.edge = G.sheetX + G.sheetW;           // sheets emerge from under the tab rail here
    G.travel = G.sheetW;
  } else {
    G.sheetX = 8; G.sheetW = vw - 16; G.paperTop = 10;
    const safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tabs-h')) || 66;
    G.tabsH = safe; G.axis = 1;
    G.edge = vh - G.tabsH;
    G.travel = vh - G.tabsH - G.paperTop;
  }
  const r = document.documentElement.style;
  r.setProperty('--sheet-x', `${G.sheetX}px`); r.setProperty('--sheet-w', `${G.sheetW}px`); r.setProperty('--paper-top', `${G.paperTop}px`);
  // tab rects
  G.tabs = TABS.map((t, k) => {
    if (!mobile) { const h = 84, y = G.paperTop + 96 + k * (h + 12); return { x: G.edge, y, w: 138, h }; }
    const n = TABS.length, gap = 6, w = (vw - 16 - gap * (n - 1)) / n;
    return { x: 8 + k * (w + gap), y: vh - G.tabsH + 6, w, h: G.tabsH + 10 };
  });
  TABS.forEach((t, k) => { const r = G.tabs[k]; Object.assign(t.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${mobile ? G.tabsH - 6 : r.h}px` }); });
  const slip = $('.slip');
  if (!mobile) { const last = G.tabs[G.tabs.length - 1]; G.slip = { x: G.edge + 8, y: last.y + last.h + 40, w: 150, h: 142 }; }
  else G.slip = { x: 14, y: G.paperTop + 6, w: vw - 28, h: 46 }; // phones: a paper strip across the top of the stack
  Object.assign(slip.style, { left: `${G.slip.x}px`, top: `${G.slip.y}px`, width: `${G.slip.w}px`, height: mobile ? `${G.slip.h}px` : '' });
}

// ---------- renderer ----------
const canvas = $('#gl');
let R = null;
try { R = createRenderer(canvas); } catch (e) { R = null; }
if (!R) document.documentElement.classList.add('no-gl');
const tabBatch = R?.batch();
const quality = { scale: Math.min(devicePixelRatio || 1, 2), tier: 0, slow: 0 };

function layout() {
  geometry();
  document.documentElement.classList.toggle('mobile', G.mobile);
  for (const el of brEls()) layoutBraille(el, G.mobile);
  for (const s of SHEETS) {
    s.figs = $$('figure.fig', s.el).map((f) => {
      const def = FIGURES[f.dataset.fig]; const plate = $('.plate', f);
      const w = plate.clientWidth; const item = exp(f.dataset.fig) || proj(f.dataset.fig); const built = def.build(w, G.mobile, item);
      plate.style.height = `${built.h}px`;
      plate.innerHTML = (built.labels || []).map((l) => `<span class="lab ${l.cls || ''}" style="left:${l.x}px;top:${l.y}px">${esc(l.t)}</span>`).join('') + (built.brs || []).map((b) => `<span class="br" data-br="${esc(b.t)}" data-u="${b.u}" data-um="${b.u}" data-h="${b.h || 0.22}" aria-hidden="true" style="position:absolute;left:${b.x}px;top:${b.y}px;width:auto"></span>`).join('');
      for (const el of $$('.br', plate)) layoutBraille(el, G.mobile);
      const fo = { el: f, plate, def, built, batch: built.dynamic && R ? R.batch() : null, t: null, manual: null };
      const inp = $('input[type=range]', f);
      if (inp && !inp._wired) { inp._wired = true; inp.addEventListener('input', () => { const cur = s.figs.find((x) => x.el === f); if (cur) { cur.manual = inp.value / 100; inp.setAttribute('aria-valuetext', `Front ${inp.value}% of the way through the simulated run`); kick(); } }); }
      return fo;
    });
  }
  // relief in sheet content coordinates (0,0 = sheet box top-left at scroll 0)
  for (const s of SHEETS) {
    const out = []; const sr = s.el.getBoundingClientRect(); const st = s.el.scrollTop;
    for (const el of $$('.br', s.el)) { const r = el.getBoundingClientRect(); braillePrims(el, r.left - sr.left, r.top - sr.top + st, out); }
    for (const f of s.figs) {
      const r = f.plate.getBoundingClientRect(); f.ox = r.left - sr.left; f.oy = r.top - sr.top + st;
      for (const p of f.built.prims) out.push(...shift(p, f.ox, f.oy));
    }
    if (R) { (s.batch ||= R.batch()).set(new Float32Array(out)); }
    s.contentH = s.el.scrollHeight;
  }
  if (R) {
    const out = [];
    for (const el of $$('.tab .br')) { if (G.mobile) continue; const r = el.getBoundingClientRect(); braillePrims(el, r.left, r.top, out); }
    tabBatch.set(new Float32Array(out));
  }
  resizeCanvas();
  kick();
}
// primitives are 12 floats; geometry fields that are positions get the figure offset
function shift(p, ox, oy) {
  const q = p.slice(); const t = q[4];
  q[0] += ox; q[1] += oy;
  if (t === 1) { q[2] += ox; q[3] += oy; }
  return q;
}
function resizeCanvas() {
  if (!R) return;
  const s = quality.scale;
  R.resize(Math.round(G.vw * s), Math.round(G.vh * s));
  canvas.style.width = `${G.vw}px`; canvas.style.height = `${G.vh}px`;
}

// ---------- springs ----------
function stepSpring(s, k, c, dt) {
  const n = Math.max(1, Math.ceil(dt / (1 / 240))); const h = dt / n;
  for (let i = 0; i < n; i++) { const a = k * (s.t - s.x) - c * s.v; s.v += a * h; s.x += s.v * h; }
  if (Math.abs(s.t - s.x) < 5e-4 && Math.abs(s.v) < 5e-3) { s.x = s.t; s.v = 0; return false; }
  return true;
}

// ---------- lamp ----------
const LOW = () => (G.mobile ? 90 : 120), HIGH = 760;
const lamp = { x: { x: 0, v: 0, t: 0 }, y: { x: 0, v: 0, t: 0 }, z: { x: 96, v: 0, t: 96 }, high: false, held: false, reading: false, intro: 0, user: false };
function lampTo(x, y, snap = false) {
  if (lamp.held && !lamp.reading) return;
  lamp.x.t = x; lamp.y.t = y;
  if (snap || reduced) { lamp.x.x = x; lamp.y.x = y; lamp.x.v = lamp.y.v = 0; }
  kick();
}
function lampZ() { lamp.z.t = lamp.reading ? 34 : lamp.high ? HIGH : LOW(); kick(); }

// ---------- sheets / navigation ----------
let active = 0;
function go(i, { push = true, focus = true, instant = false } = {}) {
  i = Math.max(0, Math.min(SHEETS.length - 1, i));
  const from = active; if (i === from && !instant) { if (focus) focusHead(i); return; }
  active = i;
  const now = performance.now();
  SHEETS.forEach((s, j) => {
    const t = j <= i ? 0 : 1;
    if (s.o.t === t && !instant) return;
    s.o.t = t;
    // a fanned stack: sheets in between move a beat apart, the one you asked for leads on the way out and lands last on the way in
    const order = i > from ? j - from - 1 : from - j;
    s.o.wait = instant || reduced ? 0 : now + Math.max(0, order) * 55;
    if (instant || reduced) { s.o.x = t; s.o.v = 0; }
  });
  TABS.forEach((t) => (+t.dataset.i === i ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current')));
  SHEETS.forEach((s, j) => { s.el.inert = j !== i; });
  if (push) history.pushState(null, '', i ? `#${SHEETS[i].key}` : location.pathname);
  SHEETS[i].el.style.visibility = 'visible';
  if (focus) focusHead(i);
  say(i ? `${SHEETS[i].title} sheet` : `${C.person.name}, cover sheet`);
  kick();
}
function focusHead(i) { $(`#h-${SHEETS[i].key}`)?.focus({ preventScroll: true }); }
const fromHash = () => Math.max(0, SHEETS.findIndex((s) => `#${s.key}` === location.hash));

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const k = a.getAttribute('href').slice(1);
  const i = k ? SHEETS.findIndex((s) => s.key === k) : 0;
  if (i < 0) return;
  e.preventDefault(); go(i);
});
addEventListener('popstate', () => go(fromHash(), { push: false }));
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && active && !e.target.closest('input, textarea')) go(0);
});

// ---------- input: the pointer is the lamp ----------
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' && !lamp.reading) return;
  if (!lamp.reading) { lamp.user = true; lamp.intro = 0; lampTo(e.clientX, e.clientY); for (const f of SHEETS[active].figs) if (f.manual != null && e.target.closest?.('.plate') === f.plate) f.manual = null; }
}, { passive: true });
addEventListener('pointerdown', (e) => {
  if (e.target.closest('.br, button, a, input')) return;
  if (e.pointerType === 'touch') { lamp.user = true; lamp.intro = 0; lampTo(e.clientX, e.clientY - 40); }
}, { passive: true });

// ---------- reading by touch ----------
let sound = false, audio = null;
function tick() {
  if (!sound) return;
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  const n = audio.createBuffer(1, audio.sampleRate * 0.03, audio.sampleRate); const d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audio.sampleRate * 0.004));
  const src = audio.createBufferSource(); src.buffer = n;
  const f = audio.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 1.2;
  const g = audio.createGain(); g.gain.value = 0.5;
  src.connect(f).connect(g).connect(audio.destination); src.start();
}
function speak(word) {
  if (!sound || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(word); u.rate = 1.25; speechSynthesis.speak(u);
}
const dotsOf = (m) => [1, 2, 3, 4, 5, 6].filter((k) => m >> (k - 1) & 1).join(' ');
const spoken = (c) => (c.kind === 'cap' ? (c.ink === 'caps' ? 'capitals' : c.ink ? 'capital' : '') : c.kind === 'num' ? 'number' : c.ink === ' ' ? 'space' : c.ink === '´' ? 'acute accent' : c.ink);
const printed = (c) => (c.kind === 'cap' ? (c.ink ? (c.ink === 'caps' ? 'CAPS' : 'Cap') : '') : c.kind === 'num' ? '#' : c.ink.trim());

function readCell(el, ri, ci, { keyboard = false } = {}) {
  const g = el._g; const row = g.rows[ri]; if (!row || ci < 0 || ci >= row.length) return;
  const key = `${ri}:${ci}`; if (el._last === key) return; el._last = key;
  const c = row[ci];
  const r = el.getBoundingClientRect();
  const cx = r.left + ci * g.pitch + g.R + g.u / 2, cy = r.top + ri * (g.rowH + g.gap) + g.R + g.u;
  lamp.reading = true; lampZ();
  lamp.x.t = cx - g.u * 2.2; lamp.y.t = cy - g.u * 1.6; kick();
  el._prints ||= new Map();
  const ink = printed(c);
  if (ink && !el._prints.has(key)) {
    const s = document.createElement('span');
    s.className = `br-ink${c.kind === 'cap' || c.kind === 'num' || c.ink === '´' ? ' small' : ''}`;
    s.textContent = ink;
    s.style.left = `${ci * g.pitch + g.R + g.u / 2}px`; s.style.top = `${ri * (g.rowH + g.gap) - Math.max(6, g.u * 0.45)}px`;
    s.style.fontSize = s.classList.contains('small') ? '' : `${Math.max(13, g.u * 1.5)}px`;
    el.appendChild(s); el._prints.set(key, s);
  } else if (el._prints.has(key)) el._prints.get(key).classList.remove('fade');
  clearTimeout(el._fade);
  tick(); const w = spoken(c); if (w) speak(w);
  if (keyboard) { el.setAttribute('aria-valuenow', String(ci + 1)); el.setAttribute('aria-valuetext', `${w || 'blank'}, dots ${dotsOf(c.mask) || 'none'}`); }
}
function endRead(el) {
  lamp.reading = false; lampZ(); el._last = null;
  clearTimeout(el._fade);
  el._fade = setTimeout(() => { el._prints?.forEach((s) => s.classList.add('fade')); setTimeout(() => { el._prints?.forEach((s) => s.remove()); el._prints?.clear(); }, 1000); }, 2600);
}
function cellAt(el, x, y) {
  const g = el._g; const r = el.getBoundingClientRect();
  const ri = Math.max(0, Math.min(g.rows.length - 1, Math.floor((y - r.top + g.gap / 2) / (g.rowH + g.gap))));
  return [ri, Math.floor((x - r.left) / g.pitch)];
}
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.br'); if (!el || !el._g) return;
  e.preventDefault(); el.setPointerCapture(e.pointerId); el._reading = true; lamp.intro = 0; lamp.user = true;
  readCell(el, ...cellAt(el, e.clientX, e.clientY));
});
document.addEventListener('pointermove', (e) => { const el = e.target.closest?.('.br'); if (el?._reading) readCell(el, ...cellAt(el, e.clientX, e.clientY)); });
const stopRead = (e) => { const el = e.target.closest?.('.br'); if (el?._reading) { el._reading = false; endRead(el); } };
document.addEventListener('pointerup', stopRead); document.addEventListener('pointercancel', stopRead);

// feeling a plate: drag across the CoMSAIL fields, the naive seams catch the finger (tick, buzz, a printed mark)
document.addEventListener('pointerdown', (e) => {
  const plate = e.target.closest('figure[data-fig="comsail"] .plate'); if (!plate) return;
  const f = SHEETS[active].figs.find((x) => x.plate === plate); if (!f) return;
  plate.setPointerCapture(e.pointerId); plate._feel = { f, last: null }; lamp.reading = true; lamp.intro = 0; lampZ();
});
document.addEventListener('pointermove', (e) => {
  const plate = e.target.closest?.('.plate'); const st = plate?._feel; if (!st) return;
  const r = plate.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
  lamp.x.t = e.clientX - 46; lamp.y.t = e.clientY - 34; kick();
  const [fx, fy] = st.f.built.seams, S = st.f.built.S, cx = fx + S / 2, cy = fy + S / 2;
  const inside = x > fx && x < fx + S && y > fy && y < fy + S;
  if (inside && st.last) {
    const crossX = (st.last[0] - cx) * (x - cx) < 0, crossY = (st.last[1] - cy) * (y - cy) < 0;
    if (crossX || crossY) {
      tick(); navigator.vibrate?.(12);
      const m = document.createElement('span'); m.className = 'br-ink small seam'; m.textContent = 'seam';
      m.style.left = `${crossX ? cx : x}px`; m.style.top = `${crossY ? cy - 6 : y - 10}px`; plate.appendChild(m);
      setTimeout(() => m.classList.add('fade'), 900); setTimeout(() => m.remove(), 2000);
    }
  }
  st.last = inside ? [x, y] : null;
});
const endFeel = (e) => { const plate = e.target.closest?.('.plate'); if (plate?._feel) { plate._feel = null; lamp.reading = false; lampZ(); } };
document.addEventListener('pointerup', endFeel); document.addEventListener('pointercancel', endFeel);

// keyboard reading on the display name: a slider over its cells
const nameBr = $('.br[data-key="name"]');
if (nameBr) {
  Object.assign(nameBr, { tabIndex: 0 });
  nameBr.setAttribute('role', 'slider'); nameBr.removeAttribute('aria-hidden');
  nameBr.setAttribute('aria-label', `Braille for ${C.person.name}. Use the arrow keys to read it one cell at a time.`);
  nameBr.setAttribute('aria-valuemin', '1');
  let kc = -1;
  nameBr.addEventListener('keydown', (e) => {
    const g = nameBr._g; const all = g.rows.flatMap((r, ri) => r.map((_, ci) => [ri, ci]));
    nameBr.setAttribute('aria-valuemax', String(all.length));
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key] ?? (e.key === 'Home' ? -999 : e.key === 'End' ? 999 : 0);
    if (!d) return;
    e.preventDefault(); kc = Math.max(0, Math.min(all.length - 1, kc + d));
    nameBr._last = null; readCell(nameBr, ...all[kc], { keyboard: true }); lamp.reading = false; lampZ();
    say(nameBr.getAttribute('aria-valuetext'));
  });
  nameBr.addEventListener('blur', () => { kc = -1; endRead(nameBr); });
}

// ---------- controls ----------
const bHigh = $('.b-high'), bHold = $('.b-hold'), bSound = $('.b-sound'), bTilt = $('.b-tilt');
bHigh.addEventListener('click', () => { lamp.high = !lamp.high; bHigh.setAttribute('aria-pressed', lamp.high); $('.s', bHigh).textContent = lamp.high ? 'Lower lamp' : 'Raise lamp'; lampZ(); say(lamp.high ? 'Lamp raised. Varnished layers catch the light.' : 'Lamp lowered. Raised layers throw shadows.'); });
bHold.addEventListener('click', () => { lamp.held = !lamp.held; bHold.setAttribute('aria-pressed', lamp.held); $('.s', bHold).textContent = lamp.held ? 'Free lamp' : 'Hold lamp'; say(lamp.held ? 'Lamp held in place.' : 'Lamp follows your pointer.'); });
bSound.addEventListener('click', () => { sound = !sound; bSound.setAttribute('aria-pressed', sound); $('.k', bSound).textContent = sound ? 'on' : 'off'; if (sound) { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); tick(); } });
const coarse = matchMedia('(pointer: coarse)').matches;
if (coarse && 'DeviceOrientationEvent' in window) {
  bTilt.hidden = false;
  bTilt.addEventListener('click', async () => {
    try { if (typeof DeviceOrientationEvent.requestPermission === 'function' && (await DeviceOrientationEvent.requestPermission()) !== 'granted') return; } catch { return; }
    let base = null;
    addEventListener('deviceorientation', (e) => {
      if (e.beta == null || lamp.reading) return;
      base ||= { b: e.beta, g: e.gamma };
      const k = (v) => Math.max(-1, Math.min(1, v / 22));
      lamp.user = true; lamp.intro = 0;
      lampTo(G.vw / 2 + k(e.gamma - base.g) * G.vw * 0.55, G.vh * 0.42 + k(e.beta - base.b) * G.vh * 0.5);
    });
    bTilt.hidden = true; say('Tilt your phone to move the lamp.');
  });
}
$('.tx-toggle')?.addEventListener('click', (e) => {
  const b = e.currentTarget; const tx = $('#tx'); const open = tx.hidden;
  if (open && !tx.innerHTML) {
    const rows = [...new Set(brEls().map((el) => el.dataset.br))].map((t) => `<tr><th scope="row">${esc(t)}</th><td class="u" lang="en-Brai">${toUnicode(translate(t))}</td></tr>`).join('');
    tx.innerHTML = `<table><caption class="sr-only">Every Braille line on this site with its print text</caption>${rows}</table>`;
  }
  tx.hidden = !open; b.setAttribute('aria-expanded', open); b.textContent = open ? 'Hide the transcription' : 'Show the transcription';
  requestAnimationFrame(layout);
});
$('.print-btn:not(.copy-email)')?.addEventListener('click', () => { if (active !== 1) go(1, { focus: false }); setTimeout(() => print(), 50); });
$('.copy-email')?.addEventListener('click', async () => {
  const s = copy.site?.contact || {};
  try { await navigator.clipboard.writeText(C.contact.email); say(s.copied || 'Email address copied.'); }
  catch { say((s.copyFailed || 'My email is {email}.').replace('{email}', C.contact.email)); }
});
SHEETS.forEach((s) => s.el.addEventListener('scroll', kick, { passive: true }));
reduceMQ.addEventListener('change', (e) => { reduced = e.matches; });

// ---------- frame ----------
let raf = 0, last = 0;
const frameTimes = [];
function kick() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = 0; kick(); } });

function frame(now) {
  raf = 0;
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60); last = now;
  let busy = false;

  // intro: the lamp is carried in low across the name once, until you take it
  if (lamp.intro > 0) {
    lamp.intro = Math.max(0, lamp.intro - dt / 2.4);
    const k = 1 - lamp.intro, e = 1 - Math.pow(1 - k, 3);
    const nr = nameBr?.getBoundingClientRect();
    const y0 = nr ? nr.top + nr.height * 0.2 : G.vh * 0.4;
    lamp.x.t = G.sheetX - 120 + e * (Math.min(G.vw, (nr?.right ?? G.vw * 0.6)) - G.sheetX + 60);
    lamp.y.t = y0 - 40 + Math.sin(k * Math.PI) * 30;
    busy = true;
  }
  const lk = reduced ? 900 : lamp.reading ? 520 : 240, lc = 2 * Math.sqrt(lk) * 0.95;
  busy = stepSpring(lamp.x, lk, lc, dt) | busy;
  busy = stepSpring(lamp.y, lk, lc, dt) | busy;
  busy = stepSpring(lamp.z, 120, 2 * Math.sqrt(120), dt) | busy;

  for (const s of SHEETS) {
    if (s.o.wait && now < s.o.wait) { busy = true; continue; }
    busy = stepSpring(s.o, 150, 23, dt) | busy;
    s.o.x = Math.max(-0.02, Math.min(1, s.o.x));
  }
  // wildfire time follows the lamp across its map
  for (const s of SHEETS) for (const f of s.figs) if (f.def.update && f.batch) {
    const t = f.def.time?.(f, lamp, s) ?? null;
    if (t != null && Math.abs(t - (f.t ?? -1)) > 0.004) { f.t = t; f.batch.set(new Float32Array(f.def.update(f, t).flatMap((p) => shift(p, f.ox, f.oy)))); f.def.onTime?.(f, t); }
  }

  syncSheets();
  if (R) { draw(); track(dt); }
  if (busy) kick();
}

// sheet i is visible where no sheet above it has landed; DOM and GL use the same numbers in the same frame
function syncSheets() {
  for (let i = 0; i < SHEETS.length; i++) {
    const s = SHEETS[i]; const off = s.o.x * G.travel;
    let cover = G.travel; // how far from the sheet's leading edge it stays visible
    for (let j = i + 1; j < SHEETS.length; j++) cover = Math.min(cover, SHEETS[j].o.x * G.travel - off + (G.axis ? 0 : 0));
    const hidden = (s.o.x >= 0.999 && i !== active) || cover <= 0.5; // the sheet you asked for stays focusable while it waits its beat
    s.hidden = hidden; s.off = off; s.cover = cover;
    s.el.style.visibility = hidden ? 'hidden' : 'visible';
    if (G.axis === 0) {
      s.el.style.transform = `translate3d(${off}px,0,0)`;
      const right = Math.max(0, G.sheetW - cover, off);
      s.el.style.clipPath = right > 0.5 ? `inset(0 ${right}px 0 0)` : '';
    } else {
      s.el.style.transform = `translate3d(0,${off}px,0)`;
      const visH = G.vh - G.tabsH - off; const bottom = Math.max(0, (G.vh - G.tabsH) - Math.min(visH, cover), off);
      s.el.style.clipPath = bottom > 0.5 ? `inset(0 0 ${bottom}px 0)` : '';
    }
  }
}

function draw() {
  if (!R) return;
  const layers = [];
  for (const s of SHEETS) {
    if (s.hidden) continue;
    const scroll = s.el.scrollTop; const v = Math.abs(s.o.v) * G.travel;
    const moving = s.o.x > 0.0005;
    const curl = [Math.min(54, v * 0.018) * (reduced ? 0 : 1), 0.6 + (moving ? Math.min(1, s.o.x * 10) * 3.5 : 0), G.axis, 1];
    let x = G.sheetX, y = G.paperTop - scroll, w = G.sheetW, h = Math.max(s.contentH, G.vh) + 400;
    if (G.axis === 0) { x += s.off; w = Math.max(0, Math.min(w, G.edge - x)); }
    else { y += s.off; h = Math.max(0, G.vh - G.tabsH - y); }
    const ox = G.sheetX + (G.axis ? 0 : s.off), oy = (G.axis ? s.off : 0) - scroll;
    const clip = G.axis === 0 ? [x, 0, x + w, G.vh] : [x, Math.max(y, 0), x + w, G.vh - G.tabsH];
    layers.push({ id: s.i, rect: [x, y, w, h], curl, origin: [ox, oy], paperOrigin: [x, y], clip, batches: [s.batch, ...s.figs.map((f) => f.batch).filter(Boolean)] });
  }
  // tabs lie on top: the current one joins its sheet, the rest are separate slips
  const top = SHEETS[active];
  G.tabs.forEach((t, k) => {
    const isActive = k + 1 === active && !top.hidden && top.o.x < 0.02;
    const rect = G.axis === 0 ? [isActive ? t.x - 12 : t.x + 3, t.y, t.w + (isActive ? 15 : 0), t.h] : [t.x, isActive ? t.y - 16 : t.y + 3, t.w, t.h + (isActive ? 16 : 0)];
    const L = layers.find((l) => l.id === active);
    layers.push({ id: isActive ? active : 15, rect, curl: [0, 0.6, G.axis, 1], origin: [0, 0], paperOrigin: isActive && L ? L.paperOrigin : [0, 0], clip: [0, 0, G.vw, G.vh], batches: [] });
  });
  if (G.slip.h) layers.push({ id: 14, rect: [G.slip.x, G.slip.y, G.slip.w, G.slip.h], curl: [0, G.mobile ? 2.2 : 0.6, 0, 1], origin: [0, 0], paperOrigin: [0, 0], clip: [0, 0, G.vw, G.vh], batches: [] });
  layers.push({ id: 15, rect: null, origin: [0, 0], clip: [0, 0, G.vw, G.vh], batches: [tabBatch] });
  R.render({ view: [G.vw, G.vh], scale: quality.scale, lamp: [lamp.x.x, lamp.y.x, lamp.z.x], power: 0.62, varnish: 1, layers });
}

// quality tier: step the render scale down when frames run long
function track(dt) {
  frameTimes.push(dt); if (frameTimes.length < 45) return;
  const sorted = [...frameTimes].sort((a, b) => a - b); frameTimes.length = 0;
  const p75 = sorted[Math.floor(sorted.length * 0.75)];
  if (p75 > 1 / 42 && quality.scale > 0.76) { quality.scale = Math.max(0.75, quality.scale - 0.5); resizeCanvas(); }
}

// ---------- boot ----------
let resizeT = 0;
addEventListener('resize', () => { cancelAnimationFrame(resizeT); resizeT = requestAnimationFrame(() => { quality.scale = Math.min(devicePixelRatio || 1, 2); layout(); }); });
await document.fonts.ready;
layout();
if (!R) {
  bHigh.hidden = true; bHold.hidden = true; bTilt.hidden = true;
  document.documentElement.classList.add('no-gl');
}
const start = fromHash();
go(start, { push: false, focus: false, instant: true });
syncSheets();
const nr = nameBr?.getBoundingClientRect();
lampTo(nr ? nr.left + nr.width * 0.25 : G.vw * 0.35, nr ? nr.top - 56 : G.vh * 0.25, true);
lamp.z.x = lamp.z.t = LOW();
if (R && !reduced && start === 0) { lamp.intro = 1; lamp.x.x = G.sheetX - 140; }
kick();
window.__raised = { G, lamp, SHEETS, go, quality, R };
window.__ready = true;
