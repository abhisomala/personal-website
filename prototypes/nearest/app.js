// Nearest Neighbors. One matrix (embeddings.json) drives the map, the ranking and the accessible list.
import * as C from '../shared/content.js';
import { buildCorpus, GROUPS, PRESETS, deq, mulberry32, mapdemoRelevant } from './corpus.js';

const UMAP_URL = 'https://cdn.jsdelivr.net/npm/umap-js@1.4.0/+esm';
const TF_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm';
const MODEL_MB = 23; // all-MiniLM-L6-v2 q8 weights plus tokenizer, before the ONNX runtime
const $ = (s) => document.querySelector(s);
const body = document.body;
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
rmq.addEventListener?.('change', (e) => { reduce = e.matches; });
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fmtMs = (ms) => (ms < 1 ? ms.toFixed(2) : ms < 10 ? ms.toFixed(1) : Math.round(ms).toString());
// Browsers round performance.now() to 0.1 ms here, so anything faster reads as under 0.1 ms.
const inMs = (ms) => (ms < 0.1 ? 'in under 0.1 ms' : `in ${fmtMs(ms)} ms`);

// ---------- data: one shared matrix
const E = await fetch('./embeddings.json').then((r) => r.json());
const rowOf = new Map(E.ids.map((id, i) => [id, i]));
const seenTexts = new Set();
const P = buildCorpus().filter((p) => {
  if (!rowOf.has(p.id) || seenTexts.has(p.text)) return false;
  seenTexts.add(p.text);
  return true;
});
const N = P.length;
const unit = (v) => { let n = 0; for (const x of v) n += x * x; n = Math.sqrt(n) || 1; return Float32Array.from(v, (x) => x / n); };
const RAW = P.map((p) => deq(E.vectors[rowOf.get(p.id)])); // exactly what the build fed UMAP
P.forEach((p, i) => { p.i = i; p.row = rowOf.get(p.id); p.v = unit(RAW[i]); p.G = GROUPS[p.g]; });
const PV = Object.fromEntries(Object.entries(E.presets).map(([k, q]) => [k, unit(deq(q))]));
const PRE = Object.fromEntries(PRESETS.map((x) => [x.id, x]));
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// ---------- keyword ranking (BM25), for instant free text and the MAP demo
const STOP = new Set('a an and the of to in on for with from by at as is are was were be been it its this that i we my our me you what who how which or not no into than then so do does did can cannot about'.split(' '));
const tok = (s) => (s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]+(?:[.+][a-z0-9]+)*/g) ?? [])
  .filter((w) => !STOP.has(w)).map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w));
const DOCS = P.map((p) => tok(p.text));
const AVGDL = DOCS.reduce((s, d) => s + d.length, 0) / N;
const DF = new Map();
DOCS.forEach((d) => new Set(d).forEach((w) => DF.set(w, (DF.get(w) ?? 0) + 1)));
function keyword(q) {
  const t0 = performance.now();
  const qs = [...new Set(tok(q))];
  const sc = DOCS.map((d) => qs.reduce((s, w) => {
    const f = d.filter((x) => x === w).length;
    if (!f) return s;
    const idf = Math.log(1 + (N - DF.get(w) + 0.5) / (DF.get(w) + 0.5));
    return s + idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.length / AVGDL));
  }, 0));
  const mx = Math.max(...sc) || 1;
  return { sc: sc.map((x) => x / mx), ms: performance.now() - t0, hits: sc.filter((x) => x > 0).length };
}
function cosine(qv) {
  const t0 = performance.now();
  const sc = P.map((p) => dot(qv, p.v));
  return { sc, ms: performance.now() - t0 };
}
const avgPrecision = (order, rel) => {
  let hits = 0, sum = 0; const R = P.filter(rel).length;
  order.forEach((i, k) => { if (rel(P[i])) { hits++; sum += hits / (k + 1); } });
  return R ? sum / R : 0;
};

// ---------- DOM points
const MARKS = {
  circle: '<circle r="4.2" fill="currentColor"/>',
  ring: '<circle r="3.8" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  triangle: '<path d="M0-5 4.6 3.2h-9.2z" fill="currentColor"/>',
  'tri-down': '<path d="M0 5 4.6-3.2h-9.2z" fill="currentColor"/>',
  square: '<rect x="-3.6" y="-3.6" width="7.2" height="7.2" fill="currentColor"/>',
  diamond: '<path d="M0-5 5 0 0 5-5 0z" fill="currentColor"/>',
  hex: '<path d="M4.4-2.5v5L0 5l-4.4-2.5v-5L0-5z" fill="currentColor"/>',
  star: '<path d="m0-5 1.5 3.1 3.4.4-2.5 2.3.7 3.4L0 2.5l-3 1.7.6-3.4L-4.9-1.5l3.4-.4z" fill="currentColor"/>',
  plus: '<path d="M0-4.6v9.2M-4.6 0h9.2" stroke="currentColor" stroke-width="2"/>',
  cross: '<path d="m-3.4-3.4 6.8 6.8m0-6.8-6.8 6.8" stroke="currentColor" stroke-width="2"/>',
};
const ptsEl = $('#pts');
for (const p of P) {
  const li = document.createElement('li');
  li.className = 'pt';
  li.style.setProperty('--c', p.G.color);
  const tag = p.href ? 'a' : 'button';
  const extra = p.href ? `href="${p.href}"${p.href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}` : 'type="button"';
  li.innerHTML = `<${tag} class="hit" ${extra} tabindex="-1" data-i="${p.i}"><svg class="mk" viewBox="-6 -6 12 12" aria-hidden="true">${MARKS[p.G.mark]}</svg><span class="lab" aria-hidden="true"></span><span class="line"><span class="sc" aria-hidden="true"></span><span class="tx"></span></span></${tag}>`;
  li.querySelector('.lab').textContent = p.short;
  li.querySelector('.tx').textContent = p.text;
  p.li = li; p.hit = li.firstChild; p.lab = li.querySelector('.lab'); p.line = li.querySelector('.line'); p.sc = li.querySelector('.sc');
  p.x = { x: 0, v: 0, t: 0 }; p.y = { x: 0, v: 0, t: 0 }; p.k = { x: 0, v: 0, t: 0 }; p.la = { x: 0, v: 0, t: 0 };
  p.mode = 'map'; p.pend = null; p.rank = -1; p.score = null; p.hidden = true; p.w = {};
  ptsEl.appendChild(li);
}
P[0].hit.tabIndex = 0;

// ---------- viewport geometry
let W = 0, H = 0, DPR = 1, narrow = false, coarse = false, R = {};
const cv = $('#cv'), ctx = cv.getContext('2d');
let A = 1; // true aspect of the layout (width / height)
let transpose = false;
function geometry() {
  W = innerWidth; H = innerHeight; DPR = Math.min(2, devicePixelRatio || 1);
  narrow = W < 900; coarse = matchMedia('(pointer: coarse)').matches;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  if (!narrow) {
    const listX = 128, listW = Math.min(620, Math.max(380, W * 0.5 - 170));
    R = {
      listX, listW, headY: 168,
      full: { x: 70, y: 150, w: W - 140, h: H - 150 - 172 },
      side: { x: listX + 14 + listW + 72, y: 128, w: W - (listX + 14 + listW + 72) - 44, h: H - 128 - 172 },
    };
  } else {
    const listX = 56, stripW = 26;
    R = {
      listX, listW: W - listX - 14 - stripW - 34, headY: 104,
      full: { x: 22, y: 112, w: W - 44, h: H - 112 - 170 },
      side: { x: W - stripW - 12, y: 112, w: stripW, h: H - 112 - 190 }, strip: true,
    };
  }
  const mb = document.querySelector('.mast').getBoundingClientRect().bottom;
  R.headY = Math.max(R.headY, Math.round(mb + (narrow ? 14 : 26)));
  if (body.dataset.mode === 'map' || !narrow) { const top = Math.round(mb + (narrow ? 28 : 40)); R.full.h -= Math.max(0, top - R.full.y); R.full.y = Math.max(R.full.y, top); }
  document.documentElement.style.setProperty('--listX', `${R.listX + 14}px`);
  document.documentElement.style.setProperty('--listW', `${R.listW}px`);
  document.documentElement.style.setProperty('--headY', `${R.headY}px`);
}
geometry();

// ---------- layout (normalized to [0,1]) from UMAP, live or precomputed
const L = P.map(() => [0.5, 0.5]);
let rawB = { x0: 0, x1: 1, y0: 0, y1: 1 };
function normalize(emb, relax) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of emb) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  rawB = { x0, x1, y0, y1 };
  const a = (x1 - x0) / (y1 - y0 || 1);
  transpose = narrow && a > 1;
  A = transpose ? 1 / a : a;
  emb.forEach(([x, y], i) => {
    const u = (x - x0) / (x1 - x0 || 1), v = 1 - (y - y0) / (y1 - y0 || 1);
    L[i] = transpose ? [v, u] : [u, v];
  });
  if (relax) {
    // Deterministic nudge so no two marks sit on each other. Same on every load.
    const d = 0.05;
    for (let it = 0; it < 80; it++) for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const dx = (L[j][0] - L[i][0]) * A, dy = L[j][1] - L[i][1], r = Math.hypot(dx, dy);
      if (r < d && r > 0) { const m = (d - r) / 2 / r; L[i][0] -= dx * m / A; L[i][1] -= dy * m; L[j][0] += dx * m / A; L[j][1] += dy * m; }
    }
  }
}

// ---------- springs
const spring = (s, K, D, dt) => { s.v += (K * (s.t - s.x) - D * s.v) * dt; s.x += s.v * dt; };
const settled = (s, e = 0.05) => Math.abs(s.t - s.x) < e && Math.abs(s.v) < e;
const snap = (s, t = s.t) => { s.x = s.t = t; s.v = 0; };
const cam = { cx: { x: 0, v: 0, t: 0 }, cy: { x: 0, v: 0, t: 0 }, w: { x: 0, v: 0, t: 0 }, h: { x: 0, v: 0, t: 0 }, z: { x: 1, v: 0, t: 1 }, px: { x: 0, v: 0, t: 0 }, py: { x: 0, v: 0, t: 0 } };
const camKeys = Object.keys(cam);
const modeT = { x: 0, v: 0, t: 0 }; // 0 map, 1 list or résumé
function fitRegion(r, free) {
  let w = r.w, h = r.h;
  if (!free) { const ra = r.w / r.h, s = 1.75; if (ra > A * s) w = h * A * s; else if (ra < A / s) h = (w / A) * s; }
  return { cx: r.x + r.w / 2, cy: r.y + r.h / 2, w, h };
}
function camTo(r, { z = 1, px = 0, py = 0, free = false, now = false } = {}) {
  const f = fitRegion(r, free);
  const set = { cx: f.cx, cy: f.cy, w: f.w, h: f.h, z, px, py };
  for (const k of camKeys) { cam[k].t = set[k]; if (now || reduce) snap(cam[k]); }
  needLabels = true;
  kick();
}
const mapX = (i) => cam.cx.x + (L[i][0] - 0.5) * cam.w.x * cam.z.x + cam.px.x;
const mapY = (i) => cam.cy.x + (L[i][1] - 0.5) * cam.h.x * cam.z.x + cam.py.x;

// ---------- state
let mode = 'map';          // map | list | resume
let Q = null;              // current query {kind, title, meta, sc, order, fig, proj}
let prevTop = -1;
let savedCam = null;
let openProj = null, openAt = 0;
let lens = null;           // {x, y, r, active}
let hoverRow = -1;
let lastRankMs = null, lastEmbedMs = null;
let introDone = false;
const announce = (s) => { $('#announce').textContent = s; };

// ---------- depth: one rank integer -> size, weight, opacity
function depth(r) {
  if (mode === 'resume') return null;
  const e = Math.exp(-r / 1.35);
  return {
    fs: (narrow ? 16.5 : 15) + (narrow ? 7.5 : 12.5) * e,
    wt: Math.round(400 + 250 * Math.exp(-r / 2.2)),
    a: 1 - 0.36 * smooth(10, 44, r),
    gap: (narrow ? 8 : 6) + 12 * e,
  };
}
function mapDepth(r) { // the same rank read on the map: labels of the nearest grow
  const e = Math.exp(-r / 2);
  return { fs: 0 + 6 * e, wt: Math.round(480 + 220 * e), on: r < 10 };
}

// ---------- ranking -> targets
function orderOf(sc) {
  const o = [...sc.keys()].sort((a, b) => sc[b] - sc[a]);
  // Hysteresis: the item being read keeps the front unless something clearly beats it.
  if (prevTop >= 0 && o[0] !== prevTop && sc[o[0]] - sc[prevTop] < 0.012 && mode === 'list') {
    o.splice(o.indexOf(prevTop), 1); o.unshift(prevTop);
  }
  return o;
}
function setQuery(q, { stay = false } = {}) {
  Q = q;
  q.order = orderOf(q.sc);
  q.order.forEach((i, r) => { P[i].rank = r; P[i].score = q.sc[i]; });
  lastRankMs = q.ms ?? lastRankMs;
  renderHead();
  if (mode === 'map' && !stay) enter('list');
  else if (mode === 'map') previewMap();
  else layoutList();
  const top = P[q.order[0]];
  announce(`${N} sentences ranked. First: ${top.text}`);
}
function enter(m) {
  const from = mode;
  if (m === mode && m !== 'list') return;
  if (from === 'map' && m !== 'map') savedCam = Object.fromEntries(camKeys.map((k) => [k, cam[k].t]));
  mode = m; body.dataset.mode = m; syncMapBtn();
  modeT.t = m === 'map' ? 0 : 1;
  if (m === 'map') {
    resetScroll();
    for (const p of P) setTarget(p, 'map', 0, 0, 0);
    Q = null; prevTop = -1; openProj = null; setPressed(null);
    if (savedCam && !R.strip) { for (const k of camKeys) cam[k].t = savedCam[k]; if (reduce) camKeys.forEach((k) => snap(cam[k])); }
    else camTo(R.full, { free: false });
    P.forEach((p) => { p.rank = -1; p.score = null; p.li.classList.remove('rel'); p.hit.tabIndex = -1; });
    P[0].hit.tabIndex = 0;
    reorderDom([...P.keys()]);
    $('#fig').innerHTML = ''; $('#print').hidden = true;
    document.documentElement.style.removeProperty('--docH');
    needLabels = true; previewMap();
    announce('Back on the map.');
  } else {
    if (m === 'resume') layoutResume(); else layoutList();
    const r = openProj ? hullFocus(openProj) : null;
    camTo(R.side, { free: !!R.strip, ...(r ?? {}) });
  }
  kick();
}
function setTarget(p, m, x, y, delay) {
  const pend = { m, x, y };
  if (reduce || delay <= 0) { applyPend(p, pend); p.pend = null; }
  else p.pend = { ...pend, at: performance.now() + delay * 1000 };
}
function applyPend(p, d) {
  p.mode = d.m;
  if (d.m !== 'map') { p.x.t = d.x; p.y.t = d.y; }
  p.k.t = d.m === 'map' ? 0 : 1;
  if (reduce) { if (d.m !== 'map') { snap(p.x); snap(p.y); } snap(p.k); }
}
function resetScroll() {
  const sy = scrollY;
  if (!sy) return;
  for (const p of P) { p.y.x -= sy; p.y.t -= sy; if (p.pend && p.pend.m !== 'map') p.pend.y -= sy; }
  window.scrollTo(0, 0);
}
const fadeSwap = () => { if (reduce) ptsEl.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }); };
function reorderDom(order) {
  fadeSwap();
  const f = document.activeElement;
  for (const i of order) ptsEl.appendChild(P[i].li);
  if (f && ptsEl.contains(f)) f.focus({ preventScroll: true });
}

function layoutList() {
  resetScroll();
  const o = Q.order;
  // Size first, then measure once, then place.
  o.forEach((i, r) => {
    const p = P[i], d = depth(r);
    p.d = d;
    const s = p.li.style;
    s.setProperty('--fs', `${d.fs.toFixed(1)}px`); s.setProperty('--wt', d.wt); s.setProperty('--op', d.fs.toFixed(1));
    s.setProperty('--lw', `${R.listW}px`);
    p.sc.textContent = Q.kind === 'kw' || (Q.kind === 'demo' && Q.dmode === 'kw') ? p.score.toFixed(2) : p.score.toFixed(2);
    p.li.classList.toggle('rel', !!Q.rel && Q.rel(p));
  });
  const hh = $('#lhead').offsetHeight;
  const heights = o.map((i) => P[i].line.offsetHeight);
  let y = R.headY + hh + 26;
  const mark = R.listX;
  const stagger = Q.stagger ?? 1;
  o.forEach((i, r) => {
    const p = P[i], d = p.d;
    y += d.fs * 0.66;
    const moved = p.mode !== 'list';
    p.reshuffle = !moved;
    const delay = moved ? stagger * 0.36 * (1 - Math.exp(-r / 9)) : 0.14 * (1 - Math.exp(-r / 9));
    setTarget(p, 'list', mark, y, p === P[prevTop] && r === 0 ? 0 : delay);
    p.hit.tabIndex = r === 0 ? 0 : -1;
    y += heights[r] - d.fs * 0.66 + Math.max(d.gap, coarse ? 44 - heights[r] : 0);
  });
  prevTop = o[0];
  document.documentElement.style.setProperty('--docH', `${Math.round(y + 200)}px`);
  reorderDom(o);
  kick();
}

// Résumé: the same points flown into résumé order, grouped under plain headings.
const RES_SECTIONS = [
  ['Contact', (p) => p.g === 'contact'],
  ['About', (p) => p.g === 'about' && p.kind !== 'edu'],
  ['Experience', (p) => p.g === 'work'],
  ['Education', (p) => p.kind === 'edu'],
  ['Projects', (p) => !!p.proj],
  ['Public impact', (p) => p.g === 'impact'],
  ['Awards', (p) => p.g === 'awards'],
  ['Skills', (p) => p.g === 'skills'],
];
const rheads = $('#rheads');
const rhEls = RES_SECTIONS.map(([h]) => { const e = document.createElement('h3'); e.className = 'rh'; e.textContent = h; rheads.appendChild(e); return e; });
function layoutResume() {
  resetScroll();
  Q = { kind: 'resume', title: 'Résumé', order: [] };
  renderHead();
  const fs = narrow ? 15.5 : 14.5;
  const seq = [];
  RES_SECTIONS.forEach(([, f], si) => P.forEach((p) => { if (f(p) && !seq.some((x) => x.p === p)) seq.push({ p, si }); }));
  for (const { p } of seq) {
    const s = p.li.style;
    const strong = p.kind === 'role' || p.kind === 'oneLine';
    s.setProperty('--fs', `${strong ? fs + 1 : fs}px`); s.setProperty('--wt', strong ? 620 : 420); s.setProperty('--op', fs);
    s.setProperty('--lw', `${R.listW}px`);
    p.sc.textContent = ''; p.li.classList.remove('rel');
  }
  const hh = $('#lhead').offsetHeight;
  const heights = seq.map(({ p }) => p.line.offsetHeight);
  let y = R.headY + hh + 30, cur = -1;
  seq.forEach(({ p, si }, k) => {
    if (si !== cur) {
      cur = si; y += k ? 22 : 0;
      rhEls[si].style.transform = `translate(${R.listX + 14}px, ${y}px)`; y += 26;
    }
    const f = parseFloat(p.li.style.getPropertyValue('--fs'));
    y += f * 0.66 + (p.kind === 'role' && k ? 8 : 0);
    setTarget(p, 'resume', R.listX, y, 0.3 * (1 - Math.exp(-k / 14)));
    y += heights[k] - f * 0.66 + 5;
  });
  Q.order = seq.map(({ p }) => p.i);
  seq.forEach(({ p }, r) => { p.rank = r; p.hit.tabIndex = r ? -1 : 0; });
  prevTop = -1;
  document.documentElement.style.setProperty('--docH', `${Math.round(y + 200)}px`);
  reorderDom(Q.order);
  $('#print').hidden = false;
  kick();
}

// ---------- list header and figures
const lq = $('#lq'), lm = $('#lm'), fig = $('#fig');
function renderHead() {
  if (!Q) return;
  lq.textContent = Q.title;
  lm.textContent = Q.meta ?? '';
  fig.innerHTML = '';
  if (Q.fig) Q.fig(fig);
}
const latencyFig = (el) => {
  const page = lastRankMs ?? 0;
  el.innerHTML = `<h3>Pipeline latency at the stealth EdTech startup</h3>
  <div class="bars mono"><span>before</span><i style="transform:scaleX(1)"></i><span>900 ms</span>
  <span>after</span><i style="transform:scaleX(${500 / 900})"></i><span>500 ms</span>
  <span>this page</span><i class="page" style="transform:scaleX(${Math.max(0.003, page / 900)})"></i><span>${page < 0.1 ? 'under 0.1' : fmtMs(page)} ms</span></div>
  <p>The bottom bar is measured here: ranking ${N} sentences by cosine similarity on your device${lastEmbedMs ? `, plus ${fmtMs(lastEmbedMs)} ms to embed your words` : ''}. A different job from a production pipeline, shown for scale.</p>`;
};
const nomicFig = (el) => {
  el.innerHTML = `<h3>Where this map comes from</h3><p>At Nomic AI I built embedding visualization and analytics infrastructure for 250,000+ monthly active users. This page has the same shape at the size of one site: ${N} sentences flattened out of my content, embedded once with all-MiniLM-L6-v2, laid out by UMAP in your browser, and searchable.</p>`;
};
function mapFig(el) {
  const kw = rankDemo('kw'), em = rankDemo('em');
  const on = Q.dmode;
  el.innerHTML = `<h3>What a MAP gain means, on this page's own search</h3>
  <p>One query, “${PRE.mapdemo.q}”, ranked two ways. Green dots mark the ${P.filter(mapdemoRelevant).length} OpenSight sentences I judge relevant. Average precision rewards ranking them high. MAP is its mean over many queries.</p>
  <div class="seg" role="group" aria-label="Ranking method"><button type="button" data-dm="kw" aria-pressed="${on === 'kw'}">Keyword</button><button type="button" data-dm="em" aria-pressed="${on === 'em'}">Embedding</button></div>
  <p class="mono">AP keyword ${kw.ap.toFixed(2)}, embedding ${em.ap.toFixed(2)}</p>
  <p>What MAP measures, not the lab's system. The lab's figure: a 40%+ MAP improvement in a recommendation pipeline serving 45,000 users.</p>`;
  el.querySelectorAll('[data-dm]').forEach((b) => b.addEventListener('click', () => runDemo(b.dataset.dm)));
}
function rankDemo(dm) {
  const r = dm === 'kw' ? keyword(PRE.mapdemo.q) : cosine(PV.mapdemo);
  const order = [...r.sc.keys()].sort((a, b) => r.sc[b] - r.sc[a]);
  return { ...r, ap: avgPrecision(order, mapdemoRelevant) };
}
function runDemo(dm) {
  const r = rankDemo(dm);
  setQuery({ kind: 'demo', dmode: dm, title: `“${PRE.mapdemo.q}”`, meta: `${dm === 'kw' ? 'Keyword (BM25) scores, scaled to the best match' : 'Cosine similarity'}. Ranked ${inMs(r.ms)}.`, sc: r.sc, ms: r.ms, rel: mapdemoRelevant, fig: mapFig });
  setTimeout(() => fig.querySelector(`[data-dm="${dm}"]`)?.focus({ preventScroll: true }), 0);
}
const PROJ_FIG = {
  opensight: (el) => { el.innerHTML = `<h3>OpenSight, opened</h3><p>The map shows its pipeline from the repo: ${C.projects.find((p) => p.id === 'opensight').pipeline.join(', ')}, with the five reasoning steps the router and agent run.</p>`; },
  serenade: (el) => { el.innerHTML = `<h3>Seren[ad]e, opened</h3><p>The map shows its pipeline: ${C.projects.find((p) => p.id === 'serenade').pipeline.join(', ')}.</p>`; },
  wildfire: (el) => { el.innerHTML = `<h3>Wildfire, opened</h3><p>Illustration. The dense cloud on the map is 1,600 simulated marks standing in for the 100K+ NASA VIIRS and MODIS datapoints the model trained on. They are not real detections.</p>`; },
  algae: (el) => { el.innerHTML = `<h3>Algae Bloom, opened</h3><p>The map plots ROC-AUC from the repo: 0.761 in-sample, inflated because folds shared states. 0.512 on states the model never saw, chance level, 95% CI 0.445 to 0.587. The signal that transfers across states is a band, 0.58 to 0.64.</p>`; },
};
const EXP_FIG = { 'stealth-edtech': latencyFig, nomic: nomicFig, 'vt-nlp': (el) => {
  el.innerHTML = `<h3>MAP, on this page's own search</h3><p>Rank one query by keyword and by embedding and watch the relevant sentences rise.</p><div class="lact"><button type="button" id="rundemo">Run the comparison</button></div>`;
  el.querySelector('#rundemo').addEventListener('click', () => runDemo('kw'));
} };

// ---------- query entry points
const metaCos = (ms, what) => `${N} sentences ranked by cosine similarity${what ? ` to ${what}` : ''} ${inMs(ms)}.`;
function runPreset(id) {
  if (id === 'resume') { setPressed('resume'); openProj = null; if (mode === 'resume') return; enter('resume'); announce('Résumé view. Print or save it as a PDF from the button at the top.'); return; }
  if (id === 'map') return enter('map');
  const pr = PRE[id];
  const r = cosine(PV[id]);
  openProj = GROUPS[id] && ['opensight', 'serenade', 'wildfire', 'algae'].includes(id) ? id : null; openAt = performance.now();
  setPressed(id);
  setQuery({ kind: 'preset', id, title: pr.label ?? GROUPS[id]?.name ?? 'Overview', meta: metaCos(r.ms, `“${pr.q}”`), sc: r.sc, ms: r.ms, fig: openProj ? PROJ_FIG[openProj] : null });
  if (mode !== 'map' && openProj) camTo(R.side, { free: !!R.strip, ...(hullFocus(openProj) ?? {}) });
  else if (mode !== 'map') camTo(R.side, { free: !!R.strip });
}
function runPoint(i) {
  const p = P[i];
  const r = cosine(p.v);
  openProj = p.proj ?? null; openAt = performance.now();
  setPressed(null);
  setQuery({ kind: 'point', title: `Nearest to “${p.short.replace(/…$/, '')}”`, meta: metaCos(r.ms, 'this sentence'), sc: r.sc, ms: r.ms, fig: (p.exp && EXP_FIG[p.exp]) || (openProj && PROJ_FIG[openProj]) || null });
  if (openProj) camTo(R.side, { free: !!R.strip, ...(hullFocus(openProj) ?? {}) });
}
function runCluster(g) {
  if (PV[g]) return runPreset(g);
  const mem = P.filter((p) => p.g === g);
  const qv = unit(mem[0].v.map((_, d) => mem.reduce((s, p) => s + p.v[d], 0)));
  const r = cosine(qv);
  openProj = null; setPressed(null);
  setQuery({ kind: 'cluster', title: GROUPS[g].name, meta: metaCos(r.ms, `the mean of its ${mem.length} sentence vectors`), sc: r.sc, ms: r.ms, fig: g === 'work' ? EXP_FIG['vt-nlp'] : null });
}
function syncMapBtn() { const b = document.querySelector('.mapbtn'); if (b) { b.textContent = mode === 'map' ? 'List' : 'Map'; b.dataset.go = mode === 'map' ? 'about' : 'map'; } }
function setPressed(id) {
  document.querySelectorAll('[data-go]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.go === id)));
  hullEls.forEach((b, g) => b.setAttribute('aria-pressed', String(g === id)));
}

// ---------- free text: keyword instantly, meaning once the model is here
let model = null, modelLoading = null;
const status = $('#status');
const qIn = $('#q');
function runText(text, { embed = false } = {}) {
  const t = text.trim();
  if (!t) return;
  const pre = PRESETS.find((x) => x.label && x.label.toLowerCase() === t.toLowerCase());
  if (pre) return runPreset(pre.id);
  openProj = null; setPressed(null);
  if (model) return embedQuery(t);
  const r = keyword(t);
  setQuery({ kind: 'kw', title: `“${t}”`, meta: `Keyword match (BM25), ${r.hits} of ${N} sentences share a word. Ranked ${inMs(r.ms)}.`, sc: r.sc, ms: r.ms });
  if (!r.hits) lm.textContent = `Nothing I've written shares a word with “${t}”. Rank by meaning instead, or try OpenSight, latency or résumé.`;
  if (embed) loadModel().then(() => qIn.value.trim() === t && embedQuery(t));
  else if (!modelLoading) status.innerHTML = `Keyword ranking. <button type="button" id="mload">Rank by meaning</button> <span class="mono">downloads a ${MODEL_MB} MB model once</span>`, $('#mload').onclick = () => runText(qIn.value, { embed: true });
}
async function embedQuery(t) {
  const t0 = performance.now();
  const out = await model(t, { pooling: 'mean', normalize: true });
  lastEmbedMs = performance.now() - t0;
  if (qIn.value.trim() !== t) return;
  const r = cosine(unit(Array.from(out.data)));
  setQuery({ kind: 'text', title: `“${t}”`, meta: `Your words embedded on this device in ${fmtMs(lastEmbedMs)} ms, ${N} sentences ranked by cosine similarity ${inMs(r.ms)}.`, sc: r.sc, ms: r.ms });
  status.textContent = 'Ranked by meaning with all-MiniLM-L6-v2, running in your browser.';
}
function loadModel() {
  if (model) return Promise.resolve();
  if (modelLoading) return modelLoading;
  const files = {};
  const show = () => {
    const got = Object.values(files).reduce((s, f) => s + f[0], 0), tot = Object.values(files).reduce((s, f) => s + f[1], 0);
    status.innerHTML = `Downloading the embedding model, once: <span class="mono">${(got / 1e6).toFixed(1)} / ${tot ? (tot / 1e6).toFixed(1) : MODEL_MB} MB</span>. Keyword ranking works meanwhile.`;
  };
  show();
  modelLoading = import(TF_URL).then(async (T) => {
    T.env.allowLocalModels = false;
    model = await T.pipeline('feature-extraction', E.model, {
      dtype: 'q8', device: 'wasm',
      progress_callback: (e) => { if (e.status === 'progress' && e.total) { files[e.file] = [e.loaded, e.total]; show(); } },
    });
    status.textContent = 'Model ready. Your words are embedded on this device.';
  }).catch((err) => { modelLoading = null; status.textContent = `The model didn't load (${err.message}). Keyword ranking still works.`; });
  return modelLoading;
}
let tq = 0;
qIn.addEventListener('input', () => {
  clearTimeout(tq);
  tq = setTimeout(() => { if (qIn.value.trim()) runText(qIn.value); }, model ? 160 : 90);
});
$('#qform').addEventListener('submit', (e) => { e.preventDefault(); runText(qIn.value, { embed: true }); });

// ---------- hulls (computed on screen each frame from the live layout)
const hullNav = $('#hulls');
const hullEls = new Map();
const GKEYS = Object.keys(GROUPS).filter((g) => P.some((p) => p.g === g));
for (const g of GKEYS) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'hl'; b.textContent = GROUPS[g].name; b.style.setProperty('--c', GROUPS[g].ink ?? GROUPS[g].color);
  b.setAttribute('aria-label', `${GROUPS[g].name}: rank every sentence by this cluster`);
  b.addEventListener('click', () => runCluster(g));
  hullNav.appendChild(b); hullEls.set(g, b);
}
let inHull = P.map(() => true);
function hullMembership() {
  for (const g of GKEYS) {
    const m = P.filter((p) => p.g === g);
    const c = [m.reduce((s, p) => s + L[p.i][0], 0) / m.length, m.reduce((s, p) => s + L[p.i][1], 0) / m.length];
    const d = m.map((p) => Math.hypot((L[p.i][0] - c[0]) * A, L[p.i][1] - c[1]));
    const med = [...d].sort((a, b) => a - b)[Math.floor(d.length / 2)];
    m.forEach((p, k) => { inHull[p.i] = d[k] <= Math.max(2.1 * med, 0.1); });
  }
}
function convex(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up.at(-2), up.at(-1), p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const HULLS = new Map();
function computeHulls() {
  const pad = R.strip && mode !== 'map' ? 4 : 13 * Math.sqrt(cam.z.x) * (mode === 'map' ? 1 : 0.8);
  for (const g of GKEYS) {
    const ring = [];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of P) {
      if (p.g !== g || !inHull[p.i]) continue;
      const x = mapX(p.i), y = mapY(p.i);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (let a = 0; a < 8; a++) ring.push([x + pad * Math.cos(a * Math.PI / 4), y + pad * Math.sin(a * Math.PI / 4)]);
    }
    HULLS.set(g, { poly: convex(ring), x0, x1, y0, y1 });
  }
}
function hullFocus(g) {
  // Zoom the side map so this cluster fills most of it.
  const m = P.filter((p) => p.g === g && inHull[p.i]);
  if (!m.length || R.strip) return null;
  const f = fitRegion(R.side);
  const xs = m.map((p) => (L[p.i][0] - 0.5) * f.w), ys = m.map((p) => (L[p.i][1] - 0.5) * f.h);
  const bw = Math.max(...xs) - Math.min(...xs) + 40, bh = Math.max(...ys) - Math.min(...ys) + 40;
  const z = clamp(Math.min(R.side.w / bw, R.side.h / bh) * 0.62, 1, 3.2);
  const mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
  return { z, px: -mx * z, py: -my * z };
}

// ---------- map labels: zoom-bound optical size, greedy collision
let needLabels = true, labFs = 0;
const meas = document.createElement('canvas').getContext('2d');
function textW(p, fs, wt) {
  const key = `${fs}|${wt}`;
  if (!p.w[key]) { meas.font = `${wt} ${fs}px "Bricolage Grotesque"`; p.w[key] = meas.measureText(p.short).width + 6; }
  return p.w[key];
}
const PRIO = (p) => (p.rank >= 0 ? 100 - p.rank : 0) + (p.fig ? 4 : 0) + (p.kind === 'oneLine' ? 5 : 0) + (p.kind === 'role' ? 3 : 0) + (p.g === 'contact' ? 2 : 0) + (p.g === 'skills' ? 1 : 0);
function placeLabels() {
  needLabels = false;
  const base = clamp(11.5 * Math.pow(cam.z.t, 0.5), 11.5, 21) * (narrow ? 0.96 : 1);
  const q = Math.round(base * 2) / 2;
  if (q !== labFs) { labFs = q; ptsEl.style.setProperty('--lfs', `${q}px`); ptsEl.style.setProperty('--lop', q); }
  const boxes = [];
  for (const b of hullEls.values()) if (b._box) boxes.push([b._box[0] - 8, b._box[1] - 8, b._box[2] + 8, b._box[3] + 8]);
  // Reserve every point's marker dot first so no label prints across a neighboring point's symbol
  const dotBoxes = P.map((p) => {
    const x = cam.cx.t + (L[p.i][0] - 0.5) * cam.w.t * cam.z.t + cam.px.t;
    const y = cam.cy.t + (L[p.i][1] - 0.5) * cam.h.t * cam.z.t + cam.py.t;
    return [x - 7, y - 7, x + 7, y + 7];
  });
  const order = [...P].sort((a, b) => PRIO(b) - PRIO(a));
  const ranked = mode === 'map' && Q;
  for (const p of order) {
    const md = ranked ? mapDepth(p.rank) : null;
    const fs = q + (md ? md.fs : 0), wt = md ? md.wt : 480;
    if (md) { p.li.style.setProperty('--lfs', `${fs.toFixed(1)}px`); p.li.style.setProperty('--lwt', wt); p.li.style.setProperty('--lop', fs.toFixed(1)); }
    else { p.li.style.removeProperty('--lfs'); p.li.style.removeProperty('--lwt'); p.li.style.removeProperty('--lop'); }
    const x = cam.cx.t + (L[p.i][0] - 0.5) * cam.w.t * cam.z.t + cam.px.t, y = cam.cy.t + (L[p.i][1] - 0.5) * cam.h.t * cam.z.t + cam.py.t;
    const w = textW(p, fs, wt) + 8, h = fs * 1.35;
    const box = [x + 8, y - fs * 0.72, x + 12 + w, y + fs * 0.65];
    const off = box[0] < 0 || box[2] > W - 8 || box[1] < 100 || box[3] > H - 108;
    const hitDot = dotBoxes.some((b, idx) => idx !== p.i && box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
    const hit = off || hitDot || boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]) || (ranked && !md.on);
    p.la.t = hit ? 0 : 1;
    p.li.classList.toggle('dim', hit && !p.peek);
    if (!hit) boxes.push(box);
  }
  kick();
}
function previewMap() { needLabels = true; kick(); }

// ---------- canvas drawing
const G = (g, a) => { const c = GROUPS[g].color; return `rgba(${parseInt(c.slice(1, 3), 16)},${parseInt(c.slice(3, 5), 16)},${parseInt(c.slice(5, 7), 16)},${a})`; };
let quality = 1, intro = null;
function draw(now) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const mt = modeT.x, hullA = intro ? smooth(0.82, 1, intro.p) : 1;
  computeHulls();
  ctx.save();
  if (mt > 0.5 && !R.strip) { ctx.beginPath(); ctx.rect(R.side.x - 14, 0, W - R.side.x + 14, H); ctx.clip(); }
  // Axes, lab print: real UMAP coordinates on the ticks.
  const ax = (1 - mt) * hullA;
  if (ax > 0.01 && !R.strip) {
    const x0 = cam.cx.x - cam.w.x / 2 * cam.z.x + cam.px.x, x1 = cam.cx.x + cam.w.x / 2 * cam.z.x + cam.px.x;
    const y0 = cam.cy.x - cam.h.x / 2 * cam.z.x + cam.py.x, y1 = cam.cy.x + cam.h.x / 2 * cam.z.x + cam.py.x;
    ctx.globalAlpha = ax;
    ctx.strokeStyle = 'rgba(19,26,34,0.07)'; ctx.lineWidth = 1;
    ctx.fillStyle = '#5A6570'; ctx.font = '500 10.5px "Geist Mono"';
    const bl = Math.min(H - 134, y1 + 22), lx = Math.max(24, x0 - 30);
    for (let k = 0; k <= 4; k++) {
      const x = x0 + (x1 - x0) * k / 4, y = y0 + (y1 - y0) * k / 4;
      if (x > 20 && x < W - 20) {
        ctx.beginPath(); ctx.moveTo(x, y0 - 10); ctx.lineTo(x, bl - 6); ctx.stroke();
        const v = transpose ? rawB.y1 - (rawB.y1 - rawB.y0) * k / 4 : rawB.x0 + (rawB.x1 - rawB.x0) * k / 4;
        ctx.textAlign = 'center'; ctx.fillText(v.toFixed(1), x, bl + 8);
      }
      if (y > 110 && y < H - 110) {
        ctx.beginPath(); ctx.moveTo(lx + 8, y); ctx.lineTo(x1 + 10, y); ctx.stroke();
        const v = transpose ? rawB.x0 + (rawB.x1 - rawB.x0) * k / 4 : rawB.y1 - (rawB.y1 - rawB.y0) * k / 4;
        ctx.textAlign = 'right'; ctx.fillText(v.toFixed(1), lx + 2, y + 3.5);
      }
    }
    ctx.textAlign = 'left'; ctx.fillStyle = '#48535F'; ctx.font = '500 11px "Geist Mono"';
    ctx.fillText(transpose ? 'UMAP 2' : 'UMAP 1', x1 - 30, bl + 24);
    ctx.save(); ctx.translate(lx - 18, y0 + 30); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'right'; ctx.fillText(transpose ? 'UMAP 1' : 'UMAP 2', 0, 0); ctx.restore();
    ctx.globalAlpha = 1;
  }
  // Hulls
  if (hullA > 0.01) {
    for (const [g, h] of HULLS) {
      if (h.poly.length < 3) continue;
      const open = openProj === g, back = openProj && !open && mode !== 'map' ? 0.35 : 1;
      ctx.globalAlpha = back;
      ctx.beginPath(); h.poly.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
      ctx.fillStyle = G(g, (open ? 0.1 : 0.055) * hullA); ctx.fill();
      ctx.strokeStyle = G(g, (open ? 0.6 : 0.32) * hullA); ctx.lineWidth = open ? 1.5 : 1; ctx.lineJoin = 'round'; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // Ghost marks: where each listed sentence lives on the map
  if (mt > 0.01) {
    const gr = R.strip ? 2.2 : 3.2;
    for (const p of P) {
      const a = p.k.x;
      if (a < 0.02) continue;
      const x = mapX(p.i), y = mapY(p.i);
      ctx.globalAlpha = a * (p.rank >= 0 && p.rank < 12 && mode === 'list' ? 0.95 : 0.5);
      ctx.fillStyle = p.G.color;
      ctx.beginPath(); ctx.arc(x, y, p.rank === 0 && mode === 'list' ? gr + 1.6 : gr, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Tether from the row being read to its place on the map
    const tIdx = hoverRow >= 0 ? hoverRow : mode === 'list' && Q?.order ? Q.order[0] : -1;
    if (tIdx >= 0 && quality > 0.5) {
      const p = P[tIdx], sx = p.x.x + (R.strip ? R.listW + 20 : 0), sy = p.y.x - scrollY;
      const gx = mapX(p.i), gy = mapY(p.i);
      if (sy > 60 && sy < H - 60) {
        const from = R.strip ? sx : Math.min(W, p.x.x + 14 + Math.min(R.listW, p.line.offsetWidth) + 12);
        ctx.strokeStyle = G(p.g, 0.55 * p.k.x); ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(from, sy); ctx.bezierCurveTo((from + gx) / 2, sy, (from + gx) / 2, gy, gx, gy); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = G(p.g, 0.9 * p.k.x); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(gx, gy, 7, 0, 7); ctx.stroke();
      }
    }
  }
  // Opened project figure, inside its hull
  if (openProj && HULLS.get(openProj) && !R.strip) drawProject(openProj, now);
  ctx.restore();
  // Lens
  if (lens?.active) {
    ctx.strokeStyle = 'rgba(19,26,34,0.85)'; ctx.lineWidth = 1.5;
    ctx.fillStyle = 'rgba(19,26,34,0.04)';
    ctx.beginPath(); ctx.arc(lens.x, lens.y, lens.r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lens.x - 6, lens.y); ctx.lineTo(lens.x + 6, lens.y); ctx.moveTo(lens.x, lens.y - 6); ctx.lineTo(lens.x, lens.y + 6); ctx.stroke();
    if (lens.n) { ctx.font = '500 11px "Geist Mono"'; ctx.fillStyle = '#131A22'; ctx.textAlign = 'center'; ctx.fillText(`${lens.n} under the lens`, lens.x, lens.y + lens.r + 16); ctx.textAlign = 'left'; }
  }
}

// Project figures, drawn in the hull's own space
const fireCloud = (() => { const r = mulberry32(100000); const pts = []; for (let k = 0; k < 1600; k++) { const a = r() * 6.283, d = Math.sqrt(-2 * Math.log(r() + 1e-9)) * 0.33; pts.push([Math.cos(a) * d * 1.5 + (r() - 0.5) * 0.1, Math.sin(a) * d * 0.75, r()]); } return pts; })();
function chain(stages, x0, y, w, color, t, sub) {
  const gap = 18, bw = (w - gap * (stages.length - 1)) / stages.length, bh = 30;
  ctx.font = `600 ${bw < 80 ? 11 : 12.5}px "Bricolage Grotesque"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  stages.forEach((s, k) => {
    const x = x0 + k * (bw + gap);
    ctx.fillStyle = '#FBFCFC'; ctx.strokeStyle = color; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.roundRect(x, y - bh / 2, bw, bh, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#131A22'; ctx.fillText(s, x + bw / 2, y + 0.5, bw - 6);
    if (k) { ctx.strokeStyle = color; ctx.beginPath(); ctx.moveTo(x - gap + 2, y); ctx.lineTo(x - 3, y); ctx.lineTo(x - 7, y - 3.5); ctx.moveTo(x - 3, y); ctx.lineTo(x - 7, y + 3.5); ctx.stroke(); }
  });
  // A request travelling the chain
  if (!reduce) {
    const u = (t % 2600) / 2600, px = x0 + u * w;
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(px, y + bh / 2 + 7, 3, 0, 7); ctx.fill();
  }
  if (sub) {
    ctx.font = '500 10.5px "Geist Mono"'; ctx.fillStyle = '#48535F';
    const sx0 = x0 + bw + gap, sw = w - (bw + gap) * 2;
    sub.forEach((s, k) => { ctx.textAlign = 'center'; ctx.fillText(`${k + 1} ${s}`, sx0 + sw * (k + 0.5) / sub.length, y + bh / 2 + 22 + (k % 2) * 13, sw / sub.length * 1.9); });
  }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}
function drawProject(g, now) {
  const h = HULLS.get(g), t = now - openAt;
  const cx = (h.x0 + h.x1) / 2, cy = (h.y0 + h.y1) / 2;
  const w = clamp(h.x1 - h.x0 + 80, 260, R.side.w - 20);
  const a = smooth(0, reduce ? 1 : 500, t) * modeT.x;
  if (a < 0.01) return;
  ctx.globalAlpha = a;
  if (g === 'opensight' || g === 'serenade') {
    const pr = C.projects.find((p) => p.id === g);
    const x0 = clamp(cx - w / 2, R.side.x, R.side.x + R.side.w - w);
    const y = clamp(h.y1 + 40, R.side.y + 20, R.side.y + R.side.h - 60);
    ctx.fillStyle = 'rgba(251,252,252,0.9)'; ctx.beginPath(); ctx.roundRect(x0 - 10, y - 30, w + 20, pr.reasoningSteps ? 92 : 64, 8); ctx.fill();
    chain(pr.pipeline, x0, y, w, GROUPS[g].color, now, pr.reasoningSteps);
  } else if (g === 'wildfire') {
    const s = Math.min(h.x1 - h.x0 + 120, 320), grow = smooth(0, reduce ? 1 : 900, t);
    ctx.fillStyle = GROUPS.wildfire.color;
    const n = Math.round(fireCloud.length * (quality > 0.5 ? 1 : 0.4));
    for (let k = 0; k < n; k++) {
      const [u, v, r] = fireCloud[k];
      if (Math.hypot(u, v) / 1.2 > grow) continue;
      ctx.globalAlpha = a * (0.25 + 0.6 * r);
      ctx.fillRect(cx + u * s * 0.5, cy + v * s * 0.5, 2, 2);
    }
    ctx.globalAlpha = a; ctx.font = '500 10.5px "Geist Mono"'; ctx.fillStyle = '#131A22'; ctx.textAlign = 'center';
    ctx.fillText('Illustration: 1,600 simulated marks', cx, cy + s * 0.36 + 18);
    ctx.fillText('for the 100K+ NASA VIIRS and MODIS datapoints', cx, cy + s * 0.36 + 32);
    ctx.textAlign = 'left';
  } else if (g === 'algae') {
    // Three tracks over one ROC-AUC axis. The transferable signal is a band, never one number.
    const fw = Math.min(w, 360), x0 = clamp(cx - fw / 2, R.side.x + 16, R.side.x + R.side.w - fw - 16);
    const y = clamp(h.y1 + 118, R.side.y + 100, R.side.y + R.side.h - 30);
    const X = (v) => x0 + (v - 0.45) / (0.8 - 0.45) * fw;
    ctx.fillStyle = 'rgba(251,252,252,0.94)'; ctx.strokeStyle = 'rgba(19,26,34,0.12)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x0 - 16, y - 92, fw + 32, 132, 8); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#131A22'; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + fw, y); ctx.stroke();
    ctx.font = '500 10px "Geist Mono"'; ctx.fillStyle = '#48535F'; ctx.textAlign = 'center';
    for (const v of [0.5, 0.6, 0.7, 0.8]) { ctx.beginPath(); ctx.moveTo(X(v), y); ctx.lineTo(X(v), y + 4); ctx.stroke(); ctx.fillText(v.toFixed(1), X(v), y + 15); }
    ctx.fillText('ROC-AUC, from the repo', x0 + fw / 2, y + 30);
    ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(19,26,34,0.45)'; ctx.beginPath(); ctx.moveTo(X(0.5), y - 84); ctx.lineTo(X(0.5), y); ctx.stroke(); ctx.setLineDash([]);
    ctx.textAlign = 'left'; ctx.font = '500 10.5px "Geist Mono"';
    // track 1: in-sample, inflated
    const t1 = y - 70;
    ctx.strokeStyle = GROUPS.wildfire.color; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(0.761), t1, 4.5, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(0.761) - 6, t1 - 6); ctx.lineTo(X(0.761) + 6, t1 + 6); ctx.stroke();
    ctx.fillStyle = '#131A22'; ctx.textAlign = 'right'; ctx.fillText('0.761 in-sample, inflated', X(0.761) - 10, t1 + 3.5);
    // track 2: across states, a band
    const t2 = y - 44;
    ctx.fillStyle = G('algae', 0.35); ctx.fillRect(X(0.58), t2 - 8, X(0.64) - X(0.58), 16);
    ctx.strokeStyle = GROUPS.algae.color; ctx.lineWidth = 1; ctx.strokeRect(X(0.58), t2 - 8, X(0.64) - X(0.58), 16);
    ctx.fillStyle = '#131A22'; ctx.textAlign = 'left'; ctx.fillText('0.58–0.64 across states', X(0.64) + 8, t2 + 3.5);
    // track 3: unseen states, with its 95% CI
    const t3 = y - 18;
    ctx.strokeStyle = '#131A22'; ctx.beginPath(); ctx.moveTo(X(0.445), t3); ctx.lineTo(X(0.587), t3); ctx.moveTo(X(0.445), t3 - 4); ctx.lineTo(X(0.445), t3 + 4); ctx.moveTo(X(0.587), t3 - 4); ctx.lineTo(X(0.587), t3 + 4); ctx.stroke();
    ctx.beginPath(); ctx.arc(X(0.512), t3, 3.5, 0, 7); ctx.fill();
    ctx.fillText('0.512 unseen states, chance', X(0.587) + 8, t3 + 3.5);
    ctx.textAlign = 'left';
  }
  ctx.globalAlpha = 1;
}

// ---------- the loop
let raf = 0, lastT = 0, slow = 0, frames = 0;
function kick() { if (!raf && !document.hidden) { lastT = performance.now(); raf = requestAnimationFrame(tick); } }
function tick(now) {
  raf = 0;
  const dt = Math.min(1 / 30, (now - lastT) / 1000); lastT = now;
  // quality tier: step down if frames run long
  frames++; slow = slow * 0.95 + (dt > 0.022 ? 0.05 : 0);
  if (frames > 30 && slow > 0.4 && quality > 0.5) quality = 0.5;
  let busy = false;
  if (intro) busy = stepIntro(now) || busy;
  const steps = Math.max(1, Math.round(dt / (1 / 120))), h = dt / steps;
  for (let s = 0; s < steps; s++) {
    for (const k of camKeys) spring(cam[k], 140, 2 * Math.sqrt(140) * 0.95, h);
    spring(modeT, 120, 22, h);
  }
  let camWasBusy = false;
  for (const k of camKeys) if (!settled(cam[k], 0.02)) { busy = true; camWasBusy = true; } else snap(cam[k]);
  if (cam._wasBusy && !camWasBusy && mode === 'map' && introDone) needLabels = true;
  cam._wasBusy = camWasBusy;
  if (!settled(modeT, 0.005)) busy = true; else snap(modeT);
  for (const p of P) {
    if (p.pend && now >= p.pend.at) { applyPend(p, p.pend); p.pend = null; }
    if (p.pend) busy = true;
    if (p.mode === 'map') { p.x.t = mapX(p.i); p.y.t = mapY(p.i); }
    if (!intro || p.mode !== 'map') {
      for (let s = 0; s < steps; s++) {
        spring(p.x, 170, 20.5, h); spring(p.y, 170, 20.5, h); spring(p.k, 240, 31, h); spring(p.la, 300, 34, h);
      }
    }
    for (const s of [p.x, p.y]) if (settled(s, 0.04)) snap(s); else busy = true;
    for (const s of [p.k, p.la]) if (settled(s, 0.004)) snap(s); else busy = true;
    render(p);
  }
  draw(now);
  layoutHullLabels();
  if ((needLabels || camWasBusy) && mode === 'map' && introDone) {
    placeLabels();
    if (camWasBusy) needLabels = true;
  }
  if (openProj && !reduce && (openProj === 'opensight' || openProj === 'serenade' || now - openAt < 1000)) busy = true;
  if (busy || lens?.active) kick();
}
function render(p) {
  const x = p.x.x, y = p.y.x, k = p.k.x, la = p.la.x;
  if (p._x !== x || p._y !== y) { p.li.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; p._x = x; p._y = y; }
  // A mark flies; it becomes a readable line only as it lands in its slot.
  const f = p.mode === 'map' ? k * k * k : Math.max(clamp(1 - Math.hypot(p.x.t - x, p.y.t - y) / 260, 0, 1), p.reshuffle ? 0.5 : 0) * k;
  const lo = p.hidden ? 0 : (1 - k) * (1 - k) * la * (1 - f), li = p.hidden ? 0 : f * f * (p.d && mode === 'list' ? p.d.a : 1);
  if (Math.abs((p._lo ?? -1) - lo) > 0.003) { p.lab.style.opacity = lo.toFixed(3); p._lo = lo; }
  if (Math.abs((p._li ?? -1) - li) > 0.003 || Math.abs((p._f ?? -1) - f) > 0.003) {
    p.line.style.opacity = li.toFixed(3);
    p.line.style.transform = f > 0.999 ? 'none' : `scale(${(0.6 + 0.4 * f).toFixed(3)})`;
    p._li = li; p._f = f;
  }
  const mo = p.hidden ? 0 : 1;
  if (p._mo !== mo) { p.li.style.opacity = mo; p._mo = mo; }
}
function layoutHullLabels() {
  const a = intro ? smooth(0.85, 1, intro.p) : 1;
  const listy = modeT.x;
  const fs = R.strip && mode !== 'map' ? 0 : clamp((narrow ? 17 : 22) * Math.pow(cam.z.x, 0.3) * (1 - 0.3 * listy), narrow ? 14 : 15, 40);
  const placed = [];
  const ptBoxes = P.map((p) => { const px = mapX(p.i), py = mapY(p.i); return [px - 6, py - 6, px + 6, py + 6]; });
  for (const [g, b] of hullEls) {
    const h = HULLS.get(g);
    if (!h || !fs || a < 0.02 || !isFinite(h.x0)) { if (b._v !== 0) { b.style.opacity = 0; b.style.visibility = 'hidden'; b._v = 0; } b._box = null; continue; }
    if (b._fs !== fs) { b.style.fontSize = `${fs.toFixed(1)}px`; b.style.fontVariationSettings = `"opsz" ${Math.min(96, fs).toFixed(1)}`; b._fs = fs; b._w = b.offsetWidth; b._h = b.offsetHeight; }
    const g8 = 8 * Math.sqrt(cam.z.x), mx = (h.x0 + h.x1) / 2, my = (h.y0 + h.y1) / 2;
    const cands = [
      [mx - b._w / 2, h.y0 - b._h - g8],
      [mx - b._w / 2, h.y1 + g8],
      [h.x1 + g8 + 6, my - b._h / 2],
      [h.x0 - g8 - 6 - b._w, my - b._h / 2],
      [h.x0, h.y0 - b._h - g8],
      [h.x1 - b._w, h.y1 + g8],
    ];
    const over = (x, y, q) => x < q[2] && x + b._w > q[0] && y < q[3] && y + b._h > q[1];
    const others = [...HULLS].filter(([k]) => k !== g).map(([, o]) => [o.x0 - 8, o.y0 - 8, o.x1 + 8, o.y1 + 8]);
    const minX = mode !== 'map' ? R.side.x - 10 : 8;
    const maxY = mode === 'map' ? H - 106 : H - 96;
    const ptBoxes = P.map((p) => { const px = mapX(p.i), py = mapY(p.i); return [px - 6, py - 6, px + 6, py + 6]; });
    const cost = ([x, y]) => (
      placed.filter((q) => over(x, y, q)).length * 10
      + others.filter((q) => over(x, y, q)).length * 6
      + ptBoxes.filter((q) => over(x, y, q)).length * 3
      + (x < minX || x + b._w > W - 8 || y < 88 || y + b._h > maxY ? 12 : 0)
    );
    let [x, y] = cands.reduce((best, c) => (cost(c) < cost(best) ? c : best));
    x = clamp(x, minX, W - b._w - 8);
    y = clamp(y, 88, maxY - b._h);
    const outside = mode !== 'map' && (x < R.side.x - 30 || x + b._w < R.side.x);
    placed.push([x, y, x + b._w, y + b._h]);
    b._box = [x, y, x + b._w, y + b._h];
    if (b._x !== x || b._y !== y) { b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; b._x = x; b._y = y; }
    const op = outside ? 0 : a;
    if (b._v !== op) { b.style.opacity = op; b.style.visibility = op ? 'visible' : 'hidden'; b._v = op; }
  }
}

// ---------- intro: UMAP runs real epochs, noise condenses into clusters
const caption = $('#capt');
function setCaption(epoch) {
  const e = E.umap;
  caption.innerHTML = `<b>Fig. 1</b> ${N} sentences from this site, embedded with ${E.model.split('/')[1]} (${E.dim} dimensions) and laid out by UMAP in your browser, seed ${e.seed}, <span class="mono">epoch ${epoch} / ${e.nEpochs}</span>. Shape and colour say what each sentence is about. At Nomic AI I built embedding visualization infrastructure for 250,000+ monthly active users. This is the same idea at the size of one site.`;
}
async function startIntro() {
  intro = { p: 0, pending: true };
  let UMAP;
  try { if (!reduce) ({ UMAP } = await import(UMAP_URL)); } catch { UMAP = null; }
  if (!UMAP) return finishIntro(null);
  const { seed, ...u } = E.umap;
  const um = new UMAP({ ...u, nComponents: 2, random: mulberry32(seed) });
  const rawAll = E.vectors.map(deq);
  const nE = um.initializeFit(rawAll);
  intro = { um, nE, e: 0, t0: performance.now(), p: 0 };
  const emb0 = um.getEmbedding();
  normalize(P.map((p) => emb0[p.row]), false);
  if (mode === 'map') camTo(R.full, { now: true });
  else camTo(R.side, { free: !!R.strip, now: true });
  for (const p of P) { p.hidden = false; if (mode === 'map') { snap(p.x, mapX(p.i)); snap(p.y, mapY(p.i)); } else { snap(p.x, mapXnoise(p.i)); snap(p.y, mapYnoise(p.i)); } }
  if (mode !== 'map') layoutList();
  setCaption(0);
  kick();
}
// Phones open on the list: points start from the same noise, spread over the screen.
const mapXnoise = (i) => 30 + L[i][0] * (W - 60), mapYnoise = (i) => 140 + L[i][1] * (H - 300);
const INTRO_MS = 1800, HOLD_MS = 160;
function stepIntro(now) {
  if (intro.pending) return true;
  const t = now - intro.t0;
  const target = Math.floor(intro.nE * clamp((t - HOLD_MS) / (INTRO_MS - HOLD_MS), 0, 1));
  while (intro.e < target) { intro.um.step(); intro.e++; }
  intro.p = intro.e / intro.nE;
  const curEmb = intro.um.getEmbedding();
  normalize(P.map((p) => curEmb[p.row]), false);
  if (mode === 'map') for (const p of P) if (p.mode === 'map') { snap(p.x, mapX(p.i)); snap(p.y, mapY(p.i)); }
  if (frames % 3 === 0) setCaption(intro.e);
  if (intro.e >= intro.nE) { finishIntro(intro.um.getEmbedding()); return true; }
  return true;
}
function finishIntro(emb) {
  const final = emb ? P.map((p) => emb[p.row]) : P.map((p) => E.layout[p.row]);
  if (emb) window.__layoutDiff = Math.max(...P.map((p) => { const [x, y] = emb[p.row], [lx, ly] = E.layout[p.row]; return Math.max(Math.abs(x - lx), Math.abs(y - ly)); }));
  normalize(final, true);
  hullMembership();
  intro = null; introDone = true;
  for (const p of P) { if (p.hidden) { p.hidden = false; if (p.mode === 'map') { snap(p.x, mapX(p.i)); snap(p.y, mapY(p.i)); } } }
  if (mode === 'map') camTo(R.full);
  else camTo(R.side, { free: !!R.strip });
  setCaption(E.umap.nEpochs);
  needLabels = true;
  window.__introDone = true;
  kick();
}

// ---------- pointer: lens, wheel zoom, pinch
const inMap = (x, y) => { const r = mode === 'map' ? R.full : R.side; const m = R.strip && mode !== 'map' ? 16 : 30; return x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m; };
let down = null, dragged = false;
addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !inMap(e.clientX, e.clientY)) return;
  if (e.target !== cv && !(e.target.closest('.pts') && (mode === 'map' || R.strip))) return;
  down = { x: e.clientX, y: e.clientY, id: e.pointerId, t: e.target }; dragged = false;
});
addEventListener('pointermove', (e) => {
  if (!down || e.pointerId !== down.id || down.cap) return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) return;
  down.cap = true; dragged = true;
  try { cv.setPointerCapture(e.pointerId); } catch {}
  cvMove(e);
}, true);
cv.addEventListener('pointermove', (e) => cvMove(e));
function cvMove(e) {
  if (!down || e.pointerId !== down.id || !down.cap) return;
  if (!lens) lens = { r: R.strip && mode !== 'map' ? 54 : narrow ? 64 : 84, active: true };
  lens.x = e.clientX; lens.y = R.strip && mode !== 'map' ? clamp(e.clientY, R.side.y, R.side.y + R.side.h) : e.clientY;
  if (R.strip && mode !== 'map') lens.x = R.side.x + R.side.w / 2;
  lensQuery();
  kick();
}
const endLens = (e) => {
  if (!down || e.pointerId !== down.id) return;
  down = null;
  if (lens?.q && mode === 'map') setQuery(lens.q);
  lens = null; kick();
};
addEventListener('pointerup', endLens, true);
addEventListener('pointercancel', endLens, true);
function lensQuery() {
  const s = lens.r / 1.6;
  const qv = new Float32Array(E.dim); let wsum = 0, n = 0; const by = {};
  for (const p of P) {
    const d = Math.hypot(mapX(p.i) - lens.x, mapY(p.i) - lens.y);
    if (d > lens.r) continue;
    const w = Math.exp(-(d * d) / (2 * s * s)); wsum += w; n++; by[p.g] = (by[p.g] ?? 0) + w;
    for (let k = 0; k < E.dim; k++) qv[k] += w * p.v[k];
  }
  lens.n = n;
  if (!n) return;
  const g = Object.entries(by).sort((a, b) => b[1] - a[1])[0][0];
  const r = cosine(unit(qv));
  lens.q = { kind: 'lens', title: `Lens over ${GROUPS[g].name}`, meta: `${N} sentences ranked by cosine similarity to the weighted mean of the ${n} sentence${n > 1 ? 's' : ''} under the lens, ${inMs(r.ms)}.`, sc: r.sc, ms: r.ms };
  openProj = null; setPressed(null);
  if (mode === 'map') { Q = lens.q; Q.order = orderOf(r.sc); Q.order.forEach((i, k) => { P[i].rank = k; }); previewMap(); }
  else setQuery({ ...lens.q, stagger: 0.4 });
}
cv.addEventListener('wheel', (e) => {
  if (!inMap(e.clientX, e.clientY)) return;
  e.preventDefault();
  const z0 = cam.z.t, z1 = clamp(z0 * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), 1, 6);
  const ox = e.clientX - cam.cx.t, oy = e.clientY - cam.cy.t;
  cam.z.t = z1;
  cam.px.t = z1 === 1 ? 0 : ox - (ox - cam.px.t) * z1 / z0;
  cam.py.t = z1 === 1 ? 0 : oy - (oy - cam.py.t) * z1 / z0;
  needLabels = true; kick();
}, { passive: false });
// Phones: pinch out on the list reveals the map, pinch in on the map goes back to the list.
let pinch = null;
addEventListener('touchstart', (e) => { if (e.touches.length === 2) pinch = { d: Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY), done: false }; }, { passive: true });
addEventListener('touchmove', (e) => {
  if (!pinch || e.touches.length !== 2 || pinch.done) return;
  const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  if (d / pinch.d > 1.35 && mode !== 'map') { pinch.done = true; enter('map'); }
  else if (d / pinch.d < 0.72 && mode === 'map' && narrow) { pinch.done = true; runPreset('about'); }
}, { passive: true });
addEventListener('touchend', () => { pinch = null; }, { passive: true });

// ---------- points: click, hover peek, keyboard
ptsEl.addEventListener('click', (e) => {
  const hit = e.target.closest('.hit');
  if (!hit) return;
  const p = P[+hit.dataset.i];
  if (dragged) { e.preventDefault(); dragged = false; return; } // the end of a lens drag is not a click
  if (p.href) return; // links are links
  e.preventDefault();
  runPoint(p.i);
});
function peek(p, on) {
  if (mode !== 'map') return;
  p.peek = on;
  p.li.classList.toggle('peek', on);
  p.lab.textContent = on ? p.text : p.short;
  if (on) { p.li.classList.remove('dim'); p.la.t = 1; p.li.style.zIndex = 5; } else { p.li.style.zIndex = ''; needLabels = true; }
  kick();
}
ptsEl.addEventListener('pointerover', (e) => {
  const hit = e.target.closest('.hit'); if (!hit) return;
  const p = P[+hit.dataset.i];
  if (mode === 'map') peek(p, true); else { hoverRow = p.i; kick(); }
});
ptsEl.addEventListener('pointerout', (e) => {
  const hit = e.target.closest('.hit'); if (!hit || hit.contains(e.relatedTarget)) return;
  const p = P[+hit.dataset.i];
  if (mode === 'map') peek(p, false); else { hoverRow = -1; kick(); }
});
ptsEl.addEventListener('focusin', (e) => {
  const hit = e.target.closest('.hit'); if (!hit) return;
  const p = P[+hit.dataset.i];
  P.forEach((q) => { q.hit.tabIndex = q === p ? 0 : -1; });
  if (mode === 'map') peek(p, true); else { hoverRow = p.i; kick(); }
});
ptsEl.addEventListener('focusout', (e) => {
  const hit = e.target.closest('.hit'); if (!hit) return;
  const p = P[+hit.dataset.i];
  if (mode === 'map') peek(p, false); else { hoverRow = -1; kick(); }
});
ptsEl.addEventListener('keydown', (e) => {
  const hit = e.target.closest('.hit'); if (!hit) return;
  const p = P[+hit.dataset.i];
  let next = null;
  if (mode !== 'map' && Q?.order) {
    const r = Q.order.indexOf(p.i);
    if (e.key === 'ArrowDown') next = Q.order[Math.min(N - 1, r + 1)];
    if (e.key === 'ArrowUp') next = Q.order[Math.max(0, r - 1)];
    if (e.key === 'Home') next = Q.order[0];
    if (e.key === 'End') next = Q.order.at(-1);
  } else if (mode === 'map') {
    const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    if (dir) {
      let best = null, bs = Infinity;
      for (const q of P) {
        if (q === p) continue;
        const dx = mapX(q.i) - mapX(p.i), dy = mapY(q.i) - mapY(p.i);
        const along = dx * dir[0] + dy * dir[1]; if (along <= 2) continue;
        const s = along + 2.5 * Math.abs(dx * dir[1] - dy * dir[0]);
        if (s < bs) { bs = s; best = q.i; }
      }
      next = best;
    }
  }
  if (next != null) { e.preventDefault(); P[next].hit.focus(); if (mode !== 'map') P[next].hit.scrollIntoView({ block: 'nearest' }); }
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (lens) { lens = null; down = null; kick(); return; }
    if (mode !== 'map') { e.preventDefault(); enter('map'); }
    return;
  }
  const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName);
  if (e.key === '/' && !typing) { e.preventDefault(); qIn.focus(); }
  if (!typing && mode === 'map' && (e.key === '+' || e.key === '=' || e.key === '-')) {
    cam.z.t = clamp(cam.z.t * (e.key === '-' ? 0.8 : 1.25), 1, 6); if (cam.z.t === 1) { cam.px.t = 0; cam.py.t = 0; } needLabels = true; kick();
  }
});

// ---------- direct navigation
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => runPreset(b.dataset.go)));
$('#back').addEventListener('click', () => enter('map'));
$('#print').addEventListener('click', () => print());

// ---------- résumé for print, generated from content.js
function buildPrint() {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const row = (a, b) => `<div class="r-row"><span>${esc(a)}</span><span>${esc(b)}</span></div>`;
  const ul = (xs) => (xs?.length ? `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  const e = C.education[0];
  $('#resume-print').innerHTML = `
  <h1>${esc(C.person.name)}</h1>
  <p class="r-meta">${esc(C.person.based)}. ${esc(C.contact.email)}. ${esc(C.contact.github.replace('https://', ''))}. ${esc(C.contact.linkedin.replace('https://www.', ''))}</p>
  <h2>Education</h2>${row(`${e.school}, ${e.degree}`, e.graduation)}<p>${esc(e.note)}</p>
  <h2>Experience</h2>${C.experience.map((x) => `${row(`${x.role}, ${x.org}`, x.dates)}${ul(x.bullets ?? (x.text ? [x.text] : []))}${x.earlier ? row(`${x.earlier.role}, ${x.org}`, x.earlier.dates) + ul(x.earlierBullets) : ''}`).join('')}
  <h2>Projects</h2>${C.projects.map((p) => `${row(p.name, p.dates ?? '')}<p>${esc(p.oneLine)}</p>${ul(p.facts)}`).join('')}
  <h2>Public impact</h2>${(C.leadership ?? []).map((l) => `${row(`${l.role}, ${l.name}`, l.dates)}<p>${esc(l.text)}</p>${ul(l.bullets)}`).join('')}
  <h2>Awards</h2>${ul(C.awards.map((a) => `${a.name}. ${a.text}`))}
  <h2>Skills</h2>${ul(Object.entries(C.skills).map(([k, v]) => `${k}: ${v.join(', ')}`))}`;
}
buildPrint();

// Masthead copy straight from content.js
{ const cp = C.copy?.person; const t = document.querySelector('.tagline'); if (cp && t) t.textContent = `${cp.short} ${cp.line}`; }

// ---------- lifecycle
let rz = 0;
addEventListener('resize', () => {
  clearTimeout(rz);
  rz = setTimeout(() => {
    const was = narrow; geometry();
    if (introDone) normalize(P.map((p) => E.layout[p.row]), true), hullMembership();
    P.forEach((p) => { p.w = {}; });
    hullEls.forEach((b) => { b._fs = 0; });
    if (mode === 'map') camTo(R.full, { now: true }); else { camTo(R.side, { free: !!R.strip, now: true }); if (mode === 'resume') layoutResume(); else if (Q) layoutList(); }
    if (was !== narrow) needLabels = true;
    needLabels = true; kick();
  }, 120);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else kick(); });

// Start: desktop opens on the map, phones on the ranked list.
normalize(P.map((p) => E.layout[p.row]), true); hullMembership();
camTo(R.full, { now: true });
await document.fonts.ready;
if (narrow) {
  const r = cosine(PV.about);
  Q = { kind: 'preset', id: 'about', title: 'Overview', meta: metaCos(r.ms, `“${PRE.about.q}”`), sc: r.sc, ms: r.ms };
  Q.order = orderOf(Q.sc); Q.order.forEach((i, k) => { P[i].rank = k; P[i].score = Q.sc[i]; });
  savedCam = null; mode = 'list'; body.dataset.mode = 'list'; modeT.x = modeT.t = 1; geometry();
  renderHead();
}
if (reduce) {
  finishIntro(null);
  if (mode !== 'map') { camTo(R.side, { free: !!R.strip, now: true }); layoutList(); }
} else startIntro();
window.__ready = true;
window.__nn = { P, enter, runPreset, runPoint, runText, get mode() { return mode; }, get Q() { return Q; }, cam };
