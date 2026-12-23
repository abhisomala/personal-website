// node look.mjs <outdir>: rest + case stills, desktop and phone, both themes
import { launch, open } from './lib.mjs';
const out = process.argv[2] || '.';
const b = await launch();
for (const theme of ['light', 'dark']) {
  for (const [name, o] of [['d', { w: 1440, h: 900 }], ['m', { w: 390, h: 844, mobile: true, scale: 2 }]]) {
    const p = await open(b, { theme, ...o });
    await p.screenshot({ path: `${out}/v6-${name}-${theme}-rest.png` });
    await p.evaluate(() => { location.hash = '#work-algae'; }); await p.waitForTimeout(2600);
    await p.screenshot({ path: `${out}/v6-${name}-${theme}-case.png` });
    console.log(name, theme, p.errs.join(';') || 'ok');
    await p.context().close();
  }
}
await b.close();
