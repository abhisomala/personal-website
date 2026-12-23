// Scripted tour recorded with a CDP screencast (Playwright's recordVideo does not work here).
// usage: node rec.mjs <outdir> <desktop|phone> <light|dark>     (BASE=http://localhost:8742 for V5; writes <kind>-<theme>.webm + stills/)
// Frames arrive at irregular times, so they are resampled onto a constant 25 fps timeline (last frame held) and piped to the
// bundled ffmpeg as mjpeg -> VP9 1M. Stills are taken at the same named states every run so before/after are comparable.
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { readdirSync } from 'node:fs';
import { launch, open, BASE } from './util.mjs';
const [outdir, kind = 'desktop', theme = 'light'] = process.argv.slice(2);
if (!outdir) { console.error('usage: node rec.mjs <outdir> <desktop|phone> <light|dark>'); process.exit(2); }
const phone = kind === 'phone';
const root = `${homedir()}/.cache/ms-playwright`;
const ffmpeg = readdirSync(root).filter((d) => d.startsWith('ffmpeg-')).map((d) => `${root}/${d}/ffmpeg-linux`)[0];
mkdirSync(`${outdir}/stills`, { recursive: true });
const FPS = 25;

const b = await launch();
const p = await open(b, phone ? { w: 390, h: 844, theme, mobile: true } : { w: 1440, h: 900, theme });
const dark = await p.evaluate(() => document.documentElement.dataset.theme);
if (theme === 'dark' && dark !== 'dark') console.log(`NOTE ${BASE}: dark unsupported, recording the light theme`);
const cdp = await p.context().newCDPSession(p);
const frames = [];
cdp.on('Page.screencastFrame', async (f) => { frames.push({ t: f.metadata.timestamp * 1000, buf: Buffer.from(f.data, 'base64') }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 });
const t0 = Date.now();
const name = `${kind}-${theme}`;
let n = 0;
const still = async (label) => { await p.screenshot({ path: `${outdir}/stills/${name}-${String(++n).padStart(2, '0')}-${label}.png` }); };
const w = (ms) => p.waitForTimeout(ms);
const tap = async (loc) => { const bb = await loc.boundingBox(); if (!bb) return; const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2; phone ? await p.touchscreen.tap(x, y) : await p.mouse.click(x, y); };

// 1 arrival
await w(1200); await still('arrival');
// 2 hover a few labels (pointer only; on a phone the same beat is a tap that peeks nothing, so wait instead)
const labels = p.locator('#labels .wl');
if (!phone) { for (const i of [0, 3, 5]) { const bb = await labels.nth(i).boundingBox(); if (bb) await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, { steps: 14 }); await w(700); if (i === 3) await still('hover'); } } else await w(1200);
// 3 open a case
// a named, visible project label (the nth label may be hidden by progressive disclosure)
const target = labels.filter({ hasText: /^(OpenSight|Algae Bloom|Seren\[ad\]e)$/ }).locator('visible=true').first();
await tap(await target.count() ? target : labels.nth(3)); await w(2000); await still('neighbourhood');
// second action: Open case study
const oc = p.locator('.opencase').first(); if (await oc.count()) { await tap(oc); await w(2400); }
await still('case');
// 4 follow a related work
const follow = p.locator('#layer [data-follow], #layer a.nb').first();
if (await follow.count()) { await follow.scrollIntoViewIfNeeded().catch(() => {}); await tap(follow); } await w(2200); await still('followed');
// 5 back
await p.evaluate(() => history.back()); await w(1800); await still('back');
// 6 search typing
await p.keyboard.press('Escape'); await w(900);
await p.keyboard.press('/'); await w(500); await p.keyboard.type('latency', { delay: 120 }); await w(1200); await still('search');
// 7 theme toggle
await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await w(600);
const tg = p.locator('[data-theme-toggle]:visible').first();
if (await tg.count()) { await tap(tg); await w(1400); await still('theme-toggled'); await tap(tg); await w(900); } else await w(800);
// 8 Esc to rest
await p.keyboard.press('Escape'); await w(1200); await still('end');
await cdp.send('Page.stopScreencast');
const tEnd = Date.now();
await b.close();

if (!frames.length) { console.error('no screencast frames received'); process.exit(1); }
const f = spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', 'pipe:0', '-c:v', 'libvpx-vp9', '-b:v', '1M', '-pix_fmt', 'yuv420p', `${outdir}/${name}.webm`], { stdio: ['pipe', 'inherit', 'inherit'] });
const start = frames[0].t, dur = Math.max(frames.at(-1).t - start, tEnd - t0);
let k = 0, count = 0;
for (let t = 0; t <= dur; t += 1000 / FPS) {
  while (k + 1 < frames.length && frames[k + 1].t - start <= t) k++;
  if (!f.stdin.write(frames[k].buf)) await new Promise((r) => f.stdin.once('drain', r));
  count++;
}
f.stdin.end();
await new Promise((r) => f.on('close', r));
console.log(`${BASE} ${name}: ${frames.length} screencast frames -> ${count} @${FPS}fps, ${(dur / 1000).toFixed(1)}s -> ${outdir}/${name}.webm, ${n} stills`);
