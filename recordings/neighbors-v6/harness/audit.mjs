// Layout audit: both themes x 9 viewports x 5 states. Overflow, <14px text, unintended overlaps, clipping.
// usage: node audit.mjs [--json] [--theme light|dark]   (BASE=http://localhost:8742 for V5)
import { launch, open, BASE, usableThemes, SIZES, enter, reset, done, JSON_OUT } from './util.mjs';
const STATES = ['rest', 'search', 'neighbourhood', 'case', 'experience'];
const LAB = '#labels .wl, #labels .xl, #labels .chip';
const CHROME = '.pill, .explore, .find:not(.explore), .zoom, .home, .dock, .statement, .figcap, .theme-toggle, .theme-host--phone, #cmd .s-bar, #cmd .s-drop';
const HEAD = '#layer #runhead, #sect .sect-head'; // the sheet grabber is a handle drawn over the header by design, so it is not compared

const measure = ([state, LAB, CHROME, HEAD]) => {
  const vw = innerWidth, vh = innerHeight;
  const vis = (el) => { try { return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0; } catch { return false; } };
  const name = (el) => { const t = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 22); return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${[...el.classList].slice(0, 3).map((c) => '.' + c).join('')}${t ? `"${t}"` : ''}`; };
  const out = { overflow: [], small: [], overlap: [], clip: [] };
  const de = document.documentElement, stage = document.querySelector('#stage');
  if (de.scrollWidth > vw + 1) out.overflow.push(`document ${de.scrollWidth}>${vw}`);
  if (document.body.scrollWidth > vw + 1) out.overflow.push(`body ${document.body.scrollWidth}>${vw}`);
  // #stage clips its camera-moved labels (overflow hidden/clip): only a stage that can actually scroll sideways is an overflow
  if (stage && stage.scrollWidth > vw + 1) { const ox = getComputedStyle(stage).overflowX; if (ox === 'visible' || ox === 'auto' || ox === 'scroll') out.overflow.push(`#stage ${stage.scrollWidth}>${vw} overflow-x:${ox}`); }
  for (const sel of ['#layer .layer-scroll', '#sect .sect-scroll', '#cmd .s-drop']) { const e = document.querySelector(sel); if (e && vis(e) && e.scrollWidth > e.clientWidth + 1) out.overflow.push(`${sel} ${e.scrollWidth}>${e.clientWidth}`); }
  // text under 14px that is visible (direct text nodes only)
  const seen = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (!el || seen.has(el) || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) continue;
    seen.add(el);
    if (el.closest('.sr, #page, .spread, canvas')) continue;
    if (!vis(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < 14 - 0.01) out.small.push(`${name(el)} ${fs.toFixed(1)}px`);
  }
  // overlaps and clipping
  const layerOpen = state === 'case' || state === 'experience';
  const cover = layerOpen ? (document.querySelector(state === 'case' ? '#layer' : '#sect')?.getBoundingClientRect() ?? null) : null;
  const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const under = (r) => cover && inter(r, cover) > 0.5 * r.width * r.height; // behind the opaque sheet, not on show
  const items = [];
  const opac = (e) => { let o = 1; for (let n = e; n; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return o; };
  // marks the search has dimmed on purpose (opacity < .5) are not on show, so they are not compared
  const add = (sel, kind) => document.querySelectorAll(sel).forEach((el) => { if (!vis(el) || (kind === 'lab' && opac(el) < 0.5)) return; const r = el.getBoundingClientRect(); if (kind === 'lab' && under(r)) return; if (kind === 'chrome' && layerOpen && cover && !el.closest('#layer,#sect') && inter(r, cover) > 4 && el.matches('.statement,.figcap,.dock,.zoom,.home')) return; items.push({ el, r, kind }); });
  if (!layerOpen) add(LAB, 'lab');
  add(CHROME, 'chrome'); add(HEAD, 'head');
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const area = inter(a.r, b.r);
    if (area <= 4) continue;
    // intentional: the opening-line statement sits among its own labels
    const st = a.el.matches('.statement') ? b : b.el.matches('.statement') ? a : null;
    if (st && st.kind === 'lab') continue;
    // intentional: the search drop dims and covers the field, so labels under it are expected
    if ((a.kind === 'lab' && b.el.closest('#cmd')) || (b.kind === 'lab' && a.el.closest('#cmd'))) continue;
    // intentional: the search drop is a popover above the statement at narrow widths
    if ((a.el.matches('.statement') && b.el.closest('#cmd')) || (b.el.matches('.statement') && a.el.closest('#cmd'))) continue;
    // intentional: the search bar and its drop are one object
    if (a.el.closest('#cmd') && b.el.closest('#cmd')) continue;
    out.overlap.push(`${name(a.el)} x ${name(b.el)} ${Math.round(area)}px2`);
  }
  for (const { el, r } of items) if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) out.clip.push(`${name(el)} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}] vs ${vw}x${vh}`);
  return out;
};

const b = await launch();
const themes = await usableThemes(b);
const results = [];
let states = 0;
await Promise.all(themes.map(async (theme) => {
  for (const [w, h, mobile, scale, label] of SIZES) {
    const p = await open(b, { w, h, theme, mobile, scale });
    for (const s of STATES) {
      await enter(p, s);
      const m = await p.evaluate(measure, [s, LAB, CHROME, HEAD]);
      states++;
      const bad = Object.entries(m).filter(([, v]) => v.length);
      if (bad.length || p.errs.length) results.push({ theme, size: label, state: s, ...m, errors: [...p.errs] });
      await reset(p);
      if (s === 'search' || s === 'experience' || s === 'case') { /* reset handled */ }
    }
    await p.context().close();
  }
}));
await b.close();
results.sort((a, b) => (a.theme + a.size + a.state).localeCompare(b.theme + b.size + b.state));
if (!JSON_OUT) for (const r of results) {
  const parts = ['overflow', 'small', 'overlap', 'clip', 'errors'].filter((k) => r[k]?.length).map((k) => `${k}: ${[...new Set(r[k])].slice(0, 6).join(' | ')}${new Set(r[k]).size > 6 ? ` (+${new Set(r[k]).size - 6})` : ''}`);
  console.log(`FAIL ${r.theme} ${r.size} ${r.state} :: ${parts.join(' ;; ')}`);
}
done(results.length > 0, `${BASE} audit: ${results.length} failing of ${states} states (${themes.join('+')} x ${SIZES.length} sizes x ${STATES.length} states)`, { results });
