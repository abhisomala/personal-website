// Rebuilds embeddings.json from ../shared/content.js. Run it again whenever content.js changes.
//   cd prototypes/nearest && npm i --no-save @huggingface/transformers@4.3.2 umap-js@1.4.0 && node build-embeddings.mjs
// (or keep the two packages elsewhere and point NN_DEPS at that folder: NN_DEPS=/path/to/dir node build-embeddings.mjs)
// Output: corpus vectors (all-MiniLM-L6-v2, q8, mean pooled, unit length) stored as int8 with a per-row scale,
// preset query vectors, and the seeded UMAP layout the page shows when motion is reduced.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { buildCorpus, PRESETS, deq, mulberry32, UMAP_PARAMS, DEDUPE } from './corpus.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(process.env.NN_DEPS ? path.join(path.resolve(process.env.NN_DEPS), 'noop.js') : import.meta.url);
const load = (name) => import(pathToFileURL(req.resolve(name)).href);
const { pipeline } = await load('@huggingface/transformers');
const UMAPmod = await load('umap-js');
const UMAP = UMAPmod.UMAP ?? UMAPmod.default?.UMAP;

export const MODEL = 'Xenova/all-MiniLM-L6-v2';

const embed = await pipeline('feature-extraction', MODEL, { dtype: 'q8' });
const vec = async (texts) => (await embed(texts, { pooling: 'mean', normalize: true })).tolist();
const norm = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

// Candidates in priority order. Drop any whose vector nearly repeats one already kept.
const cands = buildCorpus();
// Duplicates are judged on the bare sentence. The stored vector embeds the sentence with its section title.
const TV = await vec(cands.map((p) => p.text));
const CV = await vec(cands.map((p) => p.embed));
const pts = [], V = [], kept = [];
cands.forEach((p, i) => {
  const j = kept.findIndex((k) => dot(TV[k], TV[i]) > DEDUPE);
  if (j >= 0) return console.log(`  dup  ${p.id} ~ ${pts[j].id} (${dot(TV[kept[j]], TV[i]).toFixed(3)})`);
  pts.push(p); V.push(CV[i]); kept.push(i);
});

const presets = {};
for (const pr of PRESETS) {
  const [qv] = await vec([pr.q]);
  const picks = pts.map((p, i) => (pr.pick(p) ? V[i] : null)).filter(Boolean);
  const cen = picks.length ? norm(picks[0].map((_, d) => picks.reduce((s, v) => s + v[d], 0))) : qv;
  presets[pr.id] = norm(qv.map((x, d) => x + cen[d]));
  const top = pts.map((p, i) => [dot(presets[pr.id], V[i]), p.id]).sort((a, b) => b[0] - a[0]).slice(0, 6);
  console.log(`${pr.id.padEnd(11)} ${top.map(([s, id]) => `${id}(${s.toFixed(2)})`).join(' ')}`);
}

const q8 = (v) => { const s = Math.max(...v.map(Math.abs)) / 127; return { s: +s.toPrecision(6), b: Buffer.from(Int8Array.from(v, (x) => Math.round(x / s)).buffer).toString('base64') }; };
// Seeded UMAP on the same dequantized rows the page uses, so this fallback layout equals the live one.
const Q = V.map(q8);
const { seed, ...uparams } = UMAP_PARAMS;
const umap = new UMAP({ ...uparams, nComponents: 2, random: mulberry32(seed) });
const layout = umap.fit(Q.map(deq)).map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]);

const out = {
  model: MODEL, dtype: 'q8', pooling: 'mean', normalize: true, dim: V[0].length,
  built: new Date().toISOString().slice(0, 10), umap: UMAP_PARAMS,
  note: 'Vectors are int8 with a per-row scale s: value = int8 * s. Rows follow ids. Rebuild with build-embeddings.mjs.',
  ids: pts.map((p) => p.id),
  vectors: Q,
  presets: Object.fromEntries(Object.entries(presets).map(([k, v]) => [k, q8(v)])),
  layout,
};
fs.writeFileSync(path.join(here, 'embeddings.json'), JSON.stringify(out));
console.log(`${pts.length} points, dim ${out.dim}, ${(fs.statSync(path.join(here, 'embeddings.json')).size / 1024).toFixed(1)} KB`);
