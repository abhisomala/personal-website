// Semantic manifold engine: loads real 384-d MiniLM embeddings and UMAP layout from ../../nearest/embeddings.json
import { buildCorpus, GROUPS, deq, mapdemoRelevant } from '../../nearest/corpus.js';

const TF_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm';

const STOP = new Set(
  'a an and the of to in on for with from by at as is are was were be been it its this that i we my our me you what who how which or not no into than then so do does did can cannot about'.split(' ')
);

const tok = (s) =>
  (s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+(?:[.+][a-z0-9]+)*/g) ?? [])
    .filter((w) => !STOP.has(w))
    .map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w));

const unit = (v) => {
  let n = 0;
  for (let i = 0; i < v.length; i++) n += v[i] * v[i];
  n = Math.sqrt(n) || 1;
  const out = new Float32Array(v.length);
  for (let i = 0; i < v.length; i++) out[i] = v[i] / n;
  return out;
};

const dot = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};

export const THEMES = {
  latency: {
    id: 'latency',
    label: 'Latency',
    query: 'pipeline latency milliseconds speed throughput optimization',
    filter: (p) => /latency|ms|60s|10 minutes|throughput|bottleneck/i.test(p.text),
  },
  accessibility: {
    id: 'accessibility',
    label: 'Accessibility',
    query: 'blind low-vision screen reader voice assistant accessibility',
    filter: (p) => p.proj === 'opensight' || /blind|screen reader|sight|leave out/i.test(p.text),
  },
  validation: {
    id: 'validation',
    label: 'Validation',
    query: 'validation holdout cross-state ROC-AUC seam error physics accuracy',
    filter: (p) => p.proj === 'algae' || p.exp === 'comsail' || /validated|test|CI|accuracy|AUC/i.test(p.text),
  },
  production: {
    id: 'production',
    label: 'Production ML',
    query: 'production users Databricks inference ETL Cloud Run Kubernetes',
    filter: (p) => /production|users|Databricks|Kubernetes|Cloud Run|ETL/i.test(p.text),
  },
};

export async function loadSemanticSpace() {
  const E = await fetch('../../nearest/embeddings.json').then((r) => {
    if (!r.ok) throw new Error(`Failed to load embeddings (${r.status})`);
    return r.json();
  });

  const rowOf = new Map(E.ids.map((id, i) => [id, i]));
  const seenTexts = new Set();
  const points = buildCorpus().filter((p) => {
    if (!rowOf.has(p.id) || seenTexts.has(p.text)) return false;
    seenTexts.add(p.text);
    return true;
  });

  const N = points.length;
  const rawLayout = points.map((p) => E.layout[rowOf.get(p.id)]);

  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of rawLayout) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }

  points.forEach((p, i) => {
    const row = rowOf.get(p.id);
    p.i = i;
    p.row = row;
    p.vec = unit(deq(E.vectors[row]));
    p.group = GROUPS[p.g];
    const [rx, ry] = rawLayout[i];
    p.u = 0.08 + 0.84 * ((rx - x0) / (x1 - x0 || 1));
    p.v = 0.1 + 0.8 * (1 - (ry - y0) / (y1 - y0 || 1));
  });

  // Deterministic relaxation so no two markers overlap completely
  const minD = 0.036;
  for (let it = 0; it < 60; it++) {
    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        const dx = points[j].u - points[i].u;
        const dy = points[j].v - points[i].v;
        const r = Math.hypot(dx, dy);
        if (r < minD && r > 1e-6) {
          const push = (minD - r) * 0.45 / r;
          points[i].u -= dx * push;
          points[i].v -= dy * push;
          points[j].u += dx * push;
          points[j].v += dy * push;
        }
      }
    }
  }

  // Clamp back into safe margin
  for (const p of points) {
    p.u = Math.min(0.94, Math.max(0.06, p.u));
    p.v = Math.min(0.9, Math.max(0.1, p.v));
  }

  const presetVectors = Object.fromEntries(
    Object.entries(E.presets).map(([k, q]) => [k, unit(deq(q))])
  );

  // BM25 index for instant keyword + 384-D semantic centroid projection
  const docs = points.map((p) => tok(`${p.group.name} ${p.text}`));
  const avgdl = docs.reduce((s, d) => s + d.length, 0) / N;
  const df = new Map();
  docs.forEach((d) => new Set(d).forEach((w) => df.set(w, (df.get(w) ?? 0) + 1)));

  function bm25(query) {
    const qs = [...new Set(tok(query))];
    const sc = docs.map((d) =>
      qs.reduce((sum, w) => {
        const f = d.filter((x) => x === w).length;
        if (!f) return sum;
        const n = df.get(w) ?? 0;
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        return sum + (idf * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * d.length) / avgdl));
      }, 0)
    );
    const mx = Math.max(...sc) || 1;
    return { sc: sc.map((x) => x / mx), rawMax: Math.max(...sc), hits: sc.filter((x) => x > 0).length };
  }

  let neuralExtractor = null;
  let neuralLoading = false;

  async function enableNeuralEncoder(onProgress) {
    if (neuralExtractor) return true;
    if (neuralLoading) return false;
    neuralLoading = true;
    try {
      const { pipeline } = await import(TF_URL);
      neuralExtractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
        dtype: 'q8',
        progress_callback: onProgress,
      });
      neuralLoading = false;
      return true;
    } catch (err) {
      neuralLoading = false;
      throw err;
    }
  }

  async function search(query, { themeId = null } = {}) {
    const t0 = performance.now();
    const q = (query || '').trim();

    if (themeId && THEMES[themeId] && !q) {
      const th = THEMES[themeId];
      // Build real 384-d centroid from theme-matching points
      const dim = points[0].vec.length;
      const sum = new Float32Array(dim);
      let count = 0;
      for (const p of points) {
        if (th.filter(p)) {
          count++;
          for (let k = 0; k < dim; k++) sum[k] += p.vec[k];
        }
      }
      const qv = count ? unit(sum) : presetVectors.numbers;
      const scores = points.map((p) => {
        const cos = dot(qv, p.vec);
        return th.filter(p) ? Math.max(cos, 0.42) : cos;
      });
      const order = [...scores.keys()].sort((a, b) => scores[b] - scores[a]);
      return {
        mode: '384-d centroid',
        query: th.label,
        scores,
        order,
        ms: performance.now() - t0,
        hits: order.filter((i) => scores[i] > 0.28).length,
      };
    }

    if (!q) return null;

    if (neuralExtractor) {
      const out = await neuralExtractor(q, { pooling: 'mean', normalize: true });
      const qv = unit(out.data);
      const scores = points.map((p) => dot(qv, p.vec));
      const order = [...scores.keys()].sort((a, b) => scores[b] - scores[a]);
      return {
        mode: 'all-MiniLM-L6-v2',
        query: q,
        scores,
        order,
        ms: performance.now() - t0,
        hits: order.filter((i) => scores[i] > 0.24).length,
      };
    }

    // Check if query matches a precomputed preset key directly
    const lower = q.toLowerCase();
    for (const [key, vec] of Object.entries(presetVectors)) {
      if (lower === key || (key === 'algae' && lower.includes('algae')) || (key === 'opensight' && lower === 'opensight')) {
        const scores = points.map((p) => dot(vec, p.vec));
        const order = [...scores.keys()].sort((a, b) => scores[b] - scores[a]);
        return {
          mode: '384-d preset',
          query: q,
          scores,
          order,
          ms: performance.now() - t0,
          hits: order.filter((i) => scores[i] > 0.25).length,
        };
      }
    }

    // Hybrid: BM25 + 384-d semantic neighbor expansion from top keyword matches
    const kw = bm25(q);
    let scores;
    if (kw.hits > 0) {
      const topIdx = [...kw.sc.keys()].sort((a, b) => kw.sc[b] - kw.sc[a]).slice(0, 4);
      const dim = points[0].vec.length;
      const centroid = new Float32Array(dim);
      for (const idx of topIdx) {
        const w = kw.sc[idx];
        for (let k = 0; k < dim; k++) centroid[k] += points[idx].vec[k] * w;
      }
      const qv = unit(centroid);
      scores = points.map((p, i) => 0.55 * dot(qv, p.vec) + 0.45 * kw.sc[i]);
    } else {
      scores = kw.sc;
    }

    const order = [...scores.keys()].sort((a, b) => scores[b] - scores[a]);
    return {
      mode: 'BM25 + 384-d neighbors',
      query: q,
      scores,
      order,
      ms: performance.now() - t0,
      hits: kw.hits > 0 ? order.filter((i) => scores[i] > 0.22).length : 0,
    };
  }

  function neighborsOf(index, count = 4) {
    const p = points[index];
    if (!p) return [];
    const list = [];
    for (let i = 0; i < N; i++) {
      if (i === index) continue;
      list.push({ i, cos: dot(p.vec, points[i].vec) });
    }
    list.sort((a, b) => b.cos - a.cos);
    return list.slice(0, count);
  }

  // Cluster waypoints computed directly from real UMAP positions
  const waypointDefs = [
    { id: 'opensight', label: 'OpenSight', color: '#2B59C3', match: (p) => p.proj === 'opensight' },
    { id: 'wildfire', label: 'Wildfire', color: '#C2462E', match: (p) => p.proj === 'wildfire' },
    { id: 'algae', label: 'Algae Bloom', color: '#3E8E57', match: (p) => p.proj === 'algae' },
    { id: 'comsail', label: 'CoMSAIL Lab', color: '#7A4FB5', match: (p) => p.exp === 'comsail' },
    { id: 'vt-nlp', label: 'VT NLP Lab', color: '#7A4FB5', match: (p) => p.exp === 'vt-nlp' },
    { id: 'stealth-edtech', label: 'Stealth EdTech', color: '#7A4FB5', match: (p) => p.exp === 'stealth-edtech' },
    { id: 'nomic', label: 'Nomic AI', color: '#7A4FB5', match: (p) => p.exp === 'nomic' },
    { id: 'stem-c', label: 'STEM+C', color: '#A8841C', match: (p) => p.g === 'impact' },
  ];

  const waypoints = waypointDefs.map((def) => {
    const members = points.filter(def.match);
    const u = members.reduce((s, p) => s + p.u, 0) / (members.length || 1);
    const v = members.reduce((s, p) => s + p.v, 0) / (members.length || 1);
    return { ...def, u, v, count: members.length };
  });

  function computeMapBenchmark() {
    const q = 'helping people who cannot see the screen';
    const kw = bm25(q);
    const kwOrder = [...kw.sc.keys()].sort((a, b) => kw.sc[b] - kw.sc[a]);
    const qv = presetVectors.mapdemo;
    const embScores = points.map((p) => dot(qv, p.vec));
    const embOrder = [...embScores.keys()].sort((a, b) => embScores[b] - embScores[a]);

    const avgP = (order) => {
      let hits = 0;
      let sum = 0;
      const totalRel = points.filter(mapdemoRelevant).length;
      order.forEach((idx, rank) => {
        if (mapdemoRelevant(points[idx])) {
          hits++;
          sum += hits / (rank + 1);
        }
      });
      return totalRel ? sum / totalRel : 0;
    };

    return {
      query: q,
      keywordAP: avgP(kwOrder),
      embeddingAP: avgP(embOrder),
      keywordTop: kwOrder.slice(0, 4).map((i) => ({ point: points[i], score: kw.sc[i], rel: mapdemoRelevant(points[i]) })),
      embeddingTop: embOrder.slice(0, 4).map((i) => ({ point: points[i], score: embScores[i], rel: mapdemoRelevant(points[i]) })),
    };
  }

  return {
    points,
    waypoints,
    presetVectors,
    search,
    neighborsOf,
    enableNeuralEncoder,
    isNeuralReady: () => Boolean(neuralExtractor),
    computeMapBenchmark,
  };
}
