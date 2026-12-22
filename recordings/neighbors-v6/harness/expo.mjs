import { launch, open } from './lib.mjs';
const b = await launch();
const p = await open(b, { w: 640, h: 400, scale: 2 });
await p.evaluate(() => { location.hash = '#experience'; }); await p.waitForTimeout(2500);
console.log(await p.evaluate(() => { const e = document.querySelector('#sect .sect-scroll'); const wide = [...e.querySelectorAll('*')].filter((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1).slice(0, 5).map((x) => x.tagName + '.' + x.className + ' ' + Math.round(x.getBoundingClientRect().right - e.getBoundingClientRect().right)); return JSON.stringify({ sw: e.scrollWidth, cw: e.clientWidth, wide }); }));
await b.close();
