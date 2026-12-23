// Fig. 2: one print figure per work that has a measurement. Ported from nearest-2/evidence.js, set as type on rules.
import * as C from '../shared/content.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// A caption says what was measured, then, on its own line, the limit of that measurement.
const lim = (t) => `<span class="lim"><i>Limit.</i> ${t}</span>`;
const fig = (body, cap, cls = '') => `<figure class="proof${cls}">${body}<figcaption><b>Fig. 2</b> ${cap}</figcaption></figure>`;
const bar = (label, value, pct, extra = '') =>
  `<div class="bar${extra}"><span class="bar-label">${label}</span><span class="bar-val">${value}</span><span class="bar-track" aria-hidden="true"><i style="width:${pct}%"></i></span></div>`;

function opensight() {
  const p = C.projects.find((x) => x.id === 'opensight');
  return fig(
    `<ol class="trace">${p.pipelineDetail.map((s, i) => `<li tabindex="0" style="--i:${i}"><h3>${esc(s.stage)}</h3><p>${esc(s.tech)}</p></li>`).join('')}</ol>
<div class="bars">
${bar('With a screen reader', '<small>about</small> 10 <small>min</small>', 100, '" data-ev="opensight.fact.2')}
${bar('With OpenSight', '<small>under</small> 60 <small>s</small>', 10, ' os" tabindex="0" data-ev="opensight.fact.1')}
</div>`,
    `The four stages of a request, and one omega-3 supplement search on Amazon. ${lim('The screen reader time is our own first try with NVDA, with no prior training.')}`
  );
}

function algae() {
  const p = C.projects.find((x) => x.id === 'algae');
  const x = (v) => (((v - 0.4) / 0.4) * 100).toFixed(2);
  const row = (cls, value, name, verdict, plot, read, ev) => {
    const [at, w] = read;
    const num = value.replace(/<[^>]+>/g, '');
    return `<div class="auc ${cls}" data-ev="${ev}" tabindex="0" role="group" aria-label="${esc(`${num}. ${name}, ${verdict}`)}" data-at="${at}"><p class="auc-num">${value}</p><p class="auc-name">${name}<span>${verdict}</span></p><div class="rail" aria-hidden="true"><i class="chance" style="left:${x(0.5)}%"></i>${plot}</div>
<p class="auc-read" aria-hidden="true"><i class="mk" style="left:${at}%;width:${w}"></i><b>${value}</b> ${verdict}</p></div>`;
  };
  return fig(
    `<div class="aucs">
${row('inflated', '0.761', 'In-sample cross-validation', 'inflated, folds shared states', `<i class="pt hollow" style="left:${x(0.761)}%"></i>`, [x(0.761), '0'], 'algae.fact.1')}
${row('', '0.512', 'States the model never saw', 'chance level', `<i class="ci" style="left:${x(0.445)}%;width:${(x(0.587) - x(0.445)).toFixed(2)}%"></i><i class="pt" style="left:${x(0.512)}%"></i>`, [x(0.512), '0'], 'algae.fact.2')}
${row('', '0.58<span class="dash">–</span>0.64', 'Cross-state', 'the signal that transfers', `<i class="band" style="left:${x(0.58)}%;width:${(x(0.64) - x(0.58)).toFixed(2)}%"></i>`, [x(0.58), `${(x(0.64) - x(0.58)).toFixed(2)}%`], 'algae.fact.3')}
<div class="axis" aria-hidden="true"><b class="axis-t">ROC-AUC</b>${[0.4, 0.5, 0.6, 0.7, 0.8].map((v) => `<span style="left:${x(v)}%">${v === 0.5 ? '0.50<em>chance</em>' : v.toFixed(2)}</span>`).join('')}</div>
</div>`,
    `ROC-AUC, three ways, from the same research pipeline. The unseen holdout is MI and MO, scored once, 95% CI [0.445, 0.587]. ${lim(`${esc(p.method.gap).replace(/(\w)'/g, '$1’')}.`)}`
  );
}

// The lab results come first. The page's own demo is folded away under them, so its scores cannot read as lab scores.
function vtNlp(engine) {
  const col = (name, r) =>
    `<div class="rank"><p class="rank-name">${name} <span class="score">AP ${r.ap.toFixed(2)}</span></p><ol>${r.order
      .slice(0, 5)
      .map((i) => {
        const rel = engine.mapdemoRelevant(engine.P[i]);
        return `<li class="${rel ? 'rel' : ''}"><span aria-hidden="true">${rel ? '●' : '○'}</span>${esc(engine.P[i].short)}<span class="sr">, ${rel ? 'relevant' : 'not relevant'}</span></li>`;
      })
      .join('')}</ol></div>`;
  const kw = engine.rankDemo('kw');
  const fact = (n, label, ev) => `<div data-ev="${ev}"><dt>${label}</dt><dd class="numeral">${n}</dd></div>`;
  return `${fig(
    `<dl class="results">${fact('40%+', 'MAP improvement, with no existing baseline', 'vt-nlp.bullet.1')}${fact('45,000', 'users served by the shipped pipelines', 'vt-nlp.bullet.3')}${fact('10', 'people on the team I led', 'vt-nlp.bullet.0')}${fact('250<small>ms</small>', 'inference latency cut, as ML developer', 'vt-nlp.earlierBullet.1')}</dl>`,
    'Virginia Tech NLP Research Lab, Aug 2025 to May 2026.'
  )}
<details class="demo"><summary>Toy demo on this page, not the lab’s results</summary>
<p>Keywords (BM25) and embeddings (cosine) ranking this site’s own sentences for <em>${esc(engine.PRE.mapdemo.q)}</em>. Average precision is computed live. Filled dots are the ${kw.relevantCount} sentences judged relevant.</p>
<div class="ranks">${col('Keywords', kw)}${col('Embeddings', engine.rankDemo('em'))}</div></details>`;
}

function edtech(engine) {
  const { ms } = engine.cosine(engine.PV.experience);
  const local = ms < 0.1 ? '<small>under</small> 0.1 <small>ms</small>' : `${ms.toFixed(1)} <small>ms</small>`;
  return fig(
    `<p class="change"><span class="numeral muted">900<small>ms</small></span><span class="arrow" aria-label="to">→</span><span class="numeral">500<small>ms</small></span></p>
<div class="bars">
${bar('Before', '900 <small>ms</small>', 100, '" data-ev="stealth-edtech.bullet.0')}
${bar('After', '500 <small>ms</small>', 55.56, '" data-ev="stealth-edtech.bullet.0')}
</div>
<div class="local"><p class="local-lab">Measured in your browser, for scale</p><p class="local-row"><span>This page ranking ${engine.N} sentences</span><b class="bar-val">${local}</b></p></div>`,
    `Backend pipeline latency. The measurement under the rule was taken in your browser just now, for scale only. ${lim('It is not the startup’s pipeline.')}`,
    ' anim'
  );
}

function comsail() {
  return fig(
    `<p class="change"><span class="numeral muted">74<small>x</small></span><span class="arrow" aria-label="to">→</span><span class="numeral">1.07<small>x</small></span></p>
<div class="bars">
${bar('Seam error before', '74<small>x</small>', 100, '" data-ev="comsail.bullet.0')}
${bar('Seam error after', '1.07<small>x</small>', (107 / 74).toFixed(2), '" data-ev="comsail.bullet.0')}
${bar('Real data', '1<small>x</small>', (100 / 74).toFixed(2))}
</div>`,
    `Seam error between generated 64³ chunks relative to real data, across 64 test volumes. ${lim('A different training method removes seams but costs about 15% accuracy at large scale.')}`
  );
}

const PROOFS = { opensight, algae, 'vt-nlp': vtNlp, 'stealth-edtech': edtech, comsail };
export const proof = (id, engine) => PROOFS[id]?.(engine) ?? '';

// Bars that sit on a shared axis draw in once, the first time they are scrolled into view.
if (typeof document !== 'undefined' && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.4 });
  const seen = (n) => n.querySelectorAll?.('.proof.anim:not(.in)').forEach((f) => io.observe(f));
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(seen))).observe(document.documentElement, { childList: true, subtree: true });
}
