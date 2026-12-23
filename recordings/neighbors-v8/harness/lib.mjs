// shared launcher for the V6/V7 checks (V7: open() takes { base } so one process can drive two servers). BASE defaults to the live tree; set BASE=http://localhost:8742 for the V5 baseline.
import { chromium } from 'playwright-core';
import { homedir } from 'node:os';
export const BASE = process.env.BASE || 'http://localhost:8741';
// NNPATH is the page path under a base (default the prototype path). Production mirrors serve the app at '/': NNPATH=/ BASE=http://localhost:8750
export const NNPATH = process.env.NNPATH || '/neighbors/index.html';
export const URL0 = `${BASE}${NNPATH}`;
export const launch = () => chromium.launch({
  executablePath: process.env.CHROME || `${homedir()}/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome`,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
// a page in a given theme and size; collects page errors on page.errs
export async function open(b, { w = 1440, h = 900, theme = 'light', mobile = false, reduced = false, hash = '', scale = 1, base = BASE } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme, reducedMotion: reduced ? 'reduce' : 'no-preference', hasTouch: mobile, isMobile: mobile, deviceScaleFactor: scale });
  const p = await ctx.newPage();
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.goto(`${base}${NNPATH}` + hash);
  await p.waitForFunction(() => document.documentElement.classList.contains('ready'), null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(2600);
  return p;
}
