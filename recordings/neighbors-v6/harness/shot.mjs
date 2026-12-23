// node shot.mjs <outdir> : rest, case, search in dark at 1440 (quick visual check)
import { launch, open } from './lib.mjs';
const out = process.argv[2] || '.';
const b = await launch();
const p = await open(b, { theme: 'dark' });
console.log('theme', await p.evaluate(() => document.documentElement.dataset.theme));
await p.screenshot({ path: `${out}/dk-rest.png` });
await p.evaluate(() => { location.hash = '#work-algae'; }); await p.waitForTimeout(2400); await p.screenshot({ path: `${out}/dk-case.png` });
await p.keyboard.press('Escape'); await p.waitForTimeout(1200);
await p.keyboard.press('/'); await p.keyboard.type('latency', { delay: 20 }); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/dk-search.png` });
console.log(p.errs.join(';') || 'no errors'); await b.close();
