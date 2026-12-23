import { launch, open } from './lib.mjs';
const b = await launch(); const p = await open(b, { w: 1440, h: 900 });
await p.evaluate(() => { location.hash = '#work-algae'; }); await p.waitForTimeout(2500);
await p.evaluate(() => document.querySelector('.pill a[href="#work"]').click()); await p.waitForTimeout(1800);
console.log(await p.evaluate(() => `hash=${location.hash} layer=${!document.querySelector('#layer').hidden} sect=${!document.querySelector('#sect').hidden}`));
await p.screenshot({ path: '/tmp/claude-1001/s/319624789627/scratchpad/d20.png' }); await b.close();
