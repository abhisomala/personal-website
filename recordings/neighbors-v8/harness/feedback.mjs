// Input-to-visual-feedback latency for ~25 interactive controls (desktop mouse, phone tap).
// usage: node feedback.mjs [--json] [--theme light|dark] [--no4x] [--only "name substring"]   (BASE=... to pick a server)
//
// METHOD. A capture-phase listener on window (pointerdown, mousedown, touchstart, keydown) stores performance.now() the first
// time any real input event is dispatched after arming. The input itself comes from page.mouse / page.touchscreen / page.keyboard
// (real CDP input events, no element.click()). Then a requestAnimationFrame loop compares, every frame, a snapshot of computed
// style (transform, opacity, background-color, border-color, box-shadow, text-decoration, color, outline, filter, visibility,
// display, clip-path) for the "feedback scope": the control, its descendants, its parent and siblings, the pill underline, the
// overlays (#cmd, #layer, #sect) and html/body (so a theme switch registers). For field targets (labels, zoom, home) a 48x30
// downscaled readback of #field is diffed too, with a threshold calibrated from the canvas's own frame-to-frame noise.
// Latency = (rAF timestamp of the first frame whose snapshot differs from the pre-input baseline) - t0. The rAF callback runs just
// before the frame that paints the change, so true photon time is at most one more frame later; that is NOT added (it is the
// same for every control and every version). The click is mousedown+mouseup back to back, so a change that only appears on
// click is still measured from the first event. A control with no visible change within 800 ms FAILS ("no feedback").
// Pass bar: every control <= 100 ms at 1x CPU. The 4x CPU throttled pass is reported, not gated.
// Software GL (swiftshader): absolute numbers are pessimistic.
import { launch, open, BASE, pct, done, JSON_OUT, THEMES, arg, enter, reset } from './util.mjs';

const only = arg('only', '');
const theme = THEMES[0];
const MODEL_BLOCK = /(onnx|safetensors|huggingface|jsdelivr|transformers|\.wasm|minilm|model)/i;

// each control: size group, state to enter, page-side finder (returns the element to press), optional pre(p) and kind
const VIS = `const vis=(e)=>{try{if(!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false}catch{return false}const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight};`;
const q = (sel, extra = '') => `${VIS} return [...document.querySelectorAll(${JSON.stringify(sel)})].filter(vis)${extra}[0]`;
const byText = (sel, re) => q(sel, `.filter((e)=>${re}.test(e.textContent.trim()))`);
const SELECT = async (p) => { const o = await p.evaluate(`(()=>{${VIS}const e=[...document.querySelectorAll('#labels a.wl.proj')].filter(vis).find((x)=>/^(OpenSight|Algae Bloom)$/.test(x.textContent.trim()));if(!e)return null;const r=e.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}})()`); if (o) { await p.mouse.click(o.x, o.y); await p.waitForTimeout(2000); } };
const D = [
  { n: 'nav link Work', st: 'rest', f: q('.pill a[href="#work"]') },
  { n: 'nav link Experience', st: 'rest', f: q('.pill a[href="#experience"]') },
  { n: 'Explore', st: 'rest', f: q('.explore:not(.dock-find)') },
  { n: 'theme toggle', st: 'rest', f: q('[data-theme-toggle]') },
  { n: 'zoom in', st: 'rest', f: q('.zoom [data-z=in]'), canvas: true },
  { n: 'zoom out', st: 'rest', f: q('.zoom [data-z=out]'), canvas: true },
  { n: 'home pill', st: 'rest', f: q('.home'), canvas: true, pre: SELECT },
  { n: 'field label (project)', st: 'rest', f: byText('#labels a.wl.proj', '/^(OpenSight|Algae Bloom|Wildfire)$/'), canvas: true },
  { n: 'field label (second)', st: 'rest', f: byText('#labels a.wl.proj', '/^(Seren\\[ad\\]e|Nomic AI|Armada)$/'), canvas: true },
  { n: 'Open case study pill', st: 'rest', f: q('.opencase'), pre: SELECT },
  { n: 'search row (result)', st: 'search', f: q('#s-list li') },
  { n: 'search Words toggle', idem: true, st: 'search', f: q('#cmd [data-m=words]') },
  { n: 'search Meaning toggle', st: 'search', f: q('#cmd [data-m=meaning]'), block: true },
  { n: 'search Clear', st: 'search', f: q('#cmd .s-x') },
  { n: 'search Esc to clear', st: 'search', f: q('#cmd .s-esc') },
  { n: 'case Close', st: 'case', f: q('#layer .close') },
  { n: 'case Copy link', st: 'case', f: q('#layer .copylink') },
  { n: 'case Follow link', st: 'case', f: q('#layer [data-follow]') },
  { n: 'Explore (keyboard "/")', st: 'rest', key: '/', f: q('.explore:not(.dock-find)') },
];
const P = [
  { n: 'phone dock link Work', st: 'rest', f: q('.dock-nav a[href="#work"]') },
  { n: 'phone dock Explore', st: 'rest', f: q('.dock-find') },
  { n: 'phone dock chip', st: 'rest', f: q('.dock .chips a') },
  { n: 'phone theme toggle', st: 'rest', f: q('.theme-host--phone [data-theme-toggle], [data-theme-toggle]') },
  { n: 'phone project label', st: 'rest', f: byText('#labels a.wl.proj', '/./'), canvas: true },
  { n: 'phone case Close', st: 'case', f: q('#layer .close') },
  { n: 'phone case Copy link', st: 'case', f: q('#layer .copylink') },
];

// page-side: arm listeners and a rAF comparer around element found by `f`
const ARM = async ([f, canvas]) => {
  const el = new Function(f)();
  if (!el) return { missing: true };
  const fb = { t0: null, ev: null, change: null, via: null, done: false, canvasAt: undefined }; window.__fb = fb;
  for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'keydown']) addEventListener(ev, () => { if (fb.t0 === null && !fb.done) { fb.t0 = performance.now(); fb.ev = ev; } }, { capture: true });
  const scope = new Set([el, document.documentElement, document.body]);
  el.querySelectorAll('*').forEach((c, i) => { if (i < 30) scope.add(c); });
  if (el.parentElement) { scope.add(el.parentElement); [...el.parentElement.children].slice(0, 14).forEach((c) => scope.add(c)); }
  for (const s of ['#cmd', '#layer', '#sect', '.pill .ul', '#cmd .s-bar', '#cmd .s-drop', '.opencase', '.home', '.zoom', '.dock', '.statement']) { const x = document.querySelector(s); if (x) scope.add(x); }
  const P = ['transform', 'opacity', 'backgroundColor', 'borderColor', 'boxShadow', 'textDecorationLine', 'color', 'outlineStyle', 'outlineColor', 'filter', 'visibility', 'display', 'clipPath', 'width', 'height'];
  const snap = () => { let s = ''; for (const e of scope) { const c = getComputedStyle(e); for (const k of P) s += c[k] + '|'; s += (e.hidden ? 'h' : '') + (e.inert ? 'i' : '') + '#'; } return s; };
  const base = snap();
  let prev = null, noise = 0, thr = 600, cx = null;
  const src = canvas ? document.getElementById('field') : null;
  if (canvas) { const cv = document.createElement('canvas'); cv.width = 48; cv.height = 30; cx = cv.getContext('2d', { willReadFrequently: true }); }
  const sampleField = () => { cx.drawImage(src, 0, 0, 48, 30); return cx.getImageData(0, 0, 48, 30).data.slice(); };
  const dif = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d; };
  if (canvas) prev = sampleField();
  const loop = (ts) => {
    if (fb.done) return;
    if (canvas) {
      const cur = sampleField(); const d = dif(prev, cur); prev = cur;
      if (fb.t0 === null) { noise = Math.max(noise, d); thr = noise * 4 + 600; }
      else if (fb.canvasAt === undefined && d > thr) fb.canvasAt = performance.now();
    }
    if (fb.t0 !== null && fb.change === null && snap() !== base) { fb.change = performance.now(); fb.via = 'dom'; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
};

const FIN = () => { const f = window.__fb; f.done = true; return f; };
const results = [];
const b = await launch();

async function pass(rate) {
  const rows = [];
  for (const [label, group, o] of [['desktop', D, { w: 1440, h: 900, theme }], ['phone', P, { w: 390, h: 844, theme, mobile: true }]]) {
    const p = await open(b, o);
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    for (const c of group) {
      if (only && !c.n.toLowerCase().includes(only.toLowerCase())) continue;
      const row = { control: c.n, group: label, rate };
      try {
        if (c.st === 'rest' || c.st === 'neighbourhood') { // camera, theme and hash must not leak between controls
          await p.evaluate(() => { try { localStorage.clear(); } catch {} history.replaceState(null, '', location.pathname + location.search); }); await p.reload();
          await p.waitForFunction(() => document.documentElement.classList.contains('ready'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(2000);
        } else { await reset(p); await enter(p, c.st); }
        await p.unroute('**/*').catch(() => {});
        if (c.block) await p.route('**/*', (r) => (MODEL_BLOCK.test(r.request().url()) && !/\/neighbors\/(app|style)/.test(r.request().url()) ? r.abort() : r.continue()));
        if (c.pre) await c.pre(p);
        const a = await p.evaluate(ARM, [c.f, !!c.canvas]);
        if (a.missing) { row.fail = 'control not found / not visible'; rows.push(row); continue; }
        if (!c.key && label === 'desktop') { await p.mouse.move(a.x, a.y, { steps: 4 }); await p.waitForTimeout(450); }
        // re-arm baseline after hover has settled: hover-only change must not count as press feedback
        await p.evaluate(FIN); const a2 = await p.evaluate(ARM, [c.f, !!c.canvas]);
        await p.waitForTimeout(120);
        if (c.key) { await p.keyboard.press(c.key); }
        else if (label === 'phone') await p.touchscreen.tap(a2.x, a2.y);
        else { await p.mouse.down(); await p.mouse.up(); }
        await p.waitForTimeout(800);
        const f = await p.evaluate(FIN);
        let ms = f.change !== null && f.t0 !== null ? f.change - f.t0 : null; let via = 'dom';
        if (f.canvasAt !== undefined && f.t0 !== null) { const cms = f.canvasAt - f.t0; if (ms === null || cms < ms) { ms = cms; via = 'canvas'; } }
        if (ms === null && c.idem && f.t0 !== null) { row.note = 'already selected: no change expected, not counted'; }
        else if (ms === null) row.fail = f.t0 === null ? 'no input event reached the page' : 'no visual change within 800 ms';
        else { row.ms = +Math.max(0, ms).toFixed(1); row.via = via; row.ev = f.ev; }
      } catch (e) { row.fail = 'error: ' + e.message.split('\n')[0]; }
      await p.unroute('**/*').catch(() => {});
      rows.push(row);
    }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    if (p.errs.length) console.log('page errors (' + p.errs.length + '):', [...new Set(p.errs)].slice(0, 3).join(' ; '));
    await p.context().close();
  }
  return rows;
}

const rates = process.argv.includes('--no4x') ? [1] : [1, 4];
const all = {};
for (const r of rates) all[r] = await pass(r);
await b.close();

let failed = 0;
const stat = (rows) => { const v = rows.filter((r) => r.ms !== undefined).map((r) => r.ms); return { n: v.length, p50: pct(v, 0.5), p95: pct(v, 0.95), max: Math.max(...v, 0) }; };
for (const r of rates) {
  const rows = all[r], s = stat(rows);
  if (!JSON_OUT) {
    console.log(`\n${BASE}  ${theme}  CPU x${r}  (gate 100 ms${r === 1 ? '' : ', informational at this rate'})`);
    for (const x of rows) console.log(`  ${x.fail ? 'FAIL' : x.note ? 'n/a ' : x.ms > 100 ? (r === 1 ? 'FAIL' : 'slow') : 'ok  '} ${x.control.padEnd(26)} ${x.fail ? x.fail : x.note ? x.note : `${String(x.ms).padStart(6)} ms  via ${x.via} (${x.ev})`}`);
    console.log(`  n=${s.n}  p50 ${s.p50.toFixed(1)}  p95 ${s.p95.toFixed(1)}  max ${s.max.toFixed(1)} ms`);
  }
  if (r === 1) failed = rows.filter((x) => x.fail || x.ms > 100).length;
}
const s1 = stat(all[1]);
done(failed > 0, `${BASE} feedback: ${failed} of ${all[1].length} controls failing (1x: p50 ${s1.p50.toFixed(1)} p95 ${s1.p95.toFixed(1)} max ${s1.max.toFixed(1)} ms${rates.length > 1 ? `; 4x: p95 ${stat(all[4]).p95.toFixed(1)} max ${stat(all[4]).max.toFixed(1)}` : ''})`, { rows: all });
