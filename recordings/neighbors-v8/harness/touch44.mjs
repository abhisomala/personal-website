// PRIMARY touch targets >= 44 px in the short dimension on a coarse pointer, at 320x640, 360x740, 390x844.
// usage: node touch44.mjs [--json] [--theme light|dark]    (BASE=... to pick a server; default theme light, --theme to switch)
// Like targets.mjs (elementFromPoint probing along both axes through the centre, so ::after slop and padding count, 1 px
// resolution, cap 60 px per side) but ONLY primary controls are gated: nav links (pill and dock), Explore, theme toggle,
// Close, Copy link, dock chips (sheet chips), search rows and the Words/Meaning toggle, Clear, Open case study, project
// labels, Follow links. Each has to be found at least once per size/state, otherwise that is a FAIL ("control never
// measurable") so a silently hidden control cannot pass. Secondary links (inline prose, colophon) are not gated here; run
// targets.mjs for those. Controls off-screen or covered at their centre in a state are skipped for that state.
import { launch, open, BASE, usableThemes, enter, reset, done, JSON_OUT, PROJECT_LABEL_JS } from './util.mjs';

const PRIMARY = [
  ['nav link', '.pill a, .dock-nav a'],
  ['Explore', '.explore'],
  ['theme toggle', '[data-theme-toggle]'],
  ['Close', '#layer .close, #sect .close'],
  ['Copy link', '.copylink'],
  ['sheet chip', '.dock .chips a'],
  ['search row', '#s-list li'],
  ['search toggle', '#cmd [data-m]'],
  ['search Clear', '#cmd .s-x'],
  ['Open case study', '.opencase'],
  ['project label', '#labels a.wl.proj'],
  ['Follow link', '#layer [data-follow]'],
];
const SELS = PRIMARY.map((x) => x[1]).join(', ');
const probe = ([PRIMARY]) => {
  const vis = (e) => { try { return e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }); } catch { return false; } };
  const hit = (el, x, y) => { if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return null; const t = document.elementFromPoint(x, y); return t && (el === t || el.contains(t)); };
  const ext = (el, cx, cy, dx, dy) => { let lo = 0, hi = 60; if (hit(el, cx, cy) !== true) return 0; while (lo < hi) { const m = Math.ceil((lo + hi) / 2); const h = hit(el, cx + dx * m, cy + dy * m); if (h === true || h === null) lo = m; else hi = m - 1; } return lo; };
  const out = [];
  for (const [kind, sel] of PRIMARY) for (const el of document.querySelectorAll(sel)) {
    if (!vis(el) || el.closest('.sr, #page, .spread, [inert]') || el.disabled) continue;
    if (kind === 'Follow link') el.scrollIntoView({ block: 'center' }); // lives lower in the scrolling sheet
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
    if (cx < 0 || cy < 0 || cx >= innerWidth || cy >= innerHeight || hit(el, cx, cy) !== true) { out.push({ kind, skipped: true }); continue; }
    const e = { l: ext(el, cx, cy, -1, 0), r: ext(el, cx, cy, 1, 0), t: ext(el, cx, cy, 0, -1), b: ext(el, cx, cy, 0, 1) };
    out.push({ kind, nm: `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}"${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 18)}"`, w: e.l + e.r, h: e.t + e.b, rect: [Math.round(r.width), Math.round(r.height)] });
  }
  return out;
};

const b = await launch();
const theme = (await usableThemes(b))[0];
const bad = [], seen = new Map(); let n = 0;
for (const [w, h] of [[320, 640], [360, 740], [390, 844]]) {
  const p = await open(b, { w, h, theme, mobile: true });
  const coarse = await p.evaluate(() => matchMedia('(pointer: coarse)').matches);
  if (!coarse) bad.push({ size: `${w}x${h}`, state: '-', nm: 'matchMedia(pointer: coarse) is false', w: 0, h: 0, rect: [0, 0] });
  for (const st of ['rest', 'search', 'neighbourhood', 'case', 'experience']) {
    await reset(p); await enter(p, st);
    if (st === 'neighbourhood') { const t = await p.evaluate(PROJECT_LABEL_JS); if (t) { await p.touchscreen.tap(t.x, t.y); await p.waitForTimeout(2000); } }
    const res = await p.evaluate(probe, [PRIMARY]);
    for (const r of res) {
      if (r.skipped) continue;
      n++; const k = `${w}x${h}`; const key = `${k}|${r.kind}`; seen.set(key, (seen.get(key) || 0) + 1);
      if (Math.min(r.w, r.h) < 43) bad.push({ size: k, state: st, ...r });
    }
  }
  for (const [kind] of PRIMARY) if (!seen.has(`${w}x${h}|${kind}`)) bad.push({ size: `${w}x${h}`, state: '-', kind, nm: 'control never measurable at this size (hidden, off-screen or covered)', w: 0, h: 0, rect: [0, 0], never: true });
  await p.context().close();
}
await b.close();
const uniq = new Map(); for (const r of bad) uniq.set(`${r.size}|${r.state}|${r.kind}|${r.nm}`, r);
if (!JSON_OUT) for (const r of uniq.values()) console.log(`FAIL ${r.size} ${r.state} ${r.kind ?? ''} ${r.nm} ${r.never ? '' : `hit ${r.w}x${r.h}px (rect ${r.rect.join('x')})`}`);
done(uniq.size > 0, `${BASE} touch44: ${uniq.size} primary targets under 44px or unmeasurable, ${n} primary measurements (320x640, 360x740, 390x844, ${theme})`, { bad: [...uniq.values()] });
