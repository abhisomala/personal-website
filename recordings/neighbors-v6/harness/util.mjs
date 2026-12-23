// small shared helpers for the V6 harness scripts (lib.mjs stays the launcher)
import { launch, open, BASE, URL0 } from './lib.mjs';
export { launch, open, BASE, URL0 };
export const JSON_OUT = process.argv.includes('--json');
export const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : def; };
export const THEMES = (arg('theme') ? [arg('theme')] : ['light', 'dark']);
// [w, h, mobile, scale, label]
export const SIZES = [
  [320, 640, true, 1, '320'], [360, 780, true, 1, '360'], [390, 844, true, 1, '390'], [412, 915, true, 1, '412'],
  [768, 1024, false, 1, '768'], [1024, 768, false, 1, '1024'], [1440, 900, false, 1, '1440'],
  [844, 390, true, 1, 'land844x390'], [640, 400, false, 2, 'zoom200%(640x400)'],
];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const pct = (a, q) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
export const darkSupported = async (b) => {
  const p = await open(b, { theme: 'dark', w: 800, h: 600 });
  const ok = await p.evaluate(() => document.documentElement.dataset.theme === 'dark');
  await p.context().close();
  return ok;
};
// themes this BASE can actually render; prints a note for skipped ones
export async function usableThemes(b) {
  if (!THEMES.includes('dark')) return THEMES;
  if (await darkSupported(b)) return THEMES;
  console.log(`NOTE ${BASE}: no data-theme dark support, dark skipped`);
  return THEMES.filter((t) => t !== 'dark');
}
export const settle = (p, ms = 1700) => p.waitForTimeout(ms);
// visible = rendered, not transparent, not hidden by an ancestor
export const VISIBLE_FN = `(el) => { try { return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0; } catch { return false; } }`;
export function done(failed, summary, payload) {
  if (JSON_OUT) console.log(JSON.stringify({ base: BASE, failed, summary, ...payload }, null, 1));
  else console.log(`${failed ? 'FAIL' : 'PASS'} ${summary}`);
  process.exit(failed ? 1 : 0);
}
// drive the app into a named state on an already-open page
export async function enter(p, state) {
  const k = p.keyboard;
  switch (state) {
    case 'rest': break;
    case 'search': await k.press('/'); await p.waitForTimeout(250); await k.type('latency', { delay: 25 }); await p.waitForTimeout(900); break;
    case 'neighbourhood': await p.evaluate(() => { location.hash = '#work-algae'; }); await p.waitForTimeout(2200); await k.press('Escape'); await p.waitForTimeout(1600); break;
    case 'case': await p.evaluate(() => { location.hash = '#work-algae'; }); await p.waitForTimeout(2300); break;
    case 'experience': {
      const ok = await p.evaluate(() => { const a = [...document.querySelectorAll('a[href="#experience"]')].find((e) => e.checkVisibility() && e.getBoundingClientRect().width > 0); if (a) { a.click(); return true; } return false; });
      if (!ok) await p.evaluate(() => { location.hash = '#experience'; });
      await p.waitForTimeout(2000); break;
    }
  }
}
export async function reset(p) { // back to rest from anything
  for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(250); }
  await p.evaluate(() => { if (location.hash) { history.replaceState(history.state, '', location.pathname + location.search); } }).catch(() => {});
  await p.waitForTimeout(600);
}
