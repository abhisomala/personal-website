import { launch, open } from './lib.mjs';
const [w, h] = (process.argv[2] || '1440x900').split('x').map(Number);
const b = await launch();
const p = await open(b, { w, h, mobile: w < 600 });
await p.keyboard.press('/'); await p.keyboard.type('latency', { delay: 25 }); await p.waitForTimeout(900);
const r = await p.evaluate(() => [...document.querySelectorAll('#labels .chip')].filter((e) => e.offsetParent && +getComputedStyle(e).opacity > 0.05).map((e) => { const r = e.getBoundingClientRect(); return `${e.className.replace('chip ', '')} "${e.textContent}" ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)} op=${(+getComputedStyle(e).opacity).toFixed(2)}`; }));
console.log(r.join('\n')); await p.screenshot({ path: process.argv[3] || '/tmp/claude-1001/s/319624789627/scratchpad/chips.png' }); await b.close();
