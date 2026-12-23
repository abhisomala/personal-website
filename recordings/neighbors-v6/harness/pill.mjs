import { launch, open } from './lib.mjs';
const b = await launch(); const p = await open(b, { w: 390, h: 844, mobile: true, scale: 2 });
const t = p.locator('#labels .wl').filter({ hasText: /^OpenSight$/ }).locator('visible=true').first();
const bb = await t.boundingBox(); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(2200);
console.log(await p.evaluate(() => { const o = document.querySelector('.opencase').getBoundingClientRect(); return [...document.querySelectorAll('#labels .wl')].filter((e) => +getComputedStyle(e).opacity > .05).map((e) => { const r = e.getBoundingClientRect(); const w = Math.max(0, Math.min(r.right, o.right) - Math.max(r.left, o.left)) * Math.max(0, Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top)); return w > 4 ? e.textContent + ' ' + Math.round(w) : null; }).filter(Boolean).join(', ') || 'no label under the pill'; }));
await p.screenshot({ path: '/tmp/claude-1001/s/319624789627/scratchpad/pill.png' }); await b.close();
