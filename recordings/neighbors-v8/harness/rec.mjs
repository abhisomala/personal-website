// Scripted tour recorded with a CDP screencast (Playwright's recordVideo does not work here).
// usage: node rec.mjs <outdir> <desktop|phone> <light|dark>     (BASE=http://localhost:8742 for V5; writes <kind>-<theme>.webm + stills/)
// V7 tour: V6 beats + evidence-row hover, case-sentence hover, theme toggle mid case, Follow, search + Enter. Stable still names (see SLOTS).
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
// stable names: the number is the label's fixed slot in the tour, so before/after runs of any BASE line up even when a step is absent
const SLOTS = ['arrival', 'hover', 'neighbourhood', 'case', 'evidence-hover', 'sentence-hover', 'case-theme', 'followed', 'back', 'search', 'search-enter', 'theme-toggled', 'end'];
let n = 0;
const still = async (label) => { n++; const i = SLOTS.indexOf(label); await p.screenshot({ path: `${outdir}/stills/${name}-${String((i < 0 ? 99 : i + 1)).padStart(2, '0')}-${label}.png` }); };
const hoverEl = async (loc) => { if (phone || !(await loc.count())) return false; await loc.scrollIntoViewIfNeeded().catch(() => {}); const bb = await loc.boundingBox(); if (!bb) return false; await p.mouse.move(bb.x + Math.min(bb.width / 2, 80), bb.y + bb.height / 2, { steps: 14 }); return true; };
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
// 3b hover an evidence row (AUC bar) and a sentence of the case text: evidence-linked highlights
const ev = p.locator('#layer .auc, #layer .bar').locator('visible=true');
if (await hoverEl(ev.first())) { await w(900); await still('evidence-hover'); } else if (phone && await ev.count()) { await tap(ev.first()); await w(900); await still('evidence-hover'); } else await w(300);
const sent = p.locator('#layer .layer-doc p').filter({ hasText: /.{80,}/ }).locator('visible=true');
if (await hoverEl(sent.nth(1))) { await w(900); await still('sentence-hover'); } else await w(300);
// 3c theme toggle mid case, then back (the case must survive the switch)
const tg0 = p.locator('[data-theme-toggle]:visible').first();
if (await tg0.count()) { const th0 = await p.evaluate(() => document.documentElement.dataset.themePref);
  await tap(tg0); await w(1100); await still('case-theme');
  // the control cycles System -> Light -> Dark: keep tapping until the original preference is back
  for (let i = 0; i < 3 && (await p.evaluate(() => document.documentElement.dataset.themePref)) !== th0; i++) { await tap(tg0); await w(900); }
}
// 4 follow a related work
const follow = p.locator('#layer [data-follow], #layer a.nb').first();
if (await follow.count()) { await follow.scrollIntoViewIfNeeded().catch(() => {}); await tap(follow); } await w(2200); await still('followed');
// 5 back
await p.evaluate(() => history.back()); await w(1800); await still('back');
// 6 search typing
await p.keyboard.press('Escape'); await w(900);
await p.keyboard.press('/'); await w(500); await p.keyboard.type('latency', { delay: 120 }); await w(1200); await still('search');
// 6b Enter opens the top result
await p.keyboard.press('Enter'); await w(2200); await still('search-enter'); await p.keyboard.press('Escape'); await w(700);
// 7 theme toggle
await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await w(600);
const tg = p.locator('[data-theme-toggle]:visible').first();
if (await tg.count()) { const t1 = await p.evaluate(() => document.documentElement.dataset.themePref); await tap(tg); await w(1400); await still('theme-toggled'); for (let i = 0; i < 3 && (await p.evaluate(() => document.documentElement.dataset.themePref)) !== t1; i++) { await tap(tg); await w(900); } } else await w(800);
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
