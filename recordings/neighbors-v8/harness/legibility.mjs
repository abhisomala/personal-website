// Rendered label legibility: real pixel contrast of every visible field label (#labels .wl, .xl, .chip).
// usage: node legibility.mjs [--json] [--theme light|dark] [--sizes 320,390,768,1440] [--states rest,neighbourhood,search]
//
// METHOD (read before trusting a number).
//  1. For each size x theme x state a full-viewport screenshot is taken at device scale 2 ("A").
//  2. The text FILL of every field label is then made transparent (color and -webkit-text-fill-color only; text-shadow,
//     paint-order strokes, label backgrounds and anything else stay) and a second screenshot ("B") is taken a frame later.
//     B is therefore "what is beneath the glyphs, including the label's own halo/plate, the canvas, hairlines, rings and any
//     other element". This paired render replaces plain luminance clustering of A: clustering a single image cannot tell a
//     dark line crossing the label from dark text, and AA fringe from a mid-grey edge. A minus B is an exact glyph mask.
//  3. Per label: the text box is the union of Range client rects of its text nodes (tight to the glyphs' line boxes, not the
//     padded element). The BACKGROUND REFERENCE is the mean colour of B over a 4 CSS px ring just outside that box. This is
//     the "surrounding background" the spec asks for; it includes contours and edges near the text.
//  4. TEXT COLOUR is the computed colour, composited at its alpha and the ancestors' product opacity over the ring mean.
//     (Mean of A over the glyph mask is also reported as `measured`; at 11-13px AA dilutes it, so it is informational.)
//  5. contrast = WCAG ratio(text colour, ring mean). Fail below 4.5:1, or 3:1 when the computed font-size is >= 20px.
//     `local10` = 10th percentile worst ratio of the text colour against B under the glyph-core pixels: the contrast where
//     it is worst under the glyphs (informational; counted as `weakLocal` when under 3:1).
//  6. geometry = fraction of pixels inside the text box whose B colour differs from the ring MEDIAN by more than 12 (max channel
//     delta of 255) - lines, edges, rings or marks passing under the text (informational; no gate, ranked in the report).
//  Known limits: all label fills are hidden at once, so a label overlapping another label sees the other's halo but not its
//  glyphs in B (label-label overlap is gated in collisions.mjs instead). Labels under 50% effective opacity are skipped
//  (deliberately dimmed by search; counted). Animation between A and B shows up as geometry noise (`noise` = ring pixels
//  where A and B differ by more than 12 outside glyph/halo reach; reported per run). Software GL, so antialiasing differs
//  slightly from a GPU. Header-measured, not a replacement for a human look at the stills.
import { launch, open, BASE, usableThemes, enter, reset, done, JSON_OUT, arg, ratio, lum } from './util.mjs';

const ALL = [[320, 640, true, '320'], [390, 844, true, '390'], [768, 1024, false, '768'], [1440, 900, false, '1440']];
const want = arg('sizes', '320,390,768,1440').split(',');
const SIZES = ALL.filter((s) => want.includes(s[3]));
const STATES = arg('states', 'rest,neighbourhood,search').split(',');
const SEL = '#labels .wl, #labels .xl, #labels .chip';

// page-side: collect visible label boxes + colours; then hide / restore fills
const COLLECT = (SEL) => {
  const out = []; let skipped = 0;
  const eff = (e) => { let o = 1; for (let n = e; n; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return o; };
  document.querySelectorAll(SEL).forEach((el, idx) => {
    let ok = false; try { ok = el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }); } catch {}
    const e = eff(el);
    if (!ok || !el.textContent.trim()) return;
    if (e < 0.5) { skipped++; return; }
    const rg = document.createRange(); rg.selectNodeContents(el);
    const r = rg.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return;
    const cs = getComputedStyle(el);
    out.push({ idx, kind: el.classList.contains('chip') ? 'chip' : el.classList.contains('xl') ? 'xl' : 'wl', text: el.textContent.trim().slice(0, 24), l: r.left, t: r.top, w: r.width, h: r.height, color: cs.color, fs: parseFloat(cs.fontSize), fw: cs.fontWeight, op: e });
  });
  return { out, skipped };
};
const HIDE = (SEL) => { const s = document.createElement('style'); s.id = '__hide'; s.textContent = `${SEL}{color:transparent !important;-webkit-text-fill-color:transparent !important}`; document.head.append(s); };
const SHOW = () => document.getElementById('__hide')?.remove();

// analysis page: decode both PNGs, measure each label
const ANALYSE = async ([a64, b64, boxes, dpr, cvOpts]) => {
  const load = (s) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/png;base64,' + s; });
  const [A, B] = await Promise.all([load(a64), load(b64)]);
  const grab = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height); };
  const IA = grab(A), IB = grab(B), W = IA.width, H = IA.height;
  const lumf = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const cr = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const parse = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] === undefined ? 1 : m[3] }; };
  const res = [];
  const ring = 4 * dpr;
  for (const bx of boxes) {
    const x0 = Math.max(0, Math.floor(bx.l * dpr)), y0 = Math.max(0, Math.floor(bx.t * dpr)), x1 = Math.min(W, Math.ceil((bx.l + bx.w) * dpr)), y1 = Math.min(H, Math.ceil((bx.t + bx.h) * dpr));
    const rx0 = Math.max(0, x0 - ring), ry0 = Math.max(0, y0 - ring), rx1 = Math.min(W, x1 + ring), ry1 = Math.min(H, y1 + ring);
    let n = 0, sr = 0, sg = 0, sb = 0; const R = [], G = [], Bc = []; let noiseN = 0, noiseD = 0;
    for (let y = ry0; y < ry1; y++) for (let x = rx0; x < rx1; x++) {
      if (x >= x0 && x < x1 && y >= y0 && y < y1) continue;
      const i = (y * W + x) * 4; sr += IB.data[i]; sg += IB.data[i + 1]; sb += IB.data[i + 2]; n++; R.push(IB.data[i]); G.push(IB.data[i + 1]); Bc.push(IB.data[i + 2]);
      noiseN++; if (Math.max(Math.abs(IA.data[i] - IB.data[i]), Math.abs(IA.data[i + 1] - IB.data[i + 1]), Math.abs(IA.data[i + 2] - IB.data[i + 2])) > 12) noiseD++;
    }
    if (!n) continue;
    const bg = [sr / n, sg / n, sb / n], bgm = [med(R), med(G), med(Bc)];
    // text colour = computed colour at its alpha over the ring mean (alpha also carries ancestors' opacity)
    const c = parse(bx.color), a = Math.min(1, c.a * bx.op);
    const tc = [c.r * a + bg[0] * (1 - a), c.g * a + bg[1] * (1 - a), c.b * a + bg[2] * (1 - a)];
    const lt = lumf(...tc), lb = lumf(...bg);
    // glyph mask and geometry inside the box
    let tot = 0, geo = 0, maxd = 0; const diffs = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; const d = Math.max(Math.abs(IA.data[i] - IB.data[i]), Math.abs(IA.data[i + 1] - IB.data[i + 1]), Math.abs(IA.data[i + 2] - IB.data[i + 2])); diffs.push(d); if (d > maxd) maxd = d; tot++; if (Math.max(Math.abs(IB.data[i] - bgm[0]), Math.abs(IB.data[i + 1] - bgm[1]), Math.abs(IB.data[i + 2] - bgm[2])) > 12) geo++; }
    const local = []; let mr = 0, mg = 0, mb = 0, mn = 0; let k = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++, k++) { if (diffs[k] >= maxd * 0.7 && maxd > 20) { const i = (y * W + x) * 4; local.push(cr(lt, lumf(IB.data[i], IB.data[i + 1], IB.data[i + 2]))); mr += IA.data[i]; mg += IA.data[i + 1]; mb += IA.data[i + 2]; mn++; } }
    local.sort((p, q) => p - q);
    const measuredC = mn ? cr(lumf(mr / mn, mg / mn, mb / mn), lb) : null;
    res.push({ ...bx, ratio: cr(lt, lb), local10: local.length ? local[Math.floor(local.length * 0.1)] : null, measured: measuredC, geo: tot ? geo / tot : 0, noise: noiseN ? noiseD / noiseN : 0, bg: bg.map(Math.round), tc: tc.map(Math.round), glyphPx: mn });
  }
  return res;
};

const b = await launch();
const themes = await usableThemes(b);
const ap = await (await b.newContext()).newPage(); await ap.goto('about:blank');
const rows = []; let skippedTotal = 0;
for (const theme of themes) for (const [w, h, mobile, sz] of SIZES) {
  const p = await open(b, { w, h, theme, mobile, scale: 2 });
  for (const st of STATES) {
    await reset(p); await enter(p, st); await p.waitForTimeout(500);
    const { out, skipped } = await p.evaluate(COLLECT, SEL); skippedTotal += skipped;
    if (!out.length) continue;
    const A = (await p.screenshot({ type: 'png' })).toString('base64');
    await p.evaluate(HIDE, SEL); await p.waitForTimeout(80);
    const Bs = (await p.screenshot({ type: 'png' })).toString('base64');
    await p.evaluate(SHOW);
    const r = await ap.evaluate(ANALYSE, [A, Bs, out, 2, null]);
    for (const x of r) rows.push({ theme, size: sz, state: st, ...x });
  }
  await p.context().close();
}
await b.close();

const bad = rows.filter((r) => r.ratio < (r.fs >= 20 ? 3 : 4.5));
const worst = [...rows].sort((a, c) => a.ratio - c.ratio).slice(0, 10);
const f1 = (v) => (v == null ? '  n/a' : v.toFixed(2).padStart(5));
if (!JSON_OUT) {
  console.log(`${BASE} legibility: ${rows.length} label measurements, ${skippedTotal} dimmed (<50% opacity) skipped`);
  console.log('worst 10 by contrast vs ring background (ratio | local p10 under glyphs | geometry fraction in box):');
  for (const r of worst) console.log(`  ${r.ratio.toFixed(2).padStart(5)} | ${f1(r.local10)} | geo ${(r.geo * 100).toFixed(0).padStart(3)}%  ${r.theme.padEnd(5)} ${r.size.padStart(4)} ${r.state.padEnd(13)} ${r.kind} ${r.fs}px w${r.fw} "${r.text}"`);
  const geoW = [...rows].sort((a, c) => c.geo - a.geo).slice(0, 5);
  console.log('most geometry under text:'); for (const r of geoW) console.log(`  geo ${(r.geo * 100).toFixed(0).padStart(3)}% ratio ${r.ratio.toFixed(2)} ${r.theme} ${r.size} ${r.state} ${r.kind} "${r.text}"`);
  const weak = rows.filter((r) => r.local10 != null && r.local10 < 3).length;
  const noisy = rows.filter((r) => r.noise > 0.05).length;
  console.log(`weak local (p10 under glyphs < 3:1): ${weak}; rows with >5% A/B ring noise (animation/halo reach): ${noisy}`);
  for (const r of bad) console.log(`FAIL ${r.ratio.toFixed(2)} < ${r.fs >= 20 ? 3 : 4.5} ${r.theme} ${r.size} ${r.state} ${r.kind} ${r.fs}px "${r.text}"`);
}
done(bad.length > 0, `${BASE} legibility: ${bad.length} of ${rows.length} labels under threshold; worst ${worst[0]?.ratio.toFixed(2)}:1 ("${worst[0]?.text}" ${worst[0]?.theme} ${worst[0]?.size} ${worst[0]?.state})`, { bad, worst, count: rows.length });
