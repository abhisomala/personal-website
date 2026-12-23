// WCAG contrast of every visible text element, both themes, at desktop 1440x900 and phone 390x844.
// Colours are resolved through a canvas 2D context (handles color-mix(), var(), color(srgb ...)).
// Background = ancestors composited bottom-up; the stage gradient contributes its stops (worst case of the two ends);
// glass (semi-transparent bg + backdrop-filter) is composited over that, which is what the walk does by construction.
// Text inside #layer/#sect sits on the opaque sibling paper (.layer-paper/.sect-paper), which is used as base.
// usage: node contrast.mjs [--json] [--theme light|dark]
import { launch, open, BASE, usableThemes, enter, reset, done, JSON_OUT } from './util.mjs';
const STATES = ['rest', 'case', 'search', 'experience'];
const VIEWS = [[1440, 900, false, 'desktop'], [390, 844, true, 'phone']];

const scan = () => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (css) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = css; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return d[3] ? [d[0], d[1], d[2], d[3] / 255] : [0, 0, 0, 0]; };
  // note: canvas premultiplies, so low-alpha colours lose precision. Resolve alpha separately from a 1px draw on white and black
  const rgbaPrecise = (css) => { cx.fillStyle = '#000'; cx.fillStyle = css; const a = (() => { cx.clearRect(0, 0, 1, 1); cx.fillRect(0, 0, 1, 1); return cx.getImageData(0, 0, 1, 1).data[3] / 255; })(); if (!a) return [0, 0, 0, 0]; cx.fillStyle = '#fff'; cx.fillRect(0, 0, 1, 1); cx.fillStyle = css; cx.fillRect(0, 0, 1, 1); const w = cx.getImageData(0, 0, 1, 1).data; cx.fillStyle = '#000'; cx.fillRect(0, 0, 1, 1); cx.fillStyle = css; cx.fillRect(0, 0, 1, 1); const k = cx.getImageData(0, 0, 1, 1).data; /* c*a = k ; c*a+255(1-a)=w */ return [k[0] / a, k[1] / a, k[2] / a, a].map((v, i) => (i < 3 ? Math.min(255, v) : v)); };
  const over = (top, bot) => { const a = top[3] + bot[3] * (1 - top[3]); return a ? [0, 1, 2].map((i) => (top[i] * top[3] + bot[i] * bot[3] * (1 - top[3])) / a).concat(a) : [0, 0, 0, 0]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const vis = (el) => { try { return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }); } catch { return false; } };
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const stops = (bi) => { const m = bi.match(/(rgba?\([^)]*\)|color\(srgb[^)]*\)|color\([^)]*\)|#[0-9a-f]{3,8})/gi) || []; return m.map((s) => rgbaPrecise(s)); };
  const stageStops = () => { const st = document.querySelector('#stage'); const cs = getComputedStyle(st); const base = rgbaPrecise(cs.backgroundColor); const g = stops(cs.backgroundImage); const bs = g.length ? g.map((s) => over(s, base[3] ? base : [255, 255, 255, 1])) : [base[3] ? base : [255, 255, 255, 1]]; return bs; };
  const SS = stageStops();
  // background candidates for an element: list of opaque colours (one per gradient end)
  const bgsFor = (el) => {
    const chain = [];
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) chain.push(n);
    let bases = [[255, 255, 255, 1]];
    const root = rgbaPrecise(getComputedStyle(document.documentElement).backgroundColor); if (root[3]) bases = [root];
    const body = rgbaPrecise(getComputedStyle(document.body).backgroundColor); if (body[3]) bases = [over(body, over(root, [255, 255, 255, 1]))];
    const inStage = !!el.closest('#stage');
    const paper = el.closest('#layer') ? document.querySelector('#layer .layer-paper') : el.closest('#sect') ? document.querySelector('#sect .sect-paper') : null;
    let layers = []; // bottom to top
    if (inStage) layers.push(...[SS]);
    for (const n of chain.reverse()) {
      if (n.id === 'stage') continue;
      const cs = getComputedStyle(n);
      const c = rgbaPrecise(cs.backgroundColor);
      if (n.id === 'layer' || n.id === 'sect') { const pp = paper ? rgbaPrecise(getComputedStyle(paper).backgroundColor) : null; if (pp && pp[3]) layers.push([pp]); }
      if (c[3] > 0) layers.push([c]);
    }
    let acc = inStage ? SS : bases;
    for (const L of layers.slice(inStage ? 1 : 0)) acc = acc.map((b, i) => over(L[Math.min(i, L.length - 1)], b));
    return acc;
  };
  const opacityOf = (el) => { let o = 1; for (let n = el; n; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return o; };
  const out = [];
  const seen = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const t = n.nodeValue.trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || seen.has(el)) continue;
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'OPTION'].includes(el.tagName)) continue;
    if (el.closest('.sr, #page, .spread, canvas, [hidden]')) continue;
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    let fg = rgbaPrecise(cs.color);
    const op = opacityOf(el);
    fg[3] *= op;
    if (fg[3] < 0.05) continue;
    const bgs = bgsFor(el);
    const ratios = bgs.map((b) => { const f = over(fg, b); return ratio(f, b); });
    const worst = Math.min(...ratios);
    const fs = parseFloat(cs.fontSize), fw = parseInt(cs.fontWeight, 10) || 400;
    const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
    const need = large ? 3 : 4.5;
    const dis = el.closest(':disabled, [aria-disabled="true"], .disabled');
    const deco = el.closest('#terr, .terr');
    const dimmed = op < 0.5; // the field quiets non-matching marks while search is open (opacity on the element, not a colour choice)
    out.push({ sel: `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${[...el.classList].slice(0, 2).map((c) => '.' + c).join('')}`, text: t.slice(0, 28), ratio: +worst.toFixed(2), need, fs, fg: hex(fg), bg: bgs.map(hex).join('/'), pass: worst >= need, exempt: deco ? 'decorative' : dis ? 'disabled' : dimmed ? `dimmed on purpose, opacity ${op.toFixed(2)}` : null });
  }
  return out;
};

const b = await launch();
const themes = await usableThemes(b);
const fails = [], exempt = [];
let n = 0;
for (const theme of themes) for (const [w, h, mobile, vname] of VIEWS) {
  const p = await open(b, { w, h, theme, mobile });
  for (const s of STATES) {
    await enter(p, s);
    const res = await p.evaluate(scan);
    n += res.length;
    for (const r of res) {
      if (r.pass) continue;
      (r.exempt ? exempt : fails).push({ theme, view: vname, state: s, ...r });
    }
    await reset(p);
  }
  await p.context().close();
}
await b.close();
const uniq = (a) => { const m = new Map(); for (const r of a) { const k = `${r.theme}|${r.state}|${r.sel}|${r.text}|${r.ratio}`; if (!m.has(k)) m.set(k, { ...r, views: [r.view] }); else m.get(k).views.push(r.view); } return [...m.values()]; };
const F = uniq(fails), E = uniq(exempt);
if (!JSON_OUT) {
  for (const r of F) console.log(`FAIL ${r.theme} ${r.state} ${r.views.join('+')} ${r.sel} "${r.text}" ${r.ratio}:1 < ${r.need} (${r.fs}px fg ${r.fg} on ${r.bg})`);
  for (const r of E) console.log(`exempt(${r.exempt}) ${r.theme} ${r.state} ${r.sel} "${r.text}" ${r.ratio}:1`);
}
done(F.length > 0, `${BASE} contrast: ${F.length} failing text elements, ${E.length} exempt, of ${n} measured (${themes.join('+')})`, { fails: F, exempt: E });
