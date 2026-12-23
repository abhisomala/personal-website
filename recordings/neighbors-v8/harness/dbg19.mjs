import { launch, open } from './lib.mjs';
const b = await launch(); const p = await open(b, { w: 1440, h: 900 });
const snap = (t) => p.evaluate((t) => `${t} hash=${location.hash} layer=${!document.querySelector('#layer').hidden}/${document.querySelector('#layer').className} sect=${!document.querySelector('#sect').hidden}/${document.querySelector('#sect').className} active=${document.activeElement?.tagName}.${document.activeElement?.className}`, t);
await p.evaluate(() => { location.hash = '#experience'; }); await p.waitForTimeout(200);
await p.evaluate(() => { location.hash = '#work-armada'; });
for (const t of [50, 300, 900, 1800]) { await p.waitForTimeout(t === 50 ? 50 : 400); console.log(await snap(t)); }
await b.close();
