// Structured Evidence Dossier renderers and interactive proof modules for Nearest Neighbors 2.0.
// Every fact, date, figure, and link comes from ../shared/content.js.
import * as C from '../shared/content.js';
import { groupTextColor } from './engine.js';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const MARKS_SVG = {
  circle: '<circle cx="0" cy="0" r="4.2" fill="currentColor"/>',
  ring: '<circle cx="0" cy="0" r="3.8" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  triangle: '<path d="M0-4.8 4.4 3.2h-8.8z" fill="currentColor"/>',
  'tri-down': '<path d="M0 4.8 4.4-3.2h-8.8z" fill="currentColor"/>',
  square: '<rect x="-3.5" y="-3.5" width="7" height="7" fill="currentColor"/>',
  diamond: '<path d="M0-4.8 4.8 0 0 4.8-4.8 0z" fill="currentColor"/>',
  hex: '<path d="M4.2-2.4v4.8L0 4.8l-4.2-2.4v-4.8L0-4.8z" fill="currentColor"/>',
  star: '<path d="m0-4.8 1.4 2.9 3.2.4-2.3 2.2.6 3.2L0 2.4l-2.9 1.5.6-3.2-2.3-2.2 3.2-.4z" fill="currentColor"/>',
  plus: '<path d="M0-4.4v8.8M-4.4 0h8.8" stroke="currentColor" stroke-width="1.9"/>',
  cross: '<path d="m-3.2-3.2 6.4 6.4m0-6.4-6.4 6.4" stroke="currentColor" stroke-width="1.9"/>',
};

export function groupChipHtml(g, GROUPS) {
  const G = GROUPS[g];
  if (!G) return '';
  const ink = groupTextColor(g);
  return `<span class="group-chip" style="--c:${ink};--dot:${G.color}"><svg class="chip-mark" viewBox="-6 -6 12 12" aria-hidden="true">${MARKS_SVG[G.mark] ?? MARKS_SVG.circle}</svg>${esc(G.name)}</span>`;
}

export function sentenceRowHtml(p, GROUPS, { score = null, active = false, navIndex = -1 } = {}) {
  const scHtml =
    typeof score === 'number'
      ? `<span class="score-pill mono" title="Similarity score">${score.toFixed(2)}</span>`
      : '';
  const navAttr = navIndex >= 0 ? `data-nav-idx="${navIndex}"` : '';
  return `
    <button type="button" class="sentence-row${active ? ' is-active' : ''}" data-select-point="${p.i}" ${navAttr}>
      <span class="sentence-row-top">
        ${groupChipHtml(p.g, GROUPS)}
        ${scHtml}
      </span>
      <span class="sentence-row-text">${esc(p.text)}</span>
    </button>
  `;
}

function renderOpenSightProof(container, state) {
  const proj = C.projects.find((p) => p.id === 'opensight');
  const stageIdx = state.osStage ?? 1;
  const stages = proj.pipelineDetail;

  container.innerHTML = `
    <div class="proof-card">
      <div class="proof-head">
        <h3>Pipeline trace and task validation</h3>
        <span class="mono proof-tag">4 stages · 5 reasoning steps</span>
      </div>
      <div class="stage-strip" role="tablist" aria-label="OpenSight pipeline stages">
        ${stages
          .map(
            (st, idx) => `
          <button type="button" role="tab" class="stage-btn" data-os-stage="${idx}" aria-selected="${idx === stageIdx}">
            <span class="mono stage-num">0${idx + 1}</span>
            <span>${esc(st.stage)}</span>
          </button>`
          )
          .join('')}
      </div>
      <div class="stage-detail" role="tabpanel">
        <p class="stage-tech">${esc(stages[stageIdx].tech)}</p>
        ${
          stageIdx === 1
            ? `<ol class="reasoning-steps">${proj.reasoningSteps.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>`
            : ''
        }
      </div>
      <div class="proof-bars">
        <div class="bar-row">
          <span class="bar-label">NVDA screen reader (first try)</span>
          <div class="bar-track"><span class="bar-fill is-muted" style="width:100%"></span></div>
          <span class="mono bar-val">~10 min</span>
        </div>
        <div class="bar-row">
          <span class="bar-label">OpenSight multi-agent execution</span>
          <div class="bar-track"><span class="bar-fill is-accent" style="width:10%;--accent:#2B59C3"></span></div>
          <span class="mono bar-val">&lt; 60 s</span>
        </div>
      </div>
      <p class="proof-note">All 20 participants completed the four-step Amazon task without help in simulated testing. Structured trials with blind and low-vision participants are next.</p>
    </div>
  `;
}

function renderAlgaeProof(container, state) {
  const split = state.algaeSplit ?? 'holdout';
  const splits = {
    insample: {
      label: 'In-sample 5-fold CV',
      score: '0.761',
      verdict: 'Inflated',
      detail: 'Folds shared stations within the same states, so the model memorized which lakes tend to bloom.',
    },
    transfer: {
      label: 'Cross-state transfer',
      score: '0.58–0.64',
      verdict: 'Honest transferable signal',
      detail: 'Modest signal above chance across states. No modeling change moved it beyond this band.',
    },
    holdout: {
      label: 'Untouched MI + MO holdout',
      score: '0.512',
      verdict: 'Chance level (95% CI [0.445, 0.587])',
      detail: 'Scored once on two states the model never saw. MODIS 500 m pixels mix land and water over small lakes.',
    },
  };

  const pos = (v) => (((v - 0.4) / (0.82 - 0.4)) * 100).toFixed(2);
  const cur = splits[split];

  container.innerHTML = `
    <div class="proof-card">
      <div class="proof-head">
        <h3>Leakage-audited ROC-AUC splits</h3>
        <span class="mono proof-tag">3 evaluation regimes</span>
      </div>
      <div class="seg-group" role="group" aria-label="Evaluation split">
        <button type="button" data-algae-split="insample" aria-pressed="${split === 'insample'}">In-sample (0.761)</button>
        <button type="button" data-algae-split="transfer" aria-pressed="${split === 'transfer'}">Cross-state (0.58–0.64)</button>
        <button type="button" data-algae-split="holdout" aria-pressed="${split === 'holdout'}">Unseen states (0.512)</button>
      </div>
      <div class="auc-chart" aria-label="ROC-AUC comparison chart from 0.40 to 0.82">
        <div class="auc-chance-line" style="left:${pos(0.5)}%">
          <span class="mono">0.50 chance</span>
        </div>
        <div class="auc-track ${split === 'insample' ? 'is-selected' : ''}">
          <span class="auc-name">In-sample CV</span>
          <div class="auc-rail">
            <span class="auc-point is-warn" style="left:${pos(0.761)}%" title="0.761 in-sample"></span>
          </div>
          <span class="mono auc-num">0.761</span>
        </div>
        <div class="auc-track ${split === 'transfer' ? 'is-selected' : ''}">
          <span class="auc-name">Cross-state</span>
          <div class="auc-rail">
            <span class="auc-band" style="left:${pos(0.58)}%;width:${(pos(0.64) - pos(0.58)).toFixed(2)}%"></span>
          </div>
          <span class="mono auc-num">0.58–0.64</span>
        </div>
        <div class="auc-track ${split === 'holdout' ? 'is-selected' : ''}">
          <span class="auc-name">Unseen states</span>
          <div class="auc-rail">
            <span class="auc-ci" style="left:${pos(0.445)}%;width:${(pos(0.587) - pos(0.445)).toFixed(2)}%"></span>
            <span class="auc-point is-ink" style="left:${pos(0.512)}%"></span>
          </div>
          <span class="mono auc-num">0.512</span>
        </div>
        <div class="auc-axis mono">
          <span>0.40</span><span>0.50</span><span>0.60</span><span>0.70</span><span>0.80</span>
        </div>
      </div>
      <div class="split-explain">
        <p><strong>${esc(cur.label)}: ${esc(cur.score)}</strong> · ${esc(cur.verdict)}</p>
        <p class="proof-note">${esc(cur.detail)} 81% of bloom events in this dataset occur on waterbodies NOAA's CyAN product cannot resolve.</p>
      </div>
    </div>
  `;
}

function renderVtNlpProof(container, state, engine) {
  const mode = state.vtMode ?? 'em';
  const kw = engine.rankDemo('kw');
  const em = engine.rankDemo('em');
  const active = mode === 'kw' ? kw : em;
  const top5 = active.order.slice(0, 5);

  container.innerHTML = `
    <div class="proof-card">
      <div class="proof-head">
        <h3>Keyword (BM25) vs Embedding (Cosine) AP</h3>
        <span class="mono proof-tag">Live on 82 sentences</span>
      </div>
      <p class="proof-note">Query: "${esc(engine.PRE.mapdemo.q)}" · ${kw.relevantCount} relevant OpenSight sentences judged.</p>
      <div class="seg-group" role="group" aria-label="Ranking method">
        <button type="button" data-vt-mode="kw" aria-pressed="${mode === 'kw'}">Keyword BM25 (AP ${kw.ap.toFixed(2)})</button>
        <button type="button" data-vt-mode="em" aria-pressed="${mode === 'em'}">Embedding Cosine (AP ${em.ap.toFixed(2)})</button>
      </div>
      <ol class="mini-rank-list">
        ${top5
          .map((idx) => {
            const p = engine.P[idx];
            const rel = engine.mapdemoRelevant(p);
            return `
              <li>
                <span class="rel-dot ${rel ? 'is-rel' : ''}" title="${rel ? 'Judged relevant' : 'Not in target set'}"></span>
                <span class="mini-rank-text">${esc(p.short)}</span>
                <span class="mono mini-rank-sc">${active.sc[idx].toFixed(2)}</span>
              </li>`;
          })
          .join('')}
      </ol>
      <p class="proof-note">Measured on this page's sentences (${active.ms < 0.1 ? 'under 0.1' : active.ms.toFixed(2)} ms) to illustrate Average Precision. Virginia Tech lab result: 40%+ MAP gain serving 45,000 users.</p>
    </div>
  `;
}

function renderEdtechProof(container, state, engine) {
  const localMs = state.edtechMeasureMs ?? engine.cosine(engine.PV.experience).ms;
  const localLabel = localMs < 0.1 ? '< 0.1 ms' : `${localMs.toFixed(2)} ms`;
  const localPct = Math.max(0.8, (Math.min(localMs, 900) / 900) * 100);

  container.innerHTML = `
    <div class="proof-card">
      <div class="proof-head">
        <h3>Pipeline latency comparison</h3>
        <button type="button" class="inline-action-btn" data-edtech-bench="1">Re-measure local query</button>
      </div>
      <div class="proof-bars">
        <div class="bar-row">
          <span class="bar-label">Stealth EdTech before</span>
          <div class="bar-track"><span class="bar-fill is-muted" style="width:100%"></span></div>
          <span class="mono bar-val">900 ms</span>
        </div>
        <div class="bar-row">
          <span class="bar-label">Stealth EdTech after</span>
          <div class="bar-track"><span class="bar-fill is-accent" style="width:55.5%;--accent:#7A4FB5"></span></div>
          <span class="mono bar-val">500 ms</span>
        </div>
        <div class="bar-row">
          <span class="bar-label">This page 82-vec cosine</span>
          <div class="bar-track"><span class="bar-fill is-ink" style="width:${localPct.toFixed(2)}%"></span></div>
          <span class="mono bar-val">${localLabel}</span>
        </div>
      </div>
      <p class="proof-note">The bottom bar is measured live in your browser across 82 normalized 384-dimensional vectors, shown for scale beside the production backend pipeline.</p>
    </div>
  `;
}

function renderComsailProof(container) {
  container.innerHTML = `
    <div class="proof-card">
      <div class="proof-head">
        <h3>64³ chunk stitching seam error</h3>
        <span class="mono proof-tag">64 test volumes · 20+ Slurm runs</span>
      </div>
      <div class="proof-bars">
        <div class="bar-row">
          <span class="bar-label">Unstitched baseline seam</span>
          <div class="bar-track"><span class="bar-fill is-warn" style="width:100%"></span></div>
          <span class="mono bar-val">74x</span>
        </div>
        <div class="bar-row">
          <span class="bar-label">3D diffusion stitched</span>
          <div class="bar-track"><span class="bar-fill is-accent" style="width:3.2%;--accent:#7A4FB5"></span></div>
          <span class="mono bar-val">1.07x</span>
        </div>
        <div class="bar-row">
          <span class="bar-label">Real turbulence reference</span>
          <div class="bar-track"><span class="bar-fill is-ink" style="width:2.8%"></span></div>
          <span class="mono bar-val">1.00x</span>
        </div>
      </div>
      <p class="proof-note">Validated with 3 physics-based accuracy tests on NERSC. An alternative seam-free training method removes seams completely but costs ~15% accuracy at large scale.</p>
    </div>
  `;
}

function renderNeighborsBlock(neighbors, engine, state, { allowCrossToggle = true } = {}) {
  if (!neighbors.length) return '';
  return `
    <section class="neighbors-section" aria-label="Top semantic neighbors">
      <div class="section-subhead">
        <h3>Top ${neighbors.length} semantic neighbors</h3>
        ${
          allowCrossToggle
            ? `<div class="mini-toggle" role="group" aria-label="Neighbor scope">
                <button type="button" data-nn-scope="all" aria-pressed="${!state.nnCrossOnly}">All</button>
                <button type="button" data-nn-scope="cross" aria-pressed="${!!state.nnCrossOnly}">Cross-group</button>
              </div>`
            : `<span class="mono muted-note">across other projects and roles</span>`
        }
      </div>
      <div class="sentence-list">
        ${neighbors
          .map((n, idx) =>
            sentenceRowHtml(engine.P[n.index], engine.GROUPS, {
              score: n.score,
              navIndex: idx,
            })
          )
          .join('')}
      </div>
    </section>
  `;
}

export function renderDossier(container, state, engine) {
  const { P, GROUPS } = engine;

  // 1. Selected Point Inspection Card
  if (state.selectedPoint >= 0) {
    const p = P[state.selectedPoint];
    const neighbors = engine.nearestToPoint(p.i, 5, { crossGroup: !!state.nnCrossOnly });
    const contextBtn = p.proj
      ? `<button type="button" class="secondary-btn" data-open-project="${esc(p.proj)}">Open ${esc(GROUPS[p.proj]?.name ?? p.proj)} evidence card</button>`
      : p.exp
      ? `<button type="button" class="secondary-btn" data-open-exp="${esc(p.exp)}">Open role evidence card</button>`
      : '';

    container.innerHTML = `
      <div class="dossier-stack">
        <article class="evidence-card">
          <div class="card-meta-row">
            ${groupChipHtml(p.g, GROUPS)}
            <button type="button" class="ghost-btn" data-clear-focus="1">Back <kbd>Esc</kbd></button>
          </div>
          <p class="focus-sentence">${esc(p.text)}</p>
          <div class="card-actions">
            ${contextBtn}
            ${
              p.href
                ? `<a class="primary-link" href="${esc(p.href)}"${p.href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>Open external link</a>`
                : ''
            }
          </div>
        </article>
        ${renderNeighborsBlock(neighbors, engine, state, { allowCrossToggle: true })}
      </div>
    `;
    return;
  }

  // 2. Selected Project Evidence Card
  if (state.selectedProject) {
    const proj = C.projects.find((x) => x.id === state.selectedProject);
    const cp = C.copy.projects?.[proj.id] ?? {};
    const members = P.filter((p) => p.proj === proj.id);
    const mean = engine.meanVector(members.map((m) => m.i));
    const neighbors = mean ? engine.nearestToVector(mean, 5, { excludeFn: (x) => x.proj === proj.id }) : [];

    container.innerHTML = `
      <div class="dossier-stack">
        <article class="evidence-card">
          <div class="card-meta-row">
            ${groupChipHtml(proj.id, GROUPS)}
            <span class="mono muted-note">${esc(proj.dates ?? proj.tag ?? '')}</span>
            <button type="button" class="ghost-btn" data-clear-focus="1">Back <kbd>Esc</kbd></button>
          </div>
          <h2 class="card-title">${esc(proj.name)}</h2>
          <p class="card-lead">${esc(proj.oneLine)}</p>
          ${proj.why ? `<p class="card-why">${esc(proj.why)}</p>` : ''}
          <div id="proof-slot"></div>
          <ul class="fact-list">
            ${proj.facts.map((f) => `<li>${esc(f)}</li>`).join('')}
          </ul>
          ${cp.status ? `<p class="status-note">Status: ${esc(cp.status)}</p>` : ''}
          <div class="pill-cloud" aria-label="Stack">
            ${(proj.stack ?? []).map((s) => `<span class="tech-pill">${esc(s)}</span>`).join('')}
          </div>
          <div class="card-actions">
            ${proj.links?.repo ? `<a class="primary-link" href="${esc(proj.links.repo)}" target="_blank" rel="noopener">Read code on GitHub</a>` : ''}
            ${proj.links?.demo ? `<a class="secondary-link" href="${esc(proj.links.demo)}" target="_blank" rel="noopener">Watch demo video</a>` : ''}
          </div>
        </article>
        ${renderNeighborsBlock(neighbors, engine, state, { allowCrossToggle: false })}
        <section class="sentences-section">
          <div class="section-subhead">
            <h3>Sentences on the map (${members.length})</h3>
          </div>
          <div class="sentence-list">
            ${members.map((m) => sentenceRowHtml(m, GROUPS)).join('')}
          </div>
        </section>
      </div>
    `;

    const slot = container.querySelector('#proof-slot');
    if (proj.id === 'opensight') renderOpenSightProof(slot, state);
    if (proj.id === 'algae') renderAlgaeProof(slot, state);
    return;
  }

  // 3. Selected Experience Role Evidence Card
  if (state.selectedExp) {
    const exp = C.experience.find((x) => x.id === state.selectedExp);
    const members = P.filter((p) => p.exp === exp.id);
    const mean = engine.meanVector(members.map((m) => m.i));
    const neighbors = mean ? engine.nearestToVector(mean, 5, { excludeFn: (x) => x.exp === exp.id }) : [];
    const bullets = exp.bullets ?? (exp.text ? [exp.text] : []);

    container.innerHTML = `
      <div class="dossier-stack">
        <article class="evidence-card">
          <div class="card-meta-row">
            ${groupChipHtml('work', GROUPS)}
            <span class="mono muted-note">${esc(exp.dates)}${exp.location ? ` · ${esc(exp.location)}` : ''}</span>
            <button type="button" class="ghost-btn" data-clear-focus="1">Back <kbd>Esc</kbd></button>
          </div>
          <h2 class="card-title">${esc(exp.role)}</h2>
          <p class="card-org">${esc(exp.org)}${exp.orgNote ? ` · ${esc(exp.orgNote)}` : ''}</p>
          <div id="proof-slot"></div>
          <ul class="fact-list">
            ${bullets.map((b) => `<li>${esc(b)}</li>`).join('')}
          </ul>
          ${
            exp.earlier
              ? `<div class="earlier-role">
                  <p class="earlier-head"><strong>${esc(exp.earlier.role)}</strong> · <span class="mono">${esc(exp.earlier.dates)}</span></p>
                  <ul class="fact-list">${(exp.earlierBullets ?? []).map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
                </div>`
              : ''
          }
          ${exp.note ? `<p class="status-note">${esc(exp.note)}</p>` : ''}
        </article>
        ${renderNeighborsBlock(neighbors, engine, state, { allowCrossToggle: false })}
        <section class="sentences-section">
          <div class="section-subhead">
            <h3>Sentences on the map (${members.length})</h3>
          </div>
          <div class="sentence-list">
            ${members.map((m) => sentenceRowHtml(m, GROUPS)).join('')}
          </div>
        </section>
      </div>
    `;

    const slot = container.querySelector('#proof-slot');
    if (exp.id === 'vt-nlp') renderVtNlpProof(slot, state, engine);
    if (exp.id === 'stealth-edtech') renderEdtechProof(slot, state, engine);
    if (exp.id === 'comsail') renderComsailProof(slot);
    return;
  }

  // 4. Cluster Filter View (from clicking a cluster pill on the map)
  if (state.selectedCluster) {
    const g = state.selectedCluster;
    const members = P.filter((p) => p.g === g);
    const mean = engine.meanVector(members.map((m) => m.i));
    const neighbors = mean ? engine.nearestToVector(mean, 5, { excludeFn: (x) => x.g === g }) : [];

    container.innerHTML = `
      <div class="dossier-stack">
        <article class="evidence-card">
          <div class="card-meta-row">
            ${groupChipHtml(g, GROUPS)}
            <span class="mono muted-note">${members.length} sentences</span>
            <button type="button" class="ghost-btn" data-clear-focus="1">Back <kbd>Esc</kbd></button>
          </div>
          <h2 class="card-title">${esc(GROUPS[g].name)}</h2>
          <p class="card-lead">Every sentence in this cluster, paired with its 5 nearest semantic neighbors in other sections.</p>
          <div class="sentence-list">
            ${members.map((m, idx) => sentenceRowHtml(m, GROUPS, { navIndex: idx })).join('')}
          </div>
        </article>
        ${renderNeighborsBlock(neighbors, engine, state, { allowCrossToggle: false })}
      </div>
    `;
    return;
  }

  // 5. Active Search Query View (Progressive Disclosure, zero 0.00 flood)
  if (state.queryResult) {
    const qr = state.queryResult;
    const { query, kind, strong, rest, ms, embedMs, hits } = qr;
    const showRest = !!state.showLowScores;

    if (kind === 'kw' && hits === 0) {
      container.innerHTML = `
        <div class="dossier-stack">
          <article class="evidence-card">
            <h2 class="card-title">No keyword matches for "${esc(query)}"</h2>
            <p class="card-lead">Nothing I've written shares a word with "${esc(query)}". Try OpenSight, latency, or résumé, or rank by meaning with the 23 MB on-device model.</p>
            <div class="card-actions">
              <button type="button" class="primary-btn" data-load-model="1">Rank "${esc(query)}" by meaning</button>
              <button type="button" class="secondary-btn" data-clear-search="1">Clear search</button>
            </div>
          </article>
        </div>
      `;
      return;
    }

    // Group strong matches cleanly by group label for calm scannability
    const groupsMap = new Map();
    strong.forEach((item, rankIdx) => {
      const p = P[item.index];
      if (!groupsMap.has(p.g)) groupsMap.set(p.g, []);
      groupsMap.get(p.g).push({ ...item, rankIdx });
    });

    const timingNote =
      kind === 'text'
        ? `Embedded in ${embedMs.toFixed(1)} ms · ranked in ${ms < 0.1 ? 'under 0.1' : ms.toFixed(2)} ms`
        : `Keyword BM25 · ranked in ${ms < 0.1 ? 'under 0.1' : ms.toFixed(2)} ms`;

    container.innerHTML = `
      <div class="dossier-stack">
        <div class="results-header">
          <div>
            <h2 class="results-title">${strong.length} strong match${strong.length === 1 ? '' : 'es'}</h2>
            <p class="mono results-meta">${timingNote}</p>
          </div>
          ${
            kind === 'kw' && !engine.hasModel()
              ? `<button type="button" class="secondary-btn" data-load-model="1">Rank by meaning (23 MB)</button>`
              : ''
          }
        </div>

        ${[...groupsMap.entries()]
          .map(
            ([g, items]) => `
            <section class="result-group">
              <div class="result-group-head">
                ${groupChipHtml(g, GROUPS)}
                <span class="mono muted-note">${items.length} match${items.length === 1 ? '' : 'es'}</span>
              </div>
              <div class="sentence-list">
                ${items
                  .map((it) =>
                    sentenceRowHtml(P[it.index], GROUPS, {
                      score: it.score,
                      navIndex: it.rankIdx,
                    })
                  )
                  .join('')}
              </div>
            </section>`
          )
          .join('')}

        ${
          rest.length
            ? `<div class="progressive-footer">
                <button type="button" class="disclosure-btn" data-toggle-rest="1" aria-expanded="${showRest}">
                  ${showRest ? `Hide ${rest.length} lower-scoring sentences` : `Show ${rest.length} lower-scoring sentences`}
                </button>
                ${
                  showRest
                    ? `<div class="sentence-list is-muted-list">
                        ${rest
                          .map((it, k) =>
                            sentenceRowHtml(P[it.index], GROUPS, {
                              score: it.score,
                              navIndex: strong.length + k,
                            })
                          )
                          .join('')}
                      </div>`
                    : ''
                }
              </div>`
            : ''
        }
      </div>
    `;
    return;
  }

  // 6. Primary Tab Views (Overview, Projects, Experience, Numbers, Résumé, Contact)
  switch (state.tab) {
    case 'projects': {
      container.innerHTML = `
        <div class="dossier-stack">
          <div class="tab-intro">
            <h2>Projects</h2>
            <p>Four builds across voice agents, geospatial ML, and audio synthesis. Select any card to open its evidence trace and semantic neighbors.</p>
          </div>
          ${C.projects
            .map((p) => {
              const tagHtml = p.tag ? `<span class="mono tag-pill">${esc(p.tag)}</span>` : '';
              return `
                <article class="summary-card">
                  <div class="card-meta-row">
                    ${groupChipHtml(p.id, GROUPS)}
                    ${tagHtml}
                  </div>
                  <h3>${esc(p.name)}</h3>
                  <p>${esc(p.oneLine)}</p>
                  <div class="pill-cloud">
                    ${(p.stack ?? []).slice(0, 5).map((s) => `<span class="tech-pill">${esc(s)}</span>`).join('')}
                  </div>
                  <div class="card-actions">
                    <button type="button" class="primary-btn" data-open-project="${esc(p.id)}">Inspect evidence & neighbors</button>
                    ${p.links?.repo ? `<a class="secondary-link" href="${esc(p.links.repo)}" target="_blank" rel="noopener">GitHub</a>` : ''}
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `;
      break;
    }

    case 'experience': {
      container.innerHTML = `
        <div class="dossier-stack">
          <div class="tab-intro">
            <h2>Experience</h2>
            <p>Production ML pipelines, 3D scientific diffusion, and founding engineering. Select a role for its full evidence and cross-role semantic neighbors.</p>
          </div>
          ${C.experience
            .map((x) => {
              const metricHtml = x.metric
                ? `<span class="mono metric-pill">${esc(x.metric.from ? `${x.metric.from} to ${x.metric.to}` : x.metric.value)}</span>`
                : '';
              return `
                <article class="summary-card">
                  <div class="card-meta-row">
                    <span class="mono muted-note">${esc(x.dates)}</span>
                    ${metricHtml}
                  </div>
                  <h3>${esc(x.role)}</h3>
                  <p class="card-org">${esc(x.org)}${x.orgNote ? ` · ${esc(x.orgNote)}` : ''}</p>
                  <p>${esc(x.text)}</p>
                  <div class="card-actions">
                    <button type="button" class="primary-btn" data-open-exp="${esc(x.id)}">Inspect role & neighbors</button>
                  </div>
                </article>
              `;
            })
            .join('')}

          <div class="tab-intro sub-section">
            <h2>Public impact and awards</h2>
          </div>
          ${(C.leadership ?? [])
            .map(
              (l) => `
              <article class="summary-card">
                <div class="card-meta-row">
                  ${groupChipHtml('impact', GROUPS)}
                  <span class="mono muted-note">${esc(l.dates)}</span>
                </div>
                <h3>${esc(l.name)}</h3>
                <p>${esc(l.text)}</p>
              </article>
            `
            )
            .join('')}
          <article class="summary-card">
            <div class="card-meta-row">
              ${groupChipHtml('awards', GROUPS)}
              <span class="mono muted-note">${C.awards.length} awards</span>
            </div>
            <ul class="fact-list">
              ${C.awards.map((a) => `<li><strong>${esc(a.name)}</strong>: ${esc(a.text)}</li>`).join('')}
            </ul>
          </article>
        </div>
      `;
      break;
    }

    case 'numbers': {
      const refAction = (ref) => {
        if (C.projects.some((p) => p.id === ref)) return `data-open-project="${esc(ref)}"`;
        if (C.experience.some((x) => x.id === ref)) return `data-open-exp="${esc(ref)}"`;
        return `data-open-cluster="impact"`;
      };
      container.innerHTML = `
        <div class="dossier-stack">
          <div class="tab-intro">
            <h2>Measured numbers</h2>
            <p>${C.copy.numbers.length} figures directly from project evaluations, production telemetry, and public legislation. Click any row to inspect its source.</p>
          </div>
          <div class="numbers-ledger">
            ${C.copy.numbers
              .map(
                (n) => `
                <button type="button" class="number-row" ${refAction(n.ref)}>
                  <span class="mono number-fig">${esc(n.figure)}</span>
                  <span class="number-line">${esc(n.line)}</span>
                </button>`
              )
              .join('')}
          </div>
        </div>
      `;
      break;
    }

    case 'resume': {
      const edu = C.education[0];
      container.innerHTML = `
        <div class="dossier-stack">
          <div class="resume-toolbar">
            <div>
              <h2>Résumé</h2>
              <p class="muted-note">Formatted for clean 1-page printing or PDF export.</p>
            </div>
            <button type="button" class="primary-btn" id="btn-print-resume">Print or save as PDF</button>
          </div>

          <article class="resume-sheet">
            <header class="rs-head">
              <h3>${esc(C.person.name)}</h3>
              <p class="mono rs-contact">${esc(C.person.based)} · ${esc(C.contact.email)} · ${esc(C.contact.github.replace('https://', ''))}</p>
            </header>

            <section class="rs-sec">
              <h4>Education</h4>
              <div class="rs-row"><strong>${esc(edu.school)}</strong><span class="mono">${esc(edu.graduation)}</span></div>
              <p>${esc(edu.degree)}. ${esc(edu.note)}</p>
            </section>

            <section class="rs-sec">
              <h4>Experience</h4>
              ${C.experience
                .map((x) => {
                  const bullets = x.bullets ?? (x.text ? [x.text] : []);
                  return `
                    <div class="rs-item">
                      <div class="rs-row"><strong>${esc(x.role)}, ${esc(x.org)}</strong><span class="mono">${esc(x.dates)}</span></div>
                      <ul>${bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
                      ${
                        x.earlier
                          ? `<div class="rs-row rs-sub"><strong>${esc(x.earlier.role)}</strong><span class="mono">${esc(x.earlier.dates)}</span></div>
                             <ul>${(x.earlierBullets ?? []).map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
                          : ''
                      }
                    </div>
                  `;
                })
                .join('')}
            </section>

            <section class="rs-sec">
              <h4>Projects</h4>
              ${C.projects
                .map(
                  (p) => `
                  <div class="rs-item">
                    <div class="rs-row"><strong>${esc(p.name)}</strong><span class="mono">${esc(p.dates ?? p.tag ?? '')}</span></div>
                    <p>${esc(p.oneLine)}</p>
                    <ul>${p.facts.slice(0, 3).map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
                  </div>`
                )
                .join('')}
            </section>

            <section class="rs-sec">
              <h4>Public impact and awards</h4>
              <ul>
                ${(C.leadership ?? []).map((l) => `<li><strong>${esc(l.name)}</strong> (${esc(l.dates)}): ${esc(l.text)}</li>`).join('')}
                ${C.awards.filter((a) => a.id !== 'stem-c').map((a) => `<li><strong>${esc(a.name)}</strong>: ${esc(a.text)}</li>`).join('')}
              </ul>
            </section>

            <section class="rs-sec">
              <h4>Skills</h4>
              <ul class="rs-skills">
                ${Object.entries(C.stack).map(([k, v]) => `<li><strong>${esc(k)}:</strong> ${esc(v.join(', '))}</li>`).join('')}
              </ul>
            </section>
          </article>
        </div>
      `;
      break;
    }

    case 'contact': {
      container.innerHTML = `
        <div class="dossier-stack">
          <article class="evidence-card">
            <h2>Contact</h2>
            <p class="card-lead">Based in ${esc(C.person.based)}.</p>
            <div class="contact-list">
              <div class="contact-item">
                <span class="mono muted-note">Email</span>
                <div class="contact-val">
                  <a href="mailto:${esc(C.contact.email)}">${esc(C.contact.email)}</a>
                  <button type="button" class="secondary-btn" id="btn-copy-email">${esc(C.copy.site.contact.copyEmail)}</button>
                </div>
                <p class="copy-feedback" id="copy-feedback" aria-live="polite"></p>
              </div>
              <div class="contact-item">
                <span class="mono muted-note">GitHub</span>
                <a href="${esc(C.contact.github)}" target="_blank" rel="noopener">${esc(C.contact.github.replace('https://', ''))}</a>
              </div>
              <div class="contact-item">
                <span class="mono muted-note">LinkedIn</span>
                <a href="${esc(C.contact.linkedin)}" target="_blank" rel="noopener">${esc(C.contact.linkedin.replace('https://www.', ''))}</a>
              </div>
            </div>
          </article>
        </div>
      `;
      break;
    }

    default: {
      // Overview
      const edu = C.education[0];
      const featuredIds = ['opensight', 'algae'];
      const featured = featuredIds.map((id) => C.projects.find((p) => p.id === id)).filter(Boolean);
      const currentRoles = C.experience.filter((x) => x.current);

      container.innerHTML = `
        <div class="dossier-stack">
          <article class="overview-intro">
            <p class="intro-lead">${esc(C.person.summary)}</p>
            <p class="intro-method">${esc(C.copy.person.method)}</p>
            <div class="edu-strip">
              <strong>${esc(edu.school)}</strong> · ${esc(edu.degree)} · <span class="mono">${esc(edu.graduation)}</span>
            </div>
          </article>

          <section class="overview-section">
            <div class="section-subhead">
              <h3>Current work</h3>
              <button type="button" class="text-link-btn" data-go-tab="experience">All ${C.experience.length} roles</button>
            </div>
            <div class="compact-grid">
              ${currentRoles
                .map(
                  (r) => `
                  <button type="button" class="compact-card" data-open-exp="${esc(r.id)}">
                    <span class="compact-title">${esc(r.role)}</span>
                    <span class="compact-sub">${esc(r.org)}</span>
                  </button>`
                )
                .join('')}
            </div>
          </section>

          <section class="overview-section">
            <div class="section-subhead">
              <h3>Featured evidence</h3>
              <button type="button" class="text-link-btn" data-go-tab="projects">All ${C.projects.length} projects</button>
            </div>
            <div class="compact-grid">
              ${featured
                .map(
                  (p) => `
                  <button type="button" class="compact-card" data-open-project="${esc(p.id)}">
                    <span class="compact-top">${groupChipHtml(p.id, GROUPS)}<span class="mono muted-note">${esc(p.tag)}</span></span>
                    <span class="compact-sub">${esc(p.oneLine)}</span>
                  </button>`
                )
                .join('')}
            </div>
          </section>

          <section class="overview-section">
            <div class="section-subhead">
              <h3>Working on now</h3>
            </div>
            <ul class="fact-list">
              ${C.copy.person.now.items.map((item) => `<li>${esc(item)}</li>`).join('')}
            </ul>
          </section>

          <aside class="instrument-note">
            <p class="mono">Keys: / search · Up/Down walk items · Enter select · Esc reset map</p>
          </aside>
        </div>
      `;
      break;
    }
  }
}

export function buildPrintResume() {
  const row = (a, b) => `<div class="r-row"><span>${esc(a)}</span><span>${esc(b)}</span></div>`;
  const ul = (xs) => (xs?.length ? `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  const e = C.education[0];
  return `
    <h1>${esc(C.person.name)}</h1>
    <p class="r-meta">${esc(C.person.based)} · ${esc(C.contact.email)} · ${esc(C.contact.github.replace('https://', ''))} · ${esc(C.contact.linkedin.replace('https://www.', ''))}</p>
    <h2>Education</h2>
    ${row(`${e.school}, ${e.degree}`, e.graduation)}
    <p>${esc(e.note)}</p>
    <h2>Experience</h2>
    ${C.experience
      .map(
        (x) =>
          `${row(`${x.role}, ${x.org}`, x.dates)}${ul(x.bullets ?? (x.text ? [x.text] : []))}${
            x.earlier ? row(`${x.earlier.role}, ${x.org}`, x.earlier.dates) + ul(x.earlierBullets) : ''
          }`
      )
      .join('')}
    <h2>Projects</h2>
    ${C.projects.map((p) => `${row(p.name, p.dates ?? p.tag ?? '')}<p>${esc(p.oneLine)}</p>${ul(p.facts)}`).join('')}
    <h2>Public impact</h2>
    ${(C.leadership ?? []).map((l) => `${row(`${l.role}, ${l.name}`, l.dates)}<p>${esc(l.text)}</p>${ul(l.bullets)}`).join('')}
    <h2>Awards</h2>
    ${ul(C.awards.map((a) => `${a.name}. ${a.text}`))}
    <h2>Skills</h2>
    ${ul(Object.entries(C.skills).map(([k, v]) => `${k}: ${v.join(', ')}`))}
  `;
}
