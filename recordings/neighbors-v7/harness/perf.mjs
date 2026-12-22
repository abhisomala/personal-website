// Frame-time harness under CDP CPU throttling (x4). Software GL (swiftshader): there is no GPU, so ABSOLUTE numbers are
// pessimistic and only relative comparisons (V6 vs the V5 baseline, same machine, same run) mean anything.
// Scenarios: (a) 130-step mouse hover sweep across the field, (b) 6 case open/close cycles, (c) a 2 s search typing session.
// Frame time = requestAnimationFrame delta. usage: node perf.mjs [--json] [--theme light|dark]   (BASE=...:8742 for V5)
import { launch, open, BASE, usableThemes, pct, done, JSON_OUT } from './util.mjs';
const rate = Number(process.env.THROTTLE || 4);
const b = await launch();
const themes = (await usableThemes(b)).slice(0, 1); // one theme per invocation by default; --theme dark to switch
const rows = [];
for (const theme of themes) {
  const p = await open(b, { theme });
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const rec = (name) => p.evaluate(() => { window.__ft = []; let last = performance.now(); window.__run = true; const f = (t) => { if (!window.__run) return; window.__ft.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const stop = async (name) => { const ft = await p.evaluate(() => { window.__run = false; return window.__ft.slice(2); }); rows.push({ theme, scenario: name, n: ft.length, p50: pct(ft, 0.5), p95: pct(ft, 0.95), max: Math.max(...ft, 0) }); };
  // (a) hover sweep
  await rec(); 
  for (let i = 0; i < 130; i++) { const t = i / 129; await p.mouse.move(80 + t * 1280, 120 + 640 * (0.5 + 0.45 * Math.sin(t * 9))); }
  await p.waitForTimeout(250); await stop('hover sweep (130 moves)');
  // (b) case open/close x6
  await rec();
  const ids = ['algae', 'opensight', 'wildfire', 'serenade', 'comsail', 'nomic'];
  for (const id of ids) { await p.evaluate((x) => { location.hash = `#work-${x}`; }, id); await p.waitForTimeout(1100); await p.keyboard.press('Escape'); await p.waitForTimeout(700); }
  await stop('case open/close x6');
  // (c) search typing 2s
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await rec();
  await p.keyboard.press('/'); await p.keyboard.type('turbulence diffusion model seams', { delay: 60 }); await p.waitForTimeout(250);
  await stop('search typing (2s)');
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  if (p.errs.length) console.log('page errors:', p.errs.join(' ; '));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await p.context().close();
}
await b.close();
const f = (v) => v.toFixed(1).padStart(6);
if (!JSON_OUT) {
  console.log(`${BASE}  CPU x${rate}  software GL (relative numbers only)  target p95 <= 33ms`);
  console.log('theme  scenario                      frames   p50ms   p95ms   maxms');
  for (const r of rows) console.log(`${r.theme.padEnd(6)} ${r.scenario.padEnd(28)} ${String(r.n).padStart(6)} ${f(r.p50)}  ${f(r.p95)}  ${f(r.max)}`);
}
done(false, `${BASE} perf: ` + rows.map((r) => `${r.scenario.split(' ')[0]} p95 ${r.p95.toFixed(1)}ms`).join(', '), { rate, rows });
