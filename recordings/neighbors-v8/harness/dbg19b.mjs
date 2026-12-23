import { launch, open } from './lib.mjs';
const b = await launch(); const p = await open(b, { w: 1440, h: 900 });
await p.evaluate(() => { location.hash = '#experience'; }); await p.waitForTimeout(200);
const t0 = Date.now();
await p.evaluate(() => { location.hash = '#work-armada'; });
let gone = 0;
for (let i = 0; i < 40; i++) { await p.waitForTimeout(50); if (await p.evaluate(() => document.querySelector('#sect').hidden)) { gone = Date.now() - t0; break; } }
console.log('section hidden after ms', gone);
await b.close();
