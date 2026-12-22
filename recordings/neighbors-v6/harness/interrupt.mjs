// 30 interruption tests per theme: a rapid, interrupted sequence, then assert a clean settled state.
// Clean = no page errors, #layer/#sect state matches location.hash, nothing stuck inert / pointer-events none,
// camera transforms finite, no orphaned search drop, focus not on <body> while a dialog is open.
// usage: node interrupt.mjs [--json] [--theme light|dark] [--only N]   (BASE=http://localhost:8742 for V5)
import { launch, open, URL0, BASE, usableThemes, done, JSON_OUT, arg } from './util.mjs';
const w = (p, ms) => p.waitForTimeout(ms);
const hash = (p, h) => p.evaluate((x) => { location.hash = x; }, h);
const toggle = (p) => p.evaluate(() => { const t = [...document.querySelectorAll('[data-theme-toggle]')].find((e) => e.checkVisibility()); if (t) t.click(); return !!t; });
const lab = (p, i) => p.locator('#labels .wl').nth(i).click({ timeout: 1500, force: true }).catch(() => {});
const back = (p) => p.evaluate(() => history.back());
const fwd = (p) => p.evaluate(() => history.forward());
const esc = (p, n = 1, gap = 0) => (async () => { for (let i = 0; i < n; i++) { await p.keyboard.press('Escape'); if (gap) await w(p, gap); } })();
const WORKS = ['algae', 'opensight', 'wildfire', 'serenade', 'comsail', 'vsas'];
const clickFollow = (p) => p.evaluate(() => { const a = document.querySelector('#layer [data-follow], #layer a.nb'); if (a) a.click(); return !!a; });

// [name, size ('d' desktop | 'p' phone), fn]
const T = [
  ['open case, Esc at 30% of its animation', 'd', async (p) => { await hash(p, '#work-algae'); await w(p, 120); await esc(p); }],
  ['open case, re-open a different case at 150ms', 'd', async (p) => { await hash(p, '#work-algae'); await w(p, 150); await hash(p, '#work-opensight'); }],
  ['follow a related work then back at once', 'd', async (p) => { await hash(p, '#work-algae'); await w(p, 1500); await clickFollow(p); await w(p, 90); await back(p); }],
  ['search open, close, open, type', 'd', async (p) => { await p.keyboard.press('/'); await w(p, 60); await esc(p); await p.keyboard.press('/'); await p.keyboard.type('algae', { delay: 15 }); }],
  ['type then Esc twice', 'd', async (p) => { await p.keyboard.press('/'); await p.keyboard.type('latency', { delay: 10 }); await esc(p, 2); }],
  ['pill click then immediate browser back', 'd', async (p) => { await p.evaluate(() => document.querySelector('.pill a[href="#experience"]')?.click()); await w(p, 80); await back(p); }],
  ['theme toggle mid case transition', 'd', async (p) => { await hash(p, '#work-wildfire'); await w(p, 200); await toggle(p); }],
  ['theme toggle x5 rapid', 'd', async (p) => { for (let i = 0; i < 5; i++) { await toggle(p); await w(p, 40); } }],
  ['phone sheet drag, release, tap', 'p', async (p) => { await hash(p, '#work-algae'); await w(p, 1500); const r = await p.evaluate(() => { const g = document.querySelector('#layer .layer-grip'); const b = g?.getBoundingClientRect(); return b ? [b.left + b.width / 2, b.top + b.height / 2] : [195, 300]; }); await p.mouse.move(r[0], r[1]); await p.mouse.down(); await p.mouse.move(r[0], r[1] + 160, { steps: 6 }); await p.mouse.up(); await p.mouse.click(r[0], r[1] + 20); }],
  ['resize mid case', 'd', async (p) => { await hash(p, '#work-algae'); await w(p, 300); await p.setViewportSize({ width: 800, height: 600 }); await w(p, 200); await p.setViewportSize({ width: 1440, height: 900 }); }],
  ['5x rapid "/" and Esc', 'd', async (p) => { for (let i = 0; i < 5; i++) { await p.keyboard.press('/'); await esc(p); } }],
  ['hash change spam (10 hashes, 50ms)', 'd', async (p) => { for (const h of ['#work-algae', '#experience', '#work-opensight', '#contact', '#work-vsas', '#resume', '#work-nomic', '#work', '#work-wildfire', '#top']) { await hash(p, h); await w(p, 50); } }],
  ['open case, back, forward at once', 'd', async (p) => { await hash(p, '#work-algae'); await w(p, 400); await back(p); await fwd(p); }],
  ['open case, Esc x3', 'd', async (p) => { await hash(p, '#work-algae'); await w(p, 700); await esc(p, 3, 60); }],
  ['click a label while search is open', 'd', async (p) => { await p.keyboard.press('/'); await p.keyboard.type('model', { delay: 10 }); await lab(p, 2); }],
  ['search open then hash to case', 'd', async (p) => { await p.keyboard.press('/'); await p.keyboard.type('nasa', { delay: 10 }); await hash(p, '#work-wildfire'); }],
  ['type then toggle theme then Esc', 'd', async (p) => { await p.keyboard.press('/'); await p.keyboard.type('algae', { delay: 10 }); await toggle(p); await esc(p, 2); }],
  ['open section, Esc at 30%', 'd', async (p) => { await p.evaluate(() => document.querySelector('.pill a[href="#experience"]')?.click()); await w(p, 120); await esc(p); }],
  ['open section then open a case', 'd', async (p) => { await hash(p, '#experience'); await w(p, 200); await hash(p, '#work-armada'); }],
  ['open case then click the Work pill mid animation', 'd', async (p) => { await hash(p, '#work-algae'); await w(p, 200); await p.evaluate(() => document.querySelector('.pill a[href="#work"]')?.click()); }],
  ['hover sweep, click a label, Esc', 'd', async (p) => { for (let x = 100; x < 1300; x += 60) await p.mouse.move(x, 300 + (x % 200), { steps: 2 }); await lab(p, 1); await w(p, 100); await esc(p); }],
  ['zoom buttons spam then open a case', 'd', async (p) => { for (let i = 0; i < 6; i++) await p.evaluate((i) => document.querySelector(`.zoom [data-z="${i % 2 ? 'out' : 'in'}"]`)?.click(), i); await hash(p, '#work-algae'); }],
  ['case open, rapid wheel scroll, Esc', 'd', async (p) => { await hash(p, '#work-algae'); await w(p, 1300); await p.mouse.move(720, 450); for (let i = 0; i < 6; i++) await p.mouse.wheel(0, 500); await esc(p); }],
  ['"/" then Enter on the empty bar', 'd', async (p) => { await p.keyboard.press('/'); await p.keyboard.press('Enter'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); }],
  ['6 rapid open/close cycles', 'd', async (p) => { for (let i = 0; i < 6; i++) { await hash(p, `#work-${WORKS[i]}`); await w(p, 70); await esc(p); await w(p, 40); } }],
  ['search ArrowDown x3, Enter, Esc at once', 'd', async (p) => { await p.keyboard.press('/'); await p.keyboard.type('speech', { delay: 10 }); for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await esc(p); }],
  ['history.go(-2)/go(1) chains', 'd', async (p) => { await hash(p, '#work-algae'); await w(p, 300); await clickFollow(p); await w(p, 300); await p.evaluate(() => history.go(-2)); await w(p, 60); await p.evaluate(() => history.go(1)); }],
  ['reduced-motion flips mid case', 'd', async (p) => { await hash(p, '#work-algae'); await w(p, 150); await p.emulateMedia({ reducedMotion: 'reduce' }); await w(p, 100); await esc(p); await p.emulateMedia({ reducedMotion: 'no-preference' }); }],
  ['double-click a label fast', 'd', async (p) => { await p.locator('#labels .wl').nth(3).dblclick({ timeout: 1500, force: true }).catch(() => {}); }],
  ['phone: search then case then theme toggle then Esc', 'p', async (p) => { await p.keyboard.press('/'); await p.keyboard.type('nasa', { delay: 10 }); await hash(p, '#work-wildfire'); await w(p, 120); await toggle(p); await esc(p); }],
];

const check = () => {
  const bad = [];
  const vis = (e) => { try { return e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }); } catch { return false; } };
  const h = location.hash;
  const m = /^#work-([a-z0-9-]+)$/.exec(h);
  const layer = document.querySelector('#layer'), sect = document.querySelector('#sect'), cmd = document.querySelector('#cmd');
  const layerOn = !!layer && !layer.hidden && layer.classList.contains('on');
  const sectOn = !!sect && !sect.hidden && (sect.classList.contains('on') || vis(sect));
  const known = !!m && !!layer && layer.querySelector('#work-view')?.children.length > 0;
  const sectHash0 = /^#(experience|resume|contact|work|recognition)$/.test(h);
  // a section over an open case is the designed split layout (V5 too); only a case hash with a section open is wrong
  if (layerOn && sectOn && !sectHash0) bad.push('layer and section both open');
  if (m && !layerOn) bad.push(`hash ${h} but case closed`);
  if (!m && layerOn && !(sectOn && sectHash0)) bad.push(`case open but hash is "${h}"`);
  const sectHash = /^#(experience|resume|contact|work|recognition)$/.test(h);
  if (!layerOn && !sectOn && /^#(experience)$/.test(h) && !sectOn) bad.push(`hash ${h} but section closed`);
  // stuck inert / pointer-events
  const open = layerOn || sectOn;
  // an inert element is only wrong while it is on show: opacity 0 + pointer-events none is how the field parks its overlays
  const shown = (e) => { let o = 1; for (let n = e; n; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return o > 0.05 && vis(e); };
  const probe = ['.pill a', '.explore', '.zoom button', '[data-theme-toggle]', '#labels .wl'];
  for (const sel of probe) for (const e of document.querySelectorAll(sel)) {
    if (!vis(e)) continue;
    if (!open) { if (e.closest('[inert]') && shown(e)) bad.push(`${sel} inert while nothing is open`); if (getComputedStyle(e).pointerEvents === 'none' && !e.matches('#labels .wl')) bad.push(`${sel} pointer-events none while nothing is open`); }
  }
  if (!open) for (const e of document.querySelectorAll('[inert]')) if (e.id !== 'field' && shown(e)) bad.push(`[inert] on show: ${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${[...e.classList].join('.')}`);
  const near = /^#near-/.test(h);
  if (near && layerOn) bad.push(`neighbourhood hash ${h} with a case open`);
  if (getComputedStyle(document.body).pointerEvents === 'none' || getComputedStyle(document.documentElement).pointerEvents === 'none') bad.push('body pointer-events none');
  if (layerOn && (layer.closest('[inert]') || getComputedStyle(layer).pointerEvents === 'none')) bad.push('open case is inert');
  if (sectOn && (sect.closest('[inert]') || getComputedStyle(sect).pointerEvents === 'none')) bad.push('open section is inert');
  // camera finite
  for (const e of document.querySelectorAll('#labels > *')) {
    const t = e.style.transform + getComputedStyle(e).transform + e.style.left + e.style.top;
    const r = e.getBoundingClientRect();
    if (/NaN|Infinity/.test(t) || ![r.left, r.top, r.width, r.height].every(Number.isFinite)) { bad.push(`non-finite label ${e.textContent.slice(0, 16)}`); break; }
  }
  const st = document.querySelector('#stage'); if (st && /NaN/.test(st.getAttribute('style') || '')) bad.push('NaN in #stage style');
  // search
  const cmdOn = !!cmd && cmd.classList.contains('on') && !cmd.hidden;
  const drop = cmd?.querySelector('.s-drop'), list = cmd?.querySelector('#s-list');
  if (!cmdOn && cmd && !cmd.hidden && vis(cmd)) bad.push('search bar visible but not on');
  if (!cmdOn && list && vis(list) && list.children.length) bad.push('orphaned search list visible');
  if (!cmdOn && drop && vis(drop) && drop.getBoundingClientRect().height > 2) bad.push('orphaned search drop visible');
  if (cmdOn && !cmd.contains(document.activeElement)) bad.push(`search open but focus is ${document.activeElement?.tagName}`);
  // focus
  if ((layerOn || sectOn) && !cmdOn && (document.activeElement === document.body || document.activeElement === document.documentElement)) bad.push('dialog open but focus on body');
  return bad;
};

const only = arg('only') ? Number(arg('only')) : null;
const b = await launch();
const themes = await usableThemes(b);
const res = [];
await Promise.all(themes.map(async (theme) => {
  for (const kind of ['d', 'p']) {
    const idx = T.map((t, i) => [t, i]).filter(([t]) => t[1] === kind && (only === null || only === 0 || true));
    if (!idx.length) continue;
    const p = await open(b, kind === 'p' ? { theme, w: 390, h: 844, mobile: true } : { theme });
    for (const [[name, , fn], i] of idx) {
      if (only && only !== i + 1) continue;
      const e0 = p.errs.length;
      await p.goto(URL0 + '#'); await p.waitForFunction(() => document.documentElement.classList.contains('ready'), null, { timeout: 12000 }).catch(() => {});
      await p.evaluate(() => history.replaceState(history.state, '', location.pathname)).catch(() => {});
      await w(p, 900);
      let thrown = null;
      try { await fn(p); } catch (e) { thrown = `test threw: ${e.message.split('\n')[0]}`; }
      await w(p, 2200);
      const bad = await p.evaluate(check).catch((e) => [`check failed ${e.message}`]);
      if (thrown) bad.push(thrown);
      const errs = p.errs.slice(e0);
      if (errs.length) bad.push(`page errors: ${errs.join(' / ')}`);
      res.push({ theme, n: i + 1, name, ok: bad.length === 0, bad });
    }
    await p.context().close();
  }
}));
await b.close();
res.sort((a, b) => a.theme.localeCompare(b.theme) || a.n - b.n);
const per = themes.map((t) => `${t} ${res.filter((r) => r.theme === t && r.ok).length}/${res.filter((r) => r.theme === t).length}`);
if (!JSON_OUT) for (const r of res) if (!r.ok) console.log(`FAIL ${r.theme} #${r.n} ${r.name} :: ${r.bad.join(' | ')}`);
done(res.some((r) => !r.ok), `${BASE} interruptions ${per.join(', ')}`, { res });
