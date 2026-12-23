// Label attachment: every visible project label must sit within 36px of a mark of its own work, and no nearer to another group's mark.
// usage: node labels.mjs [--json] [--theme light|dark]
import { launch, open, usableThemes, enter, reset, done, JSON_OUT } from './util.mjs';
const SIZES = [[320, 640, true], [360, 780, true], [390, 844, true], [412, 915, true], [768, 1024, false], [1440, 900, false]];
const b = await launch();
const rows = []; const fails = [];
for (const theme of await usableThemes(b)) for (const [w, h, mobile] of SIZES) {
  const p = await open(b, { w, h, theme, mobile });
  for (const state of ['rest', 'neighbourhood']) {
    if (state !== 'rest') await enter(p, state);
    const res = await p.evaluate(() => window.__field.labelAudit());
    for (const r of res) {
      const bad = r.own > 36 || r.other < r.own;
      rows.push({ theme, w, state, ...r, bad });
      if (bad) fails.push(`${theme} ${w} ${state} ${r.id} own=${r.own} other=${r.other}`);
    }
    if (!JSON_OUT) console.log(`${theme} ${w} ${state}: ${res.map((r) => `${r.id}(${r.own}/${r.other}${r.lead ? 'L' : ''})`).join(' ')}`);
  }
  await p.context().close();
}
await b.close();
if (!JSON_OUT) for (const f of fails) console.log('  FAIL', f);
done(fails.length, `${rows.length} labels, ${fails.length} violations (own<=36 and other>=own)`, { fails });
