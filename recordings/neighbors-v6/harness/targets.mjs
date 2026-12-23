// Coarse-pointer 44px target check by hit-testing. For each visible interactive element, probe along the horizontal and
// vertical axes through its rect centre with elementFromPoint (so ::after slop and padding count). The hit extent is the
// distance over which the probe still lands on the element (or a descendant). A target passes if its extent >= 44px in the
// short dimension (>=22px each side of the centre); elements already >=44px in both axes by their rect pass by construction.
// Boundary resolution is 1px (binary search out to 30px). Phones: 390x844 and 320x640, both themes by default light only (--theme).
// usage: node targets.mjs [--json] [--theme light|dark]
import { launch, open, BASE, usableThemes, enter, reset, done, JSON_OUT } from './util.mjs';
const SEL = 'a[href], button, input, [role="option"], [role="tab"], summary, [tabindex]:not([tabindex="-1"])';
const probe = ([SEL]) => {
  const vis = (e) => { try { return e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }); } catch { return false; } };
  const hit = (el, x, y) => { if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return null; const t = document.elementFromPoint(x, y); return t && (el === t || el.contains(t)); };
  const ext = (el, cx, cy, dx, dy) => { let lo = 0, hi = 60; if (hit(el, cx + dx * 0, cy + dy * 0) !== true) return 0; while (lo < hi) { const m = Math.ceil((lo + hi) / 2); const h = hit(el, cx + dx * m, cy + dy * m); if (h === true || h === null) lo = m; else hi = m - 1; } return lo; };
  const out = []; let skipped = 0;
  for (const el of document.querySelectorAll(SEL)) {
    if (!vis(el) || el.closest('.sr, #page, .spread, [inert]') || el.disabled || el.closest('[hidden]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
    // links inside running prose: the whole line box is the target, WCAG 2.5.8 inline exception; still report
    const inline = getComputedStyle(el).display === 'inline';
    // not on screen (below the fold of a scrolling sheet, the off-screen skip link) or covered at its centre by something else: not testable here
    if (cx < 0 || cy < 0 || cx >= innerWidth || cy >= innerHeight || r.width * r.height === 0) { skipped++; continue; }
    if (hit(el, cx, cy) !== true) { skipped++; continue; }
    const e = { l: ext(el, cx, cy, -1, 0), r: ext(el, cx, cy, 1, 0), t: ext(el, cx, cy, 0, -1), b: ext(el, cx, cy, 0, 1) };
    const w = e.l + e.r, h = e.t + e.b;
    const nm = `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${[...el.classList].slice(0, 2).map((c) => '.' + c).join('')}"${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 18)}"`;
    out.push({ nm, w, h, rect: [Math.round(r.width), Math.round(r.height)], inline });
  }
  return { out, skipped };
};
const b = await launch();
const themes = (await usableThemes(b)).slice(0, 1);
const bad = [], all = new Map(); let skippedTotal = 0;
for (const theme of themes) for (const [w, h] of [[390, 844], [320, 640]]) {
  const p = await open(b, { w, h, theme, mobile: true });
  for (const s of ['rest', 'search', 'case', 'experience']) {
    await enter(p, s);
    const { out: res, skipped } = await p.evaluate(probe, [SEL]);
    skippedTotal += skipped;
    for (const r of res) {
      const key = `${s}|${r.nm}`;
      all.set(key, r);
      const short = Math.min(r.w, r.h);
      // pass: the touch area is >= 44px in the short dimension (probe reach counted both sides of the centre). The probe
      // is capped at 60px per side, so a 120px extent is "at least 120".
      if (short < 44 - 1) bad.push({ size: `${w}x${h}`, state: s, ...r });
    }
    await reset(p);
  }
  await p.context().close();
}
await b.close();
const uniq = new Map(); for (const r of bad) uniq.set(`${r.state}|${r.nm}`, r);
if (!JSON_OUT) for (const r of uniq.values()) console.log(`FAIL ${r.state} ${r.nm} hit ${r.w}x${r.h}px (rect ${r.rect.join('x')})${r.inline ? ' [inline text link]' : ''}`);
done(uniq.size > 0, `${BASE} targets: ${uniq.size} of ${all.size} interactive elements under 44px hit area, ${skippedTotal} off-screen or covered elements not testable (390x844 and 320x640, coarse pointer)`, { bad: [...uniq.values()] });
