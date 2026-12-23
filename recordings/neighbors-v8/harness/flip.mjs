// Flipbook: records a CDP screencast of one interaction and tiles consecutive frames (with their real timestamps) into a contact
// sheet, so an animation can be reviewed frame by frame in order. Not a substitute for watching it live: it shows the path, not the feel.
// usage: node flip.mjs <scenario> <outdir> [--base URL] [--theme light|dark] [--kind desktop|phone] [--step 40] [--cols 6] [--max 24]
// scenarios: arrival | select | follow | search | theme | drawer
import { launch, open as openPage, BASE } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf(`--${k}`); return i >= 0 ? a[i + 1] : d; };
const [scn, out] = [a[0], a[1]];
if (!scn || !out) { console.error('usage: node flip.mjs <scenario> <outdir> [opts]'); process.exit(2); }
const base = opt('base', BASE), theme = opt('theme', 'light'), kind = opt('kind', 'desktop');
const step = +opt('step', 40), cols = +opt('cols', 6), max = +opt('max', 24);
const phone = kind === 'phone';
mkdirSync(out, { recursive: true });
const b = await launch();
const size = phone ? { w: 390, h: 844, mobile: true, scale: 1 } : { w: 1440, h: 900 };
let p, cdp, frames = [], t0 = 0, mark = 0;
async function startCast() {
  cdp = await p.context().newCDPSession(p);
  cdp.on('Page.screencastFrame', async (f) => { frames.push({ t: f.metadata.timestamp * 1000, d: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1, maxWidth: phone ? 390 : 720, maxHeight: phone ? 844 : 450 });
}
const tap = async (loc) => { const bb = await loc.boundingBox(); if (!bb) return false; const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2; phone ? await p.touchscreen.tap(x, y) : await p.mouse.click(x, y); return true; };
const label = (re) => p.locator('#labels .wl').filter({ hasText: re }).locator('visible=true').first();
if (scn === 'arrival') {
  const ctx = await b.newContext({ viewport: { width: size.w, height: size.h }, colorScheme: theme, hasTouch: !!size.mobile, isMobile: !!size.mobile });
  p = await ctx.newPage(); await startCast(); mark = Date.now() * 0 + performance.timeOrigin + performance.now();
  await p.goto(`${base}/neighbors/index.html`); await p.waitForTimeout(3500);
} else {
  p = await openPage(b, { ...size, theme, base });
  await startCast(); await p.waitForTimeout(300);
  mark = performance.timeOrigin + performance.now();
  if (scn === 'select') { await tap(label(/^OpenSight$/)); await p.waitForTimeout(1800); }
  if (scn === 'follow') {
    await tap(label(/^OpenSight$/)); await p.waitForTimeout(1500); await p.click('.opencase'); await p.waitForTimeout(1500);
    frames = []; mark = performance.timeOrigin + performance.now();
    const f = p.locator('#layer a.follow', { hasText: process.env.FT || "" }).first(); await f.scrollIntoViewIfNeeded().catch(() => {}); await p.waitForTimeout(300); frames = []; mark = performance.timeOrigin + performance.now();
    await f.click(); await p.waitForTimeout(1600);
  }
  if (scn === 'search') {
    await p.keyboard.press('/'); await p.keyboard.type('latency', { delay: 30 }); await p.waitForTimeout(700);
    frames = []; mark = performance.timeOrigin + performance.now();
    await p.keyboard.press('ArrowDown'); await p.waitForTimeout(500); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(700);
  }
  if (scn === 'theme') { mark = performance.timeOrigin + performance.now(); await p.click('.theme-toggle >> visible=true'); await p.waitForTimeout(900); }
  if (scn === 'drawer') { await tap(label(/^OpenSight$/)); await p.waitForTimeout(1800); frames = []; mark = performance.timeOrigin + performance.now(); await p.click('.opencase'); await p.waitForTimeout(1500); }
}
await cdp.send('Page.stopScreencast');
if (!frames.length) { console.error('no frames'); process.exit(1); }
const first = frames[0].t; const t00 = scn === 'arrival' ? first : Math.max(first, frames.find((f) => f.t >= first)?.t ?? first);
// pick one frame per `step` ms from the first frame onward, until max
const picked = []; let want = frames[0].t;
for (const f of frames) if (f.t >= want) { picked.push(f); want = f.t + step; if (picked.length >= max) break; }
const html = `<body style="margin:0;background:#888;display:grid;grid-template-columns:repeat(${cols},auto);gap:4px;width:max-content">${picked.map((f) => `<figure style="margin:0;position:relative"><img src="data:image/jpeg;base64,${f.d}" style="display:block"><figcaption style="position:absolute;left:4px;top:4px;font:12px monospace;background:#000c;color:#fff;padding:1px 4px">+${Math.round(f.t - picked[0].t)}ms</figcaption></figure>`).join('')}</body>`;
const page2 = await (await b.newContext({ viewport: { width: 1600, height: 1200 } })).newPage();
await page2.setContent(html); await page2.waitForTimeout(600);
const file = `${out}/${scn}-${kind}-${theme}.png`;
await page2.screenshot({ path: file, fullPage: true });
console.log(`${picked.length} frames, ${Math.round(picked.at(-1).t - picked[0].t)} ms -> ${file}`);
await b.close();
