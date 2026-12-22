// NB the engine is token-level BM25 with light stemming (no prefix match) and searches only the 82 corpus sentences, so
// expectations avoid stack-only words (Deepgram, Playwright) and use inflections instead of truncated prefixes.
// 30 fresh keyword queries through the real search UI ('/' then type). Each expectation is a fact from shared/content.js:
// the named work(s) must appear in the top 3 rows. Also times keystroke -> list DOM mutation (MutationObserver on #s-list).
// Pass bar: >= 90% top-3 relevance and keystroke-to-render p95 < 10 ms.
// usage: node q30.mjs [--json] [--theme light|dark]
import { launch, open, BASE, usableThemes, pct, done, JSON_OUT } from './util.mjs';
// [query, [acceptable works], why]
const Q = [
  ['Amazon', ['OpenSight'], 'omega-3 search on Amazon'],
  ['containerizing', ['Wildfire'], 'inflection of Containerized (Kubernetes and Helm)'],
  ['microcystin', ['Algae Bloom'], 'lab-measured labels'],
  ['turbulence', ['CoMSAIL Lab'], '3D diffusion turbulence'],
  ['Slurm', ['CoMSAIL Lab'], 'NERSC via Slurm'],
  ['Databricks', ['VT NLP Lab'], 'production pipelines'],
  ['HDBSCAN', ['VT NLP Lab'], 'unsupervised themes'],
  ['37,976', ['STEM+C Grant'], 'students reached'],
  ['legislation', ['STEM+C Grant'], 'permanent Virginia legislation'],
  ['Breakfast with Robots', ['VSAS'], 'hosted event'],
  ['Chalk', ['Seren[ad]e'], 'context layer'],
  ['HackHarvard', ['Seren[ad]e'], 'where it was built'],
  ['Droid loop', ['Seren[ad]e'], 'owned slice'],
  ['magic-link', ['Stealth EdTech'], 'authentication'],
  ['OneDrive', ['Stealth EdTech'], 'Microsoft Graph/OneDrive'],
  ['Hugging Face', ['Nomic AI'], 'Transformers'],
  ['ETL', ['Nomic AI'], 'pipelines'],
  ['250,000', ['Nomic AI'], 'monthly active users'],
  ['proof of concept', ['OpenSight'], 'Android is a proof of concept'],
  ['Blind Institute', ['OpenSight'], 'problem validation'],
  ['MODIS', ['Algae Bloom', 'Wildfire'], 'both use MODIS'],
  ['chance level', ['Algae Bloom'], 'holdout 0.512'],
  ['student founders', ['Armada'], 'YC-backed community'],
  ['professional services', ['Rebase Labs'], 'AI spend intelligence'],
  ['FLL', ['STEM+C Grant'], 'FLL teams increase'],
  ['omega-3', ['OpenSight'], 'supplement search'],
  ['stitching', ['CoMSAIL Lab'], '64 cubed chunks'],
  ['attendance', ['VSAS'], '40 to 88'],
  ['ground truth', ['VT NLP Lab'], 'no baseline no ground truth'],
  ['recommendations', ['VT NLP Lab'], 'plural of recommendation pipeline'],
];
const b = await launch();
const themes = await usableThemes(b);
const rowsOut = [], lat = [];
let hits = 0, total = 0;
for (const theme of themes) {
  const p = await open(b, { theme });
  await p.evaluate(() => {
    window.__lat = [];
    let t0 = 0;
    addEventListener('input', () => { t0 = performance.now(); }, true);
    new MutationObserver(() => { if (t0) { window.__lat.push(performance.now() - t0); t0 = 0; } }).observe(document.querySelector('#s-list') || document.body, { childList: true, subtree: true });
  }).catch(() => {});
  for (const [q, want, why] of Q) {
    await p.keyboard.press('/');
    await p.waitForSelector('#s-q', { state: 'visible', timeout: 3000 }).catch(() => {});
    // the list exists only after the search is created: (re)attach the observer if the first one missed it
    await p.evaluate(() => { if (!window.__obs) { window.__obs = true; let t0 = 0; const l = document.querySelector('#s-list'); if (l) { window.__lat = []; addEventListener('input', () => { t0 = performance.now(); }, true); new MutationObserver(() => { if (t0) { window.__lat.push(performance.now() - t0); t0 = 0; } }).observe(l, { childList: true, subtree: true }); } } });
    await p.keyboard.type(q, { delay: 35 });
    await p.waitForTimeout(220);
    const top = await p.evaluate(() => [...document.querySelectorAll('#s-list [role="option"]')].slice(0, 3).map((li) => li.querySelector('.s-work')?.textContent?.trim() ?? ''));
    const ok = top.some((t) => want.includes(t));
    total++; hits += ok;
    rowsOut.push({ theme, q, want, top, ok, why });
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(120);
  }
  lat.push(...await p.evaluate(() => window.__lat || []));
  if (p.errs.length) console.log(`page errors (${theme}): ${p.errs.join(' ; ')}`);
  await p.context().close();
}
await b.close();
const rel = total ? (100 * hits) / total : 0;
const p50 = pct(lat, 0.5), p95 = pct(lat, 0.95), mx = Math.max(...lat, 0);
if (!JSON_OUT) {
  for (const r of rowsOut) if (!r.ok) console.log(`MISS ${r.theme} "${r.q}" wanted ${r.want.join('|')} got [${r.top.join(' ; ')}] (${r.why})`);
  console.log(`relevance ${hits}/${total} = ${rel.toFixed(1)}%  keystroke->render ms: n=${lat.length} p50=${p50.toFixed(2)} p95=${p95.toFixed(2)} max=${mx.toFixed(2)}`);
}
done(rel < 90 || !(p95 < 10), `${BASE} q30: top-3 relevance ${rel.toFixed(1)}% (bar 90), p50 ${p50.toFixed(2)}ms p95 ${p95.toFixed(2)}ms (bar <10)`, { rows: rowsOut, lat: { n: lat.length, p50, p95, max: mx } });
