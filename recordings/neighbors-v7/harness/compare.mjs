// A/B frame-time comparison in ONE run so hardware, load and thermal state are shared.
// usage: BASE_A=http://localhost:8743 BASE_B=http://localhost:8741 node compare.mjs [--json] [--theme light|dark] [--runs 3] [--force]
// Alternates A,B,A,B,A,B (fresh browser context per run, same browser process), CPU x4 throttle (THROTTLE=n to change),
// same three scenarios as perf.mjs: hover sweep (130 moves), case open/close x6, 2 s search typing. Frame time is
// requestAnimationFrame delta. Prints per-run p95 and the MEDIAN of the per-run p95s per scenario per version.
// Quiet check: refuses to run when os.loadavg()[0] > 2 (the machine is shared); --force overrides and says so.
// Software GL (swiftshader): only the A-vs-B difference is meaningful, not the absolute value.
import os from 'node:os';
import { launch, open, pct, arg, THEMES, JSON_OUT } from './util.mjs';

const A = process.env.BASE_A, B = process.env.BASE_B;
if (!A || !B) { console.error('set BASE_A and BASE_B, e.g. BASE_A=http://localhost:8743 BASE_B=http://localhost:8741'); process.exit(2); }
const load = os.loadavg()[0];
console.log(`quiet check: load average (1 min) ${load.toFixed(2)} on ${os.cpus().length} cpus`);
if (load > 2 && !process.argv.includes('--force')) { console.error(`REFUSING: load ${load.toFixed(2)} > 2. Wait for the machine to quiet down, or pass --force.`); process.exit(3); }
// frames land on 16.7 ms vsync ticks, so 33.4 ms is exactly two frames: the 33 ms gate is applied with a half-tick tolerance (33.5)
const GATE = 33.5;
const rate = Number(process.env.THROTTLE || 4), RUNS = Number(arg('runs', 3)), theme = THEMES[0];
const b = await launch();

async function once(base) {
  const p = await open(b, { theme, base });
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const out = {};
  const start = () => p.evaluate(() => { window.__ft = []; window.__run = true; let last = performance.now(); const f = (t) => { if (!window.__run) return; window.__ft.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const stop = async (k) => { const ft = await p.evaluate(() => { window.__run = false; return window.__ft.slice(2); }); out[k] = { n: ft.length, p50: pct(ft, 0.5), p95: pct(ft, 0.95), max: Math.max(...ft, 0) }; };
  await start();
  for (let i = 0; i < 130; i++) { const t = i / 129; await p.mouse.move(80 + t * 1280, 120 + 640 * (0.5 + 0.45 * Math.sin(t * 9))); }
  await p.waitForTimeout(250); await stop('hover sweep');
  await start();
  for (const id of ['algae', 'opensight', 'wildfire', 'serenade', 'comsail', 'nomic']) { await p.evaluate((x) => { location.hash = `#work-${x}`; }, id); await p.waitForTimeout(1100); await p.keyboard.press('Escape'); await p.waitForTimeout(700); }
  await stop('case open/close x6');
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await start();
  await p.keyboard.press('/'); await p.keyboard.type('turbulence diffusion model seams', { delay: 60 }); await p.waitForTimeout(250);
  await stop('search typing 2s');
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await p.context().close();
  return out;
}

const runs = { A: [], B: [] };
const order = []; for (let i = 0; i < RUNS; i++) order.push(['A', A], ['B', B]);
for (const [tag, base] of order) { const r = await once(base); runs[tag].push(r); console.log(`run ${tag} (${base}): ` + Object.entries(r).map(([k, v]) => `${k} p95 ${v.p95.toFixed(1)}`).join(', ')); }
await b.close();
const load2 = os.loadavg()[0];
const scen = Object.keys(runs.A[0]);
const med = (tag, k) => pct(runs[tag].map((r) => r[k].p95), 0.5);
const f = (v) => v.toFixed(1).padStart(6);
const table = scen.map((k) => ({ scenario: k, a: med('A', k), b: med('B', k), aAll: runs.A.map((r) => +r[k].p95.toFixed(1)), bAll: runs.B.map((r) => +r[k].p95.toFixed(1)) }));
if (!JSON_OUT) {
  console.log(`\nA = ${A}   B = ${B}   CPU x${rate}   ${RUNS} alternating runs each, software GL   load before ${load.toFixed(2)} after ${load2.toFixed(2)}`);
  console.log('scenario                 A median p95   B median p95   B-A     B p95 <= 33ms*   per-run A | B');
  for (const t of table) console.log(`${t.scenario.padEnd(24)} ${f(t.a)} ms     ${f(t.b)} ms   ${(t.b - t.a >= 0 ? '+' : '') + (t.b - t.a).toFixed(1).padStart(5)}   ${t.b <= GATE ? 'yes' : 'NO '}             ${t.aAll.join('/')} | ${t.bAll.join('/')}`);
  if (load2 > 2) console.log(`WARNING: load rose to ${load2.toFixed(2)} during the run; treat small differences as noise.`);
}
const failed = table.some((t) => t.b > GATE);
console.log(`${failed ? 'FAIL' : 'PASS'} compare B (${B}) median p95: ` + table.map((t) => `${t.scenario} ${t.b.toFixed(1)}ms (A ${t.a.toFixed(1)})`).join(', '));
if (JSON_OUT) console.log(JSON.stringify({ A, B, rate, load, load2, table }, null, 1));
process.exit(failed ? 1 : 0);
