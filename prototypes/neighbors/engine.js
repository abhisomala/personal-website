// Semantic retrieval engine for Nearest Neighbors 2.0.
// Reuses ../shared/content.js, ../nearest/corpus.js, and ../nearest/embeddings.json directly.
import { isDark, darkMark, darkText } from './theme.js';
import { buildCorpus, GROUPS, PRESETS, deq, mapdemoRelevant } from '../nearest/corpus.js';

const TF_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm';
export const MODEL_MB = 23;

const GROUP_TEXT_INK = {
  algae: '#2B6E41',
  serenade: '#176872',
  impact: '#7D600C',
  awards: '#7D600C',
};

export const groupTextColor = (g) => (isDark() ? darkText(g) : null) ?? GROUP_TEXT_INK[g] ?? GROUPS[g]?.ink ?? GROUPS[g]?.color ?? '#131A22';
export const groupTextVar = (g) => `var(--tx-${g})`;
export const groupMarkColor = (g) => (isDark() ? darkMark(g) : null) ?? GROUPS[g]?.color;

export const unit = (v) => {
  let n = 0;
  for (let i = 0; i < v.length; i++) n += v[i] * v[i];
  n = Math.sqrt(n) || 1;
  return Float32Array.from(v, (x) => x / n);
};

export const dot = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

export async function createEngine() {
  const E = await fetch(new URL('../nearest/embeddings.json', import.meta.url)).then((r) => {
    if (!r.ok) throw new Error(`Failed to fetch embeddings (${r.status})`);
    return r.json();
  });

  const rowOf = new Map(E.ids.map((id, i) => [id, i]));
  const seenTexts = new Set();
  const P = buildCorpus().filter((p) => {
    if (!rowOf.has(p.id) || seenTexts.has(p.text)) return false;
    seenTexts.add(p.text);
    return true;
  });

  const N = P.length;
  const RAW = P.map((p) => deq(E.vectors[rowOf.get(p.id)]));
  P.forEach((p, i) => {
    p.i = i;
    p.row = rowOf.get(p.id);
    p.v = unit(RAW[i]);
    p.G = GROUPS[p.g];
    p.textColor = groupTextColor(p.g);
  });

  const PV = Object.fromEntries(Object.entries(E.presets).map(([k, q]) => [k, unit(deq(q))]));
  const PRE = Object.fromEntries(PRESETS.map((x) => [x.id, x]));

  // BM25 keyword index
  const STOP = new Set(
    'a an and the of to in on for with from by at as is are was were be been it its this that i we my our me you what who how which or not no into than then so do does did can cannot about'.split(' ')
  );
  const tok = (s) =>
    (s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+(?:[.+][a-z0-9]+)*/g) ?? [])
      .filter((w) => !STOP.has(w))
      .map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w));

  const DOCS = P.map((p) => tok(p.text));
  const AVGDL = DOCS.reduce((s, d) => s + d.length, 0) / N;
  const DF = new Map();
  DOCS.forEach((d) => new Set(d).forEach((w) => DF.set(w, (DF.get(w) ?? 0) + 1)));

  function keyword(q) {
    const t0 = performance.now();
    const qs = [...new Set(tok(q))].map((w) => [w, 1]);
    // a word still being typed matches the words that begin with it, a little weaker than a whole word
    const last = qs.length && !/\s$/.test(q) ? qs[qs.length - 1][0] : '';
    if (last.length >= 3 && !DF.has(last)) for (const v of DF.keys()) if (v.startsWith(last)) qs.push([v, 0.7]);
    const sc = DOCS.map((d) =>
      qs.reduce((s, [w, wt]) => {
        const f = d.filter((x) => x === w).length;
        if (!f) return s;
        const idf = Math.log(1 + (N - DF.get(w) + 0.5) / (DF.get(w) + 0.5));
        return s + wt * (idf * (f * 2.2)) / (f + 1.2 * (0.25 + (0.75 * d.length) / AVGDL));
      }, 0)
    );
    const mx = Math.max(...sc) || 1;
    return {
      sc: sc.map((x) => x / mx),
      rawMax: Math.max(...sc),
      ms: performance.now() - t0,
      hits: sc.filter((x) => x > 0).length,
    };
  }

  function cosine(qv) {
    const t0 = performance.now();
    const sc = P.map((p) => dot(qv, p.v));
    return { sc, ms: performance.now() - t0 };
  }

  function meanVector(indices) {
    if (!indices.length) return null;
    const acc = new Float32Array(E.dim);
    for (const idx of indices) {
      const v = P[idx].v;
      for (let d = 0; d < E.dim; d++) acc[d] += v[d];
    }
    return unit(acc);
  }

  function sameContext(a, b) {
    if (a.proj && b.proj) return a.proj === b.proj;
    if (a.exp && b.exp) return a.exp === b.exp;
    return a.g === b.g;
  }

  function nearestToPoint(idx, k = 5, { crossGroup = false } = {}) {
    const src = P[idx];
    const items = [];
    for (let j = 0; j < N; j++) {
      if (j === idx) continue;
      if (crossGroup && sameContext(src, P[j])) continue;
      items.push({ index: j, score: dot(src.v, P[j].v) });
    }
    items.sort((a, b) => b.score - a.score);
    return items.slice(0, k);
  }

  function nearestToVector(vec, k = 5, { excludeFn = null } = {}) {
    const items = [];
    for (let j = 0; j < N; j++) {
      if (excludeFn && excludeFn(P[j])) continue;
      items.push({ index: j, score: dot(vec, P[j].v) });
    }
    items.sort((a, b) => b.score - a.score);
    return items.slice(0, k);
  }

  const avgPrecision = (order, rel) => {
    let hits = 0;
    let sum = 0;
    const R = P.filter(rel).length;
    order.forEach((i, k) => {
      if (rel(P[i])) {
        hits++;
        sum += hits / (k + 1);
      }
    });
    return R ? sum / R : 0;
  };

  function rankDemo(dm) {
    const qText = PRE.mapdemo.q;
    const r = dm === 'kw' ? keyword(qText) : cosine(PV.mapdemo);
    const order = [...r.sc.keys()].sort((a, b) => r.sc[b] - r.sc[a]);
    return {
      ...r,
      order,
      ap: avgPrecision(order, mapdemoRelevant),
      relevantCount: P.filter(mapdemoRelevant).length,
    };
  }

  let model = null;
  let modelLoading = null;
  let failures = 0; // browsers remember a failed import by URL, so a retry asks under a new one

  function loadModel(onProgress) {
    if (model) return Promise.resolve(model);
    if (modelLoading) return modelLoading;
    const files = {};
    onProgress?.({ stage: 'start', loaded: 0, total: MODEL_MB * 1e6 });
    modelLoading = import(failures ? `${TF_URL}?retry=${failures}` : TF_URL)
      .then(async (T) => {
        T.env.allowLocalModels = false;
        model = await T.pipeline('feature-extraction', E.model, {
          dtype: 'q8',
          device: 'wasm',
          progress_callback: (e) => {
            if (e.status === 'progress' && e.total) {
              files[e.file] = [e.loaded, e.total];
              const loaded = Object.values(files).reduce((s, f) => s + f[0], 0);
              const total = Object.values(files).reduce((s, f) => s + f[1], 0);
              onProgress?.({ stage: 'progress', loaded, total });
            }
          },
        });
        onProgress?.({ stage: 'ready' });
        return model;
      })
      .catch((err) => {
        modelLoading = null;
        failures++;
        throw err;
      });
    return modelLoading;
  }

  async function embedText(text) {
    if (!model) throw new Error('Model not loaded');
    const t0 = performance.now();
    const out = await model(text, { pooling: 'mean', normalize: true });
    const embedMs = performance.now() - t0;
    const qv = unit(Array.from(out.data));
    const r = cosine(qv);
    return { qv, embedMs, ...r };
  }

  return {
    E,
    P,
    N,
    PV,
    PRE,
    GROUPS,
    hasModel: () => !!model,
    isModelLoading: () => !!modelLoading && !model,
    keyword,
    cosine,
    meanVector,
    nearestToPoint,
    nearestToVector,
    rankDemo,
    loadModel,
    embedText,
    mapdemoRelevant,
  };
}
