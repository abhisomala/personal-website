// Nearest Neighbors 2.0 coordinator: Two-column split workspace, zero flying DOM text,
// damped-spring Semantic Manifold on canvas, progressive disclosure, and interactive proof modules.
import * as C from '../shared/content.js';
import { createEngine, MODEL_MB } from './engine.js';
import { createManifold } from './manifold.js';
import { renderDossier, buildPrintResume, esc } from './evidence.js';

const $ = (s) => document.querySelector(s);
const body = document.body;

const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = rmq.matches;
rmq.addEventListener?.('change', (e) => {
  reducedMotion = e.matches;
});

const engine = await createEngine();
const { P, N, E, GROUPS } = engine;

// Populate tagline from content.js
{
  const cp = C.copy?.person;
  const tagEl = $('#tagline');
  if (cp && tagEl) tagEl.textContent = `${cp.short} ${cp.line}`;
}

// Build hidden print résumé
$('#resume-print').innerHTML = buildPrintResume();

const state = {
  tab: 'overview', // overview | projects | experience | numbers | resume | contact
  mobileView: 'evidence', // evidence | map
  selectedPoint: -1,
  selectedProject: null,
  selectedExp: null,
  selectedCluster: null,
  nnCrossOnly: false,
  queryResult: null,
  showLowScores: false,
  osStage: 1,
  algaeSplit: 'holdout',
  vtMode: 'em',
  edtechMeasureMs: null,
};

const announce = (msg) => {
  $('#announce').textContent = msg;
};

const isMobile = () => window.innerWidth <= 820;

function setMobileView(view) {
  state.mobileView = view;
  body.dataset.mobileView = view;
  $('#mob-tab-evidence').setAttribute('aria-selected', String(view === 'evidence'));
  $('#mob-tab-map').setAttribute('aria-selected', String(view === 'map'));
  if (view === 'map') {
    requestAnimationFrame(() => manifold.resize());
  }
}

function updateFigCaption(epoch = E.umap.nEpochs, total = E.umap.nEpochs) {
  const modelName = E.model.split('/')[1];
  $('#fig-caption').innerHTML = `<strong>Fig. 1</strong> ${N} sentences embedded with ${esc(modelName)} (${E.dim}d) and projected by UMAP (seed ${E.umap.seed}, <span class="mono">epoch ${epoch} / ${total}</span>). Shape and color mark section or project.`;
}

function setModelStatus(html) {
  $('#model-status').innerHTML = html;
}

function defaultModelStatus() {
  if (engine.hasModel()) {
    setModelStatus('Semantic search active (<span class="mono">all-MiniLM-L6-v2</span> running in browser)');
  } else {
    setModelStatus(
      `Instant keyword search ready · <button type="button" class="inline-link-btn" id="btn-preload-model">Load meaning model (${MODEL_MB} MB)</button>`
    );
  }
}

function updateFilterBar() {
  const bar = $('#filter-bar');
  let label = null;
  if (state.selectedPoint >= 0) {
    label = `Point: "${P[state.selectedPoint].short}"`;
  } else if (state.selectedProject) {
    label = `Project: ${GROUPS[state.selectedProject]?.name ?? state.selectedProject}`;
  } else if (state.selectedExp) {
    const exp = C.experience.find((x) => x.id === state.selectedExp);
    label = `Role: ${exp?.org ?? state.selectedExp}`;
  } else if (state.selectedCluster) {
    label = `Cluster: ${GROUPS[state.selectedCluster]?.name ?? state.selectedCluster}`;
  } else if (state.queryResult) {
    label = `Filtering: "${state.queryResult.query}"`;
  }

  if (!label) {
    bar.hidden = true;
    bar.innerHTML = '';
    return;
  }

  bar.hidden = false;
  bar.innerHTML = `
    <span class="filter-pill">
      <span>${esc(label)}</span>
      <button type="button" class="filter-clear" id="btn-clear-filter" aria-label="Clear active filter">×</button>
    </span>
    <span class="mono muted-note">Esc to reset</span>
  `;
}

function updateManifoldBadge() {
  const badge = $('#manifold-badge');
  if (state.selectedPoint >= 0) {
    const modeLabel = state.nnCrossOnly ? 'cross-group' : 'nearest';
    badge.textContent = `Focus · Top 5 ${modeLabel} neighbors`;
  } else if (state.selectedProject) {
    badge.textContent = `${GROUPS[state.selectedProject]?.name ?? state.selectedProject} · 5 cross-group links`;
  } else if (state.selectedExp) {
    const exp = C.experience.find((x) => x.id === state.selectedExp);
    badge.textContent = `${exp?.org ?? 'Role'} · 5 cross-group links`;
  } else if (state.selectedCluster) {
    badge.textContent = `Cluster: ${GROUPS[state.selectedCluster]?.name ?? state.selectedCluster}`;
  } else if (state.queryResult) {
    badge.textContent = `Query · ${state.queryResult.strong.length} strong match${state.queryResult.strong.length === 1 ? '' : 'es'}`;
  } else {
    badge.textContent = `${N} sentences · UMAP 2D`;
  }
}

function updateMobileSelectionBar() {
  const bar = $('#mobile-selection-bar');
  if (!isMobile() || state.mobileView !== 'map') {
    bar.hidden = true;
    return;
  }
  let text = '';
  if (state.selectedPoint >= 0) {
    text = `Selected: "${P[state.selectedPoint].short}"`;
  } else if (state.selectedProject) {
    text = `Project: ${GROUPS[state.selectedProject]?.name}`;
  } else if (state.selectedCluster) {
    text = `Cluster: ${GROUPS[state.selectedCluster]?.name}`;
  }
  if (!text) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  bar.innerHTML = `
    <span class="mob-sel-text">${esc(text)}</span>
    <button type="button" class="mob-sel-btn" id="btn-mob-open-evidence">Open Evidence</button>
  `;
}

function centroidOfIndices(indices) {
  if (!indices.length) return null;
  let u = 0;
  let v = 0;
  for (const idx of indices) {
    const p = P[idx];
    const [lu, lv] = [
      (E.layout[p.row][0] - Math.min(...E.layout.map((x) => x[0]))) /
        (Math.max(...E.layout.map((x) => x[0])) - Math.min(...E.layout.map((x) => x[0])) || 1),
      1 -
        (E.layout[p.row][1] - Math.min(...E.layout.map((x) => x[1]))) /
          (Math.max(...E.layout.map((x) => x[1])) - Math.min(...E.layout.map((x) => x[1])) || 1),
    ];
    u += lu;
    v += lv;
  }
  return [u / indices.length, v / indices.length];
}

function syncManifoldFocus() {
  if (state.selectedPoint >= 0) {
    const idx = state.selectedPoint;
    const neighbors = engine.nearestToPoint(idx, 5, { crossGroup: state.nnCrossOnly });
    manifold.setFocus({
      kind: 'point',
      primaryIndices: [idx],
      anchorIdx: idx,
      neighbors,
      activeGroup: P[idx].g,
    });
  } else if (state.selectedProject) {
    const members = P.filter((p) => p.proj === state.selectedProject).map((p) => p.i);
    const mean = engine.meanVector(members);
    const neighbors = mean ? engine.nearestToVector(mean, 5, { excludeFn: (x) => x.proj === state.selectedProject }) : [];
    manifold.setFocus({
      kind: 'group',
      primaryIndices: members,
      anchorIdx: members[0] ?? -1,
      anchorPos: centroidOfIndices(members),
      neighbors,
      activeGroup: state.selectedProject,
    });
  } else if (state.selectedExp) {
    const members = P.filter((p) => p.exp === state.selectedExp).map((p) => p.i);
    const mean = engine.meanVector(members);
    const neighbors = mean ? engine.nearestToVector(mean, 5, { excludeFn: (x) => x.exp === state.selectedExp }) : [];
    manifold.setFocus({
      kind: 'group',
      primaryIndices: members,
      anchorIdx: members[0] ?? -1,
      anchorPos: centroidOfIndices(members),
      neighbors,
      activeGroup: 'work',
    });
  } else if (state.selectedCluster) {
    const g = state.selectedCluster;
    const members = P.filter((p) => p.g === g).map((p) => p.i);
    const mean = engine.meanVector(members);
    const neighbors = mean ? engine.nearestToVector(mean, 5, { excludeFn: (x) => x.g === g }) : [];
    manifold.setFocus({
      kind: 'group',
      primaryIndices: members,
      anchorIdx: members[0] ?? -1,
      anchorPos: centroidOfIndices(members),
      neighbors,
      activeGroup: g,
    });
  } else if (state.queryResult) {
    const { strong, sc } = state.queryResult;
    const primaryIndices = strong.map((x) => x.index);
    const topIdx = primaryIndices[0] ?? -1;
    const neighbors = topIdx >= 0 ? engine.nearestToPoint(topIdx, 5) : [];
    manifold.setFocus({
      kind: 'query',
      primaryIndices,
      anchorIdx: topIdx,
      neighbors,
      scoreMap: sc,
    });
  } else if (state.tab === 'contact') {
    const members = P.filter((p) => p.g === 'contact').map((p) => p.i);
    manifold.setFocus({
      kind: 'group',
      primaryIndices: members,
      anchorIdx: members[0] ?? -1,
      neighbors: [],
      activeGroup: 'contact',
    });
  } else {
    manifold.setFocus({ kind: 'none' });
  }
}

function renderAll({ scrollTop = false } = {}) {
  document.querySelectorAll('.topnav [data-tab]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.tab === state.tab));
  });
  body.dataset.tab = state.tab;

  updateFilterBar();
  updateManifoldBadge();
  updateMobileSelectionBar();
  renderDossier($('#dossier-content'), state, engine);
  syncManifoldFocus();

  if (scrollTop) $('#dossier-scroll').scrollTop = 0;
}

function clearSelections({ clearQuery = false } = {}) {
  state.selectedPoint = -1;
  state.selectedProject = null;
  state.selectedExp = null;
  state.selectedCluster = null;
  state.showLowScores = false;
  if (clearQuery) {
    state.queryResult = null;
    $('#search-input').value = '';
    $('#search-clear').hidden = true;
  }
}

function selectTab(tab) {
  state.tab = tab;
  // Clear stale search input cleanly when switching to Overview or Résumé (or any tab switch)
  clearSelections({ clearQuery: tab === 'overview' || tab === 'resume' || !!state.queryResult });
  renderAll({ scrollTop: true });
  if (isMobile()) setMobileView('evidence');
  announce(`${tab} section.`);
}

function selectPoint(idx, { fromMap = false } = {}) {
  manifold.cancelReplay();
  state.selectedPoint = idx;
  state.selectedProject = null;
  state.selectedExp = null;
  state.selectedCluster = null;
  renderAll({ scrollTop: true });
  if (!fromMap && isMobile() && state.mobileView === 'map') {
    setMobileView('evidence');
  }
  announce(`Selected sentence: ${P[idx].text}`);
}

function selectProject(id) {
  manifold.cancelReplay();
  state.tab = 'projects';
  state.selectedProject = id;
  state.selectedPoint = -1;
  state.selectedExp = null;
  state.selectedCluster = null;
  state.queryResult = null;
  $('#search-input').value = '';
  $('#search-clear').hidden = true;
  renderAll({ scrollTop: true });
  if (isMobile()) setMobileView('evidence');
  announce(`Opened project ${GROUPS[id]?.name ?? id}.`);
}

function selectExperience(id) {
  manifold.cancelReplay();
  state.tab = 'experience';
  state.selectedExp = id;
  state.selectedPoint = -1;
  state.selectedProject = null;
  state.selectedCluster = null;
  state.queryResult = null;
  $('#search-input').value = '';
  $('#search-clear').hidden = true;
  renderAll({ scrollTop: true });
  if (isMobile()) setMobileView('evidence');
  const exp = C.experience.find((x) => x.id === id);
  announce(`Opened role ${exp?.role ?? id}.`);
}

function selectCluster(g, { fromMap = false } = {}) {
  manifold.cancelReplay();
  if (['opensight', 'serenade', 'wildfire', 'algae'].includes(g)) {
    selectProject(g);
    return;
  }
  state.selectedCluster = g;
  state.selectedPoint = -1;
  state.selectedProject = null;
  state.selectedExp = null;
  state.queryResult = null;
  $('#search-input').value = '';
  $('#search-clear').hidden = true;
  renderAll({ scrollTop: true });
  if (!fromMap && isMobile()) setMobileView('evidence');
  announce(`Filtered to ${GROUPS[g]?.name ?? g} cluster.`);
}

async function runSearch(rawText, { triggerModel = false } = {}) {
  const query = rawText.trim();
  $('#search-clear').hidden = !rawText.length;
  if (!query) {
    if (state.queryResult) {
      state.queryResult = null;
      state.showLowScores = false;
      renderAll({ scrollTop: true });
    }
    return;
  }

  // Match tab keywords directly
  const tabMatch = [
    ['overview', 'overview'],
    ['projects', 'projects'],
    ['experience', 'experience'],
    ['numbers', 'numbers'],
    ['résumé', 'resume'],
    ['resume', 'resume'],
    ['contact', 'contact'],
  ].find(([k]) => k === query.toLowerCase());
  if (tabMatch && triggerModel) {
    selectTab(tabMatch[1]);
    return;
  }

  manifold.cancelReplay();
  state.selectedPoint = -1;
  state.selectedProject = null;
  state.selectedExp = null;
  state.selectedCluster = null;
  state.showLowScores = false;

  if (engine.hasModel()) {
    const r = await engine.embedText(query);
    if ($('#search-input').value.trim() !== query) return;
    const ranked = r.sc.map((score, index) => ({ index, score })).sort((a, b) => b.score - a.score);
    const strong = ranked.filter((x) => x.score >= 0.24).slice(0, 14);
    const finalStrong = strong.length ? strong : ranked.slice(0, Math.min(6, ranked.length));
    const strongSet = new Set(finalStrong.map((x) => x.index));
    const rest = ranked.filter((x) => !strongSet.has(x.index));
    state.queryResult = { query, kind: 'text', strong: finalStrong, rest, sc: r.sc, ms: r.ms, embedMs: r.embedMs, hits: finalStrong.length };
    renderAll({ scrollTop: true });
    announce(`${finalStrong.length} semantic matches for ${query}.`);
    return;
  }

  const r = engine.keyword(query);
  const ranked = r.sc.map((score, index) => ({ index, score })).sort((a, b) => b.score - a.score);
  const positive = ranked.filter((x) => x.score > 0);
  const strong = positive.slice(0, 12);
  const strongSet = new Set(strong.map((x) => x.index));
  const rest = ranked.filter((x) => !strongSet.has(x.index));
  state.queryResult = { query, kind: 'kw', strong, rest, sc: r.sc, ms: r.ms, hits: r.hits };
  renderAll({ scrollTop: true });
  announce(`${strong.length} keyword matches for ${query}.`);

  if (triggerModel && !engine.hasModel()) {
    beginLoadModel(() => {
      if ($('#search-input').value.trim() === query) runSearch(query);
    });
  }
}

function beginLoadModel(onReady) {
  engine
    .loadModel((ev) => {
      if (ev.stage === 'start') {
        setModelStatus(`Downloading meaning model (${MODEL_MB} MB)... Keyword search stays active.`);
      } else if (ev.stage === 'progress') {
        const got = (ev.loaded / 1e6).toFixed(1);
        const tot = (ev.total / 1e6).toFixed(1);
        setModelStatus(`Downloading meaning model: <span class="mono">${got} / ${tot} MB</span>`);
      } else if (ev.stage === 'ready') {
        defaultModelStatus();
      }
    })
    .then(() => {
      defaultModelStatus();
      onReady?.();
    })
    .catch((err) => {
      setModelStatus(`Meaning model did not load (${esc(err.message)}). Keyword search remains active.`);
    });
}

// Initialize Semantic Manifold
const manifold = createManifold({
  stageEl: $('#manifold-stage'),
  canvasEl: $('#cv'),
  clusterLayerEl: $('#cluster-layer'),
  tooltipEl: $('#map-tooltip'),
  fallbackEl: $('#no-canvas-fallback'),
  engine,
  onSelectPoint: (idx) => selectPoint(idx, { fromMap: true }),
  onSelectCluster: (g) => selectCluster(g, { fromMap: true }),
  onEpochChange: (epoch, total) => updateFigCaption(epoch, total),
  isReducedMotion: () => reducedMotion,
});

// Wire top nav
document.querySelectorAll('.topnav [data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => selectTab(btn.dataset.tab));
});

// Wire mobile segmented toggle
document.querySelectorAll('.mobile-switch [data-mobile-view]').forEach((btn) => {
  btn.addEventListener('click', () => setMobileView(btn.dataset.mobileView));
});

// Wire search bar (220ms gentle debounce + explicit submit + clear)
const searchInput = $('#search-input');
let debounceTimer = 0;
searchInput.addEventListener('input', () => {
  $('#search-clear').hidden = !searchInput.value.length;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    runSearch(searchInput.value);
  }, 220);
});

$('#search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  clearTimeout(debounceTimer);
  runSearch(searchInput.value, { triggerModel: true });
});

$('#search-clear').addEventListener('click', () => {
  clearTimeout(debounceTimer);
  searchInput.value = '';
  $('#search-clear').hidden = true;
  state.queryResult = null;
  state.showLowScores = false;
  renderAll({ scrollTop: true });
  searchInput.focus();
});

// Wire model preload / status button
$('#model-status').addEventListener('click', (e) => {
  if (e.target.closest('#btn-preload-model')) {
    beginLoadModel(() => {
      const q = searchInput.value.trim();
      if (q) runSearch(q);
    });
  }
});

// Wire filter bar clear
$('#filter-bar').addEventListener('click', (e) => {
  if (e.target.closest('#btn-clear-filter')) {
    clearSelections({ clearQuery: true });
    renderAll({ scrollTop: true });
  }
});

// Wire mobile selection bar jump
$('#mobile-selection-bar').addEventListener('click', (e) => {
  if (e.target.closest('#btn-mob-open-evidence')) {
    setMobileView('evidence');
  }
});

// Wire manifold HUD controls
$('#zoom-in').addEventListener('click', () => manifold.zoomBy(1.3));
$('#zoom-out').addEventListener('click', () => manifold.zoomBy(0.76));
$('#zoom-fit').addEventListener('click', () => {
  if (state.selectedPoint >= 0 || state.selectedProject || state.selectedExp || state.selectedCluster || state.queryResult) {
    syncManifoldFocus();
  } else {
    manifold.fitAll();
  }
});
$('#umap-replay').addEventListener('click', () => manifold.replayUMAP());

// Delegated interactions inside Dossier
$('#dossier-content').addEventListener('click', async (e) => {
  const target = e.target;

  const ptBtn = target.closest('[data-select-point]');
  if (ptBtn) {
    selectPoint(Number(ptBtn.dataset.selectPoint));
    return;
  }

  const projBtn = target.closest('[data-open-project]');
  if (projBtn) {
    selectProject(projBtn.dataset.openProject);
    return;
  }

  const expBtn = target.closest('[data-open-exp]');
  if (expBtn) {
    selectExperience(expBtn.dataset.openExp);
    return;
  }

  const clBtn = target.closest('[data-open-cluster]');
  if (clBtn) {
    selectCluster(clBtn.dataset.openCluster);
    return;
  }

  const tabBtn = target.closest('[data-go-tab]');
  if (tabBtn) {
    selectTab(tabBtn.dataset.goTab);
    return;
  }

  if (target.closest('[data-clear-focus]')) {
    clearSelections({ clearQuery: false });
    renderAll({ scrollTop: true });
    return;
  }

  if (target.closest('[data-clear-search]')) {
    clearSelections({ clearQuery: true });
    renderAll({ scrollTop: true });
    return;
  }

  if (target.closest('[data-toggle-rest]')) {
    state.showLowScores = !state.showLowScores;
    renderDossier($('#dossier-content'), state, engine);
    return;
  }

  if (target.closest('[data-load-model]')) {
    beginLoadModel(() => {
      const q = searchInput.value.trim();
      if (q) runSearch(q);
    });
    return;
  }

  const nnScope = target.closest('[data-nn-scope]');
  if (nnScope) {
    state.nnCrossOnly = nnScope.dataset.nnScope === 'cross';
    renderAll();
    return;
  }

  const osStage = target.closest('[data-os-stage]');
  if (osStage) {
    state.osStage = Number(osStage.dataset.osStage);
    renderDossier($('#dossier-content'), state, engine);
    return;
  }

  const algaeSplit = target.closest('[data-algae-split]');
  if (algaeSplit) {
    state.algaeSplit = algaeSplit.dataset.algaeSplit;
    renderDossier($('#dossier-content'), state, engine);
    return;
  }

  const vtMode = target.closest('[data-vt-mode]');
  if (vtMode) {
    state.vtMode = vtMode.dataset.vtMode;
    renderDossier($('#dossier-content'), state, engine);
    return;
  }

  if (target.closest('[data-edtech-bench]')) {
    state.edtechMeasureMs = engine.cosine(engine.PV.experience).ms;
    renderDossier($('#dossier-content'), state, engine);
    return;
  }

  if (target.closest('#btn-print-resume')) {
    window.print();
    return;
  }

  if (target.closest('#btn-copy-email')) {
    const fb = $('#copy-feedback');
    try {
      await navigator.clipboard.writeText(C.contact.email);
      fb.textContent = C.copy.site.contact.copied;
    } catch {
      fb.textContent = C.copy.site.contact.copyFailed.replace('{email}', C.contact.email);
    }
  }
});

// Keyboard shortcuts: / focus search, Escape reset/back, ArrowUp/ArrowDown walk results or neighbors
document.addEventListener('keydown', (e) => {
  const active = document.activeElement;
  const typing = active && /INPUT|TEXTAREA/.test(active.tagName);

  if (e.key === 'Escape') {
    if (typing && active === searchInput) {
      if (searchInput.value) {
        searchInput.value = '';
        $('#search-clear').hidden = true;
        state.queryResult = null;
        renderAll({ scrollTop: true });
      } else {
        searchInput.blur();
      }
      return;
    }
    if (state.selectedPoint >= 0 || state.selectedProject || state.selectedExp || state.selectedCluster || state.queryResult) {
      e.preventDefault();
      clearSelections({ clearQuery: true });
      renderAll({ scrollTop: true });
    }
    return;
  }

  if (e.key === '/' && !typing) {
    e.preventDefault();
    if (isMobile() && state.mobileView !== 'evidence') setMobileView('evidence');
    searchInput.focus();
    return;
  }

  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !typing) {
    const items = [...document.querySelectorAll('#dossier-content [data-nav-idx]')];
    if (!items.length) return;
    const cur = items.indexOf(active);
    if (cur >= 0 || active === $('#dossier-scroll') || active === document.body) {
      e.preventDefault();
      const nextIdx =
        e.key === 'ArrowDown'
          ? cur < 0
            ? 0
            : Math.min(items.length - 1, cur + 1)
          : cur <= 0
          ? 0
          : cur - 1;
      items[nextIdx].focus();
      items[nextIdx].scrollIntoView({ block: 'nearest' });
    }
  }
});

// Initial render (bounded font wait so offline/slow font CDN never stalls readiness)
await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 350))]);
updateFigCaption();
defaultModelStatus();
renderAll();
manifold.resize();

window.__ready = true;
window.__nn2 = {
  state,
  engine,
  manifold,
  selectTab,
  selectPoint,
  selectProject,
  selectExperience,
  runSearch,
};
