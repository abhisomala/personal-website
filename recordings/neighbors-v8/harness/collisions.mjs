// Label/control and label/label collisions. Zero allowed above 2 px^2.
// usage: node collisions.mjs [--json] [--theme light|dark] [--full]   (BASE=... to pick a server)
// Default sizes 320, 390, 768, 1440 (+ landscape 844x390); --full runs the nine audit.mjs viewports (about 3x longer).
// States: rest, search (typed), neighbourhood, case, experience (as audit.mjs) plus "hover a label" and "selected work with
// the Open case study pill". Label geometry is the TEXT box (union of Range rects of the label's text nodes), not the padded
// element, so what is compared is the ink that has to stay legible. Controls are the element boxes (pill, explore, zoom, home,
// dock, opencase, theme toggle, chips, search bar and drop, the open sheet). Labels the search has dimmed under 50% effective
// opacity, and labels behind an open sheet (state case/experience: whole field is covered), are not on show and are skipped,
// exactly as audit.mjs. Label vs label: every pair of visible label text boxes (project labels, sentence labels, score chips).
import { launch, open, BASE, usableThemes, SIZES, enter, reset, done, JSON_OUT, PROJECT_LABEL_JS } from './util.mjs';

const FULL = process.argv.includes('--full');
const SZ = FULL ? SIZES : SIZES.filter((s) => ['320', '390', '768', '1440', 'land844x390'].includes(s[4]));
const STATES = ['rest', 'search', 'neighbourhood', 'case', 'experience', 'hover', 'selected'];
const LAB = '#labels .wl, #labels .xl, #labels .chip';
const CTRL = '.pill, .explore, .find:not(.explore), .zoom, .home, .dock, .opencase, [data-theme-toggle], .theme-host--phone, .dock .chips a, #cmd .s-bar, #cmd .s-drop, #layer .close, #sect .close, #layer, #sect';

const MEASURE = ([state, LAB, CTRL]) => {
  const vis = (el) => { try { return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0; } catch { return false; } };
  const opac = (e) => { let o = 1; for (let n = e; n; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return o; };
  const nm = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${[...el.classList].slice(0, 2).map((c) => '.' + c).join('')}"${(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 18)}"`;
  const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const layerOpen = state === 'case' || state === 'experience';
  const labs = [], ctl = [];
  if (!layerOpen) document.querySelectorAll(LAB).forEach((el) => {
    if (!vis(el) || opac(el) < 0.5 || !el.textContent.trim()) return;
    const rg = document.createRange(); rg.selectNodeContents(el); const r = rg.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    labs.push({ n: nm(el), r });
  });
  document.querySelectorAll(CTRL).forEach((el) => {
    if (!vis(el) || (el.matches('#layer,#sect') && !layerOpen)) return;
    // the dock chips/grip belong to the dock; a control inside another listed control is compared through the parent
    const r = el.getBoundingClientRect(); ctl.push({ n: nm(el), r, el });
  });
  const hits = [];
  for (const l of labs) for (const c of ctl) { const a = inter(l.r, c.r); if (a > 2) hits.push({ kind: 'label/control', a: +a.toFixed(1), x: l.n, y: c.n }); }
  for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) { const a = inter(labs[i].r, labs[j].r); if (a > 2) hits.push({ kind: 'label/label', a: +a.toFixed(1), x: labs[i].n, y: labs[j].n }); }
  return { hits, nLabels: labs.length, nCtl: ctl.length };
};

const b = await launch();
const themes = await usableThemes(b);
const fails = []; let checked = 0, labelsSeen = 0;
for (const theme of themes) for (const [w, h, mobile, scale, tag] of SZ) {
  const p = await open(b, { w, h, theme, mobile, scale });
  for (const st of STATES) {
    await reset(p);
    try {
      if (st === 'hover') {
        const t = await p.evaluate(PROJECT_LABEL_JS);
        if (!t) { fails.push({ theme, size: tag, state: st, kind: 'setup', x: 'no visible project label to hover' }); continue; }
        if (mobile) { await p.touchscreen.tap(t.x, t.y); } else { await p.mouse.move(t.x, t.y, { steps: 6 }); }
        await p.waitForTimeout(900);
      } else if (st === 'selected') {
        const t = await p.evaluate(PROJECT_LABEL_JS);
        if (!t) { fails.push({ theme, size: tag, state: st, kind: 'setup', x: 'no visible project label to select' }); continue; }
        if (mobile) await p.touchscreen.tap(t.x, t.y); else await p.mouse.click(t.x, t.y);
        await p.waitForTimeout(2200);
        if (!(await p.evaluate(() => { const o = document.querySelector('.opencase'); return !!o && o.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }); }))) fails.push({ theme, size: tag, state: st, kind: 'setup', x: 'Open case study pill not visible after selecting a work' });
      } else await enter(p, st);
      const m = await p.evaluate(MEASURE, [st, LAB, CTRL]);
      checked++; labelsSeen += m.nLabels;
      for (const h of m.hits) fails.push({ theme, size: tag, state: st, ...h });
    } catch (e) { fails.push({ theme, size: tag, state: st, kind: 'error', x: e.message.split('\n')[0] }); }
  }
  if (p.errs.length) fails.push({ theme, size: tag, state: 'page', kind: 'pageerror', x: p.errs.join(' ; ') });
  await p.context().close();
}
await b.close();
const uniq = new Map(); for (const f of fails) uniq.set(`${f.theme}|${f.size}|${f.state}|${f.kind}|${f.x}|${f.y}`, f);
if (!JSON_OUT) for (const f of uniq.values()) console.log(`FAIL ${f.theme} ${f.size} ${f.state} ${f.kind}${f.a ? ` ${f.a}px2` : ''}: ${f.x}${f.y ? '  x  ' + f.y : ''}${(f.y || '').includes('s-drop') ? '   [label is beneath the search drop; audit.mjs exempts this, here it still counts]' : ''}`);
const drop = [...uniq.values()].filter((f) => (f.y || '').includes('s-drop')).length;
done(uniq.size > 0, `${BASE} collisions: ${uniq.size} (${drop} beneath the search drop) over 2px2 or failed setups across ${checked} states (${labelsSeen} label observations, ${themes.join('+')}, ${SZ.length} viewports${FULL ? ', full' : ''})`, { fails: [...uniq.values()] });
