import { launch, open } from './lib.mjs';
const b = await launch(); const p = await open(b, { w: 1440, h: 900 });
await p.keyboard.press('/');
for (const q of ['lat', 'latenc', 'latency', 'algae', 'alg']) { await p.fill('#s-q', ''); await p.keyboard.type(q, { delay: 5 }); await p.waitForTimeout(350); console.log(q, '->', await p.evaluate(() => [...document.querySelectorAll('#s-list li:not(.s-h)')].length + ' rows | ' + (document.querySelector('.s-note')?.textContent || '').slice(0, 90))); }
await b.close();
