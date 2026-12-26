// Shareable-view checks: cold loads, browser history, appearance persistence, no theme flash.
// URLS is data-driven: add search/neighbourhood URLs here when the share owner ships them (see follow.js parseHash/SECT_RE).
// usage: node flows.mjs [--json]    (BASE=http://localhost:8742 for V5; dark checks skip when unsupported)
import { launch, open, URL0, BASE, darkSupported, done, JSON_OUT } from './util.mjs';
// [hash-or-query appended to the app URL, expected view]  expected: { case: 'text in the case heading' } | { sect: 'Heading' } | { near: true } (zoomed neighbourhood) | {}
const URLS = [
  ['', {}],
  ['#work-algae', { case: 'Algae' }],
  ['#work-opensight', { case: 'OpenSight' }],
  ['#work-stem-c', { case: 'STEM' }],
  ['#experience', { sect: 'Experience' }],
  ['#contact', { sect: 'Contact' }],
  ['#resume', { sect: 'R' }],
  ['#work', { sect: 'Work' }],
  ['#near-algae', { near: true }], // neighbourhood level
  ['#work-nonexistent', {}], // an unknown work must fall back to the overview without errors
  // ['?q=latency', { search: 'latency' }],   // enable when a shareable search URL exists
];
const detect = () => {
  const l = document.querySelector('#layer'), s = document.querySelector('#sect');
  const lo = l && !l.hidden && l.classList.contains('on');
  const so = s && !s.hidden && (s.classList.contains('on') || s.checkVisibility());
  const t = (q) => document.querySelector(q)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const q = document.querySelector('#cmd.on #s-q')?.value;
  const near = !lo && !so && document.querySelector('#stage')?.classList.contains('zoomed');
  return { near: !!near, case: lo ? t('#work-view h1') || t('#work-view h2') || t('#runhead') || '?' : null, sect: so ? t('#sect-t') : null, search: q || null };
};
const matches = (got, exp) => {
  const e = { case: null, sect: null, search: null, near: false, ...exp };
  const ok = (g, x) => (x === null ? g === null || g === undefined : typeof g === 'string' && g.toLowerCase().includes(x.toLowerCase()));
  return ok(got.case, e.case) && ok(got.sect, e.sect) && ok(got.search, e.search) && got.near === e.near;
};
const fails = [], notes = [];
const note = (ok, what) => { if (!ok) fails.push(what); };
const b = await launch();
const dark = await darkSupported(b);
if (!dark) notes.push('dark mode unsupported on this BASE: appearance checks limited to light');

// 1. cold loads
for (const [h, exp] of URLS) {
  const p = await open(b, { hash: h });
  await p.waitForTimeout(600);
  const got = await p.evaluate(detect);
  note(matches(got, exp) && !p.errs.length, `cold load ${h || '(root)'}: expected ${JSON.stringify(exp)} got ${JSON.stringify(got)}${p.errs.length ? ' errors ' + p.errs.join(';') : ''}`);
  await p.context().close();
}

// 2. history: root -> case A -> case B -> section, then back x3 and forward x3
{
  const p = await open(b, {});
  const seq = [['#work-algae', { case: 'Algae' }], ['#work-opensight', { case: 'OpenSight' }], ['#experience', { sect: 'Experience' }]];
  const state = async (label, exp) => { await p.waitForTimeout(1800); const g = await p.evaluate(detect); note(matches(g, exp) && !p.errs.length, `history ${label}: expected ${JSON.stringify(exp)} got ${JSON.stringify(g)}${p.errs.length ? ' errors ' + p.errs.join(';') : ''}`); };
  for (const [h, exp] of seq) { await p.evaluate((x) => { location.hash = x; }, h); await state(`push ${h}`, exp); }
  await p.evaluate(() => history.back()); await state('back 1', seq[1][1]);
  await p.evaluate(() => history.back()); await state('back 2', seq[0][1]);
  await p.evaluate(() => history.back()); await state('back 3 (overview)', {});
  await p.evaluate(() => history.forward()); await state('forward 1', seq[0][1]);
  await p.evaluate(() => history.forward()); await state('forward 2', seq[1][1]);
  // reload on a deep state keeps it, and Back from there leaves the page or returns sensibly without errors
  await p.reload(); await p.waitForFunction(() => document.documentElement.classList.contains('ready')).catch(() => {}); await state('reload at case B', seq[1][1]);
  // pill click then back
  await p.evaluate(() => history.back()); await p.waitForTimeout(1500);
  await p.context().close();
}

// 3. appearance persistence and precedence
async function themeCase(name, { scheme, stored, expect, toggleThenReload }) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: scheme });
  if (stored) await ctx.addInitScript((v) => { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem('nn-theme', v); sessionStorage.setItem('__seeded', '1'); } }, stored);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL0); await p.waitForFunction(() => document.documentElement.classList.contains('ready')).catch(() => {});
  const th = () => p.evaluate(() => ({ t: document.documentElement.dataset.theme, ls: localStorage.getItem('nn-theme') }));
  let g = await th();
  note(g.t === expect || (!dark && !g.t && expect === 'light'), `appearance ${name}: expected ${expect} got ${g.t}`);
  if (toggleThenReload) {
    const has = await p.evaluate(() => !!document.querySelector('[data-theme-toggle]'));
    if (!has) notes.push(`appearance ${name}: no theme toggle on this BASE`); else {
      // cycle the visible toggle until the stored value equals the requested one
      for (let i = 0; i < 4 && (await th()).ls !== toggleThenReload; i++) await p.evaluate(() => [...document.querySelectorAll('[data-theme-toggle]')].find((e) => e.checkVisibility())?.click());
      g = await th(); note(g.ls === toggleThenReload, `appearance ${name}: toggle did not store ${toggleThenReload}, stored ${g.ls}`);
      await p.reload(); await p.waitForFunction(() => document.documentElement.classList.contains('ready')).catch(() => {});
      g = await th(); note(g.t === toggleThenReload, `appearance ${name}: after toggle to ${toggleThenReload} and reload got ${g.t}`);
    }
  }
  note(!errs.length, `appearance ${name}: page errors ${errs.join(';')}`);
  await ctx.close();
}
await themeCase('system light', { scheme: 'light', expect: 'light' });
if (dark) {
  await themeCase('system dark', { scheme: 'dark', expect: 'dark' });
  await themeCase('stored dark over system light', { scheme: 'light', stored: 'dark', expect: 'dark' });
  await themeCase('stored light over system dark', { scheme: 'dark', stored: 'light', expect: 'light' });
  await themeCase('toggle to dark persists across reload', { scheme: 'light', expect: 'light', toggleThenReload: 'dark' });
  await themeCase('toggle to light persists across reload', { scheme: 'dark', expect: 'dark', toggleThenReload: 'light' });
}

// 4. first paint: sample the root background at DOMContentLoaded and at the first animation frame
if (dark) {
  const lumOf = (c) => { const m = c.match(/[\d.]+/g)?.map(Number) ?? [255, 255, 255]; return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
  for (const [scheme, stored, expectDark] of [['dark', null, true], ['dark', 'light', false], ['light', 'dark', true]]) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: scheme });
    await ctx.addInitScript(([v]) => {
      if (v) localStorage.setItem('nn-theme', v);
      window.__paint = {};
      const s = (k) => { const d = document.documentElement; window.__paint[k] = { theme: d.dataset.theme, root: getComputedStyle(d).backgroundColor, body: document.body ? getComputedStyle(document.body).backgroundColor : null }; };
      document.addEventListener('DOMContentLoaded', () => { s('dcl'); requestAnimationFrame(() => s('raf')); });
    }, [stored]);
    const p = await ctx.newPage(); await p.goto(URL0); await p.waitForTimeout(500);
    const r = await p.evaluate(() => window.__paint);
    const tag = `first paint (system ${scheme}, stored ${stored ?? 'none'})`;
    for (const k of ['dcl', 'raf']) {
      const s = r[k]; if (!s) { fails.push(`${tag}: no ${k} sample`); continue; }
      // the painted canvas is the root background, else the body's (transparent root propagates the body colour); both transparent means the UA default for the colour-scheme
      const solid = [s.root, s.body].find((c) => c && !c.startsWith('rgba(0, 0, 0, 0)'));
      const lum = solid ? lumOf(solid) : (s.theme === 'dark' ? 0 : 1);
      const isDark = s.theme === 'dark' && lum < 0.35;
      note(isDark === expectDark, `${tag} @${k}: theme=${s.theme} root=${s.root} body=${s.body} (expected ${expectDark ? 'dark' : 'light'})`);
    }
    await ctx.close();
  }
}
// Work labels may exist before the first canvas layout, but must not be visible until placed.
for (const mobile of [false, true]) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  for (const colorScheme of ['light', 'dark']) for (const reducedMotion of ['no-preference', 'reduce']) {
    const ctx = await b.newContext({ viewport, colorScheme, reducedMotion, isMobile: mobile, hasTouch: mobile });
    const p = await ctx.newPage();
    const errors = { console: [], page: [], network: [] };
    p.on('console', (msg) => { if (msg.type() === 'error') errors.console.push(msg.text()); });
    p.on('pageerror', (err) => errors.page.push(err.message));
    p.on('requestfailed', (req) => errors.network.push(`${req.url()} ${req.failure()?.errorText}`));
    p.on('response', (res) => { if (res.status() >= 400) errors.network.push(`${res.url()} ${res.status()}`); });
    await p.addInitScript(() => {
      const result = window.__labelPaint = { unplaced: 0, overlapFrames: 0, settled: 0, done: false };
      let start;
      function sample(now) {
        const root = document.documentElement;
        if (root?.classList.contains('ready')) start ??= now;
        let visible = 0;
        let topLeft = 0;
        for (const el of document.querySelectorAll('#labels a.wl')) {
          const style = getComputedStyle(el), rect = el.getBoundingClientRect();
          if (style.visibility !== 'visible' || +style.opacity <= 0.05 || !rect.width || !rect.height) continue;
          visible++;
          if (!el.classList.contains('on') || !el.style.transform) result.unplaced++;
          if (rect.left < 1 && rect.top < 10) topLeft++;
        }
        if (topLeft > 1) result.overlapFrames++;
        if (start !== undefined && now - start >= 2500) {
          result.settled = visible;
          result.done = true;
        } else requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    const name = `${viewport.width}x${viewport.height} ${colorScheme} ${reducedMotion}`;
    try {
      await p.goto(URL0);
      await p.waitForFunction(() => window.__labelPaint?.done, null, { timeout: 12000 });
      const r = await p.evaluate(() => window.__labelPaint);
      const counts = Object.entries(errors).map(([k, v]) => `${k}=${v.length}`).join(' ');
      const detail = `${name}: overlapFrames=${r.overlapFrames} unplaced=${r.unplaced} settled=${r.settled} ${counts}`;
      note(r.overlapFrames === 0 && r.unplaced === 0 && r.settled > 0, detail);
      note(!Object.values(errors).some((v) => v.length), `${name}: ${JSON.stringify(errors)}`);
      if (!JSON_OUT) console.log(`first-paint labels ${detail}`);
    } catch (err) {
      note(false, `first-paint labels ${name}: ${err.message}`);
    } finally {
      await ctx.close();
    }
  }
}
await b.close();
if (!JSON_OUT) { for (const f of fails) console.log(`FAIL ${f}`); for (const n of notes) console.log(`note: ${n}`); }
done(fails.length > 0, `${BASE} flows: ${fails.length} failures (${URLS.length} cold URLs, 8 history steps, appearance, first paint)`, { fails, notes });
