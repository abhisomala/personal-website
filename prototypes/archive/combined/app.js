// Main entry point for Combined: Living Portfolio
import { loadSemanticSpace, THEMES } from './semantic.js';
import { createArtifactsController } from './artifacts.js';
import { createSpatialEngine } from './spatial-engine.js';
import { renderHeaderIdentity, renderPrintResume, createDossierRenderer } from './dossier.js';

const rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduceMotion = () => rmQuery.matches;

const state = {
  tab: 'overview',
  activeArtifact: null,
  themeId: null,
  query: '',
  searchResult: null,
  selectedPoint: null,
  mobileView: 'dossier',
};

const el = {
  navTabs: [...document.querySelectorAll('.nav-tab')],
  searchInput: document.getElementById('search-input'),
  searchClear: document.getElementById('search-clear'),
  themeChips: [...document.querySelectorAll('#theme-chips .chip')],
  mobBtns: [...document.querySelectorAll('.mob-btn')],
  btnMobileBack: document.getElementById('btn-mobile-back'),
  btnStageReset: document.getElementById('btn-stage-reset'),
  btnModelUpgrade: document.getElementById('btn-model-upgrade'),
  dossierMain: document.getElementById('dossier-main'),
  artifactDock: document.getElementById('artifact-dock'),
  stageMode: document.getElementById('stage-mode'),
  stageTelemetry: document.getElementById('stage-telemetry'),
  footNote: document.getElementById('foot-note'),
  footEngine: document.getElementById('foot-engine'),
  announce: document.getElementById('live-announce'),
};

function announce(msg) {
  el.announce.textContent = msg;
}

function setMobileView(view) {
  state.mobileView = view;
  document.body.dataset.mobile = view;
  el.mobBtns.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mob === view)));
  el.btnMobileBack.hidden = view !== 'stage' || window.innerWidth >= 960;
  if (view === 'stage') {
    engine?.resize();
  }
}

window.addEventListener('resize', () => {
  el.btnMobileBack.hidden = state.mobileView !== 'stage' || window.innerWidth >= 960;
});

renderHeaderIdentity();
renderPrintResume();

let semantic = null;
let artifacts = null;
let engine = null;
let dossier = null;

function updateStageHeader() {
  if (state.activeArtifact) {
    const names = {
      opensight: 'CAUSAL ARTIFACT · OPENSIGHT MULTI-AGENT TRACE',
      wildfire: 'CAUSAL ARTIFACT · 375 M VIIRS/MODIS TERRAIN',
      algae: 'CAUSAL ARTIFACT · ALGAE BLOOM VALIDATION',
      comsail: 'CAUSAL ARTIFACT · COMSAIL 64³ TURBULENCE',
      'stealth-edtech': 'CAUSAL ARTIFACT · PIPELINE LATENCY RACE',
      'vt-nlp': 'CAUSAL ARTIFACT · KEYWORD VS. EMBEDDING MAP',
      nomic: 'SEMANTIC CLUSTER · NOMIC AI (250K+ USERS)',
      'stem-c': 'SEMANTIC CLUSTER · STEM+C LEGISLATION',
    };
    el.stageMode.textContent = names[state.activeArtifact] || `FOCUSED CLUSTER · ${state.activeArtifact.toUpperCase()}`;
    el.stageTelemetry.textContent = 'Press Esc for Terrain Overview';
    el.btnStageReset.hidden = false;
    el.footNote.textContent = 'Interruptible transition. Click Terrain Overview or press Esc anytime.';
  } else if (state.searchResult) {
    el.stageMode.textContent = `SEMANTIC TERRAIN · ${state.searchResult.mode.toUpperCase()}`;
    el.stageTelemetry.textContent = `${state.searchResult.hits} matches in ${state.searchResult.ms.toFixed(1)} ms`;
    el.btnStageReset.hidden = false;
    el.footNote.textContent = 'Matching peaks elevated with geodesic 384-d cosine links.';
  } else {
    el.stageMode.textContent = 'SEMANTIC TERRAIN · 384-D UMAP';
    el.stageTelemetry.textContent = `${semantic.points.length} sentences indexed`;
    el.btnStageReset.hidden = true;
    el.footNote.textContent = 'Drag to orbit. Click any point or cluster waypoint to inspect.';
  }
}

function syncUI() {
  el.navTabs.forEach((t) => t.setAttribute('aria-current', t.dataset.tab === state.tab ? 'page' : 'false'));
  el.themeChips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.theme === state.themeId)));
  el.searchClear.hidden = !state.query && !state.themeId;

  dossier.render({
    tab: state.tab,
    activeArtifact: state.activeArtifact,
    searchResult: state.searchResult,
    selectedPoint: state.selectedPoint,
    semantic,
  });

  artifacts.renderDock(state.activeArtifact, el.artifactDock);
  updateStageHeader();
}

const PROJECT_IDS = new Set(['opensight', 'serenade', 'wildfire', 'algae']);

function selectArtifact(id, { openMobileStage = false } = {}) {
  artifacts.stopAll();
  state.activeArtifact = id;
  state.selectedPoint = null;
  if (state.tab === 'search') {
    state.tab = PROJECT_IDS.has(id) ? 'projects' : 'experience';
  }
  engine.focusArtifact(id);
  syncUI();
  engine.resize();
  if (openMobileStage && window.innerWidth < 960) {
    setMobileView('stage');
  }
  announce(`Focused on ${id}`);
}

function clearArtifact() {
  artifacts.stopAll();
  state.activeArtifact = null;
  engine.focusArtifact(null);
  syncUI();
  engine.resize();
  announce('Returned to semantic terrain overview');
}

async function runSearch() {
  const q = state.query.trim();
  if (!q && !state.themeId) {
    state.searchResult = null;
    engine.setSearch(null);
    syncUI();
    return;
  }

  state.activeArtifact = null;
  engine.focusArtifact(null);
  const res = await semantic.search(q, { themeId: state.themeId });
  state.searchResult = res;
  engine.setSearch(res);
  if (state.tab !== 'search') state.tab = 'search';
  syncUI();
}

async function init() {
  semantic = await loadSemanticSpace();

  artifacts = createArtifactsController({
    semantic,
    reduceMotion,
    onAnnounce: announce,
    onUpdate: () => {
      // Canvas renders continuously in RAF; dock updated by artifacts controller
    },
  });

  engine = createSpatialEngine({
    glCanvas: document.getElementById('gl-canvas'),
    hudCanvas: document.getElementById('hud-canvas'),
    waypointsEl: document.getElementById('waypoints-layer'),
    semantic,
    artifacts,
    reduceMotion,
    onSelectPoint: (pt) => {
      state.selectedPoint = pt;
      if (pt.proj) {
        selectArtifact(pt.proj);
      } else if (pt.exp) {
        selectArtifact(pt.exp);
      } else {
        syncUI();
      }
      announce(`Selected point: ${pt.text}`);
    },
    onSelectArtifact: (id) => {
      selectArtifact(id);
    },
    onEngineReady: (hasGL) => {
      el.footEngine.textContent = hasGL ? 'WebGL + Canvas2D' : '2D Contour Fallback (No WebGL)';
    },
  });

  dossier = createDossierRenderer(el.dossierMain, {
    onSelectArtifact: (id) => selectArtifact(id),
    onClearArtifact: () => clearArtifact(),
    onSelectPoint: (pt) => {
      state.selectedPoint = pt;
      if (pt.proj) selectArtifact(pt.proj);
      else if (pt.exp) selectArtifact(pt.exp);
      else syncUI();
    },
    onOpenStageMobile: () => {
      if (window.innerWidth < 960) setMobileView('stage');
    },
    onTab: (tab) => {
      state.tab = tab;
      state.activeArtifact = null;
      engine.focusArtifact(null);
      syncUI();
    },
  });

  // Top nav bindings + ArrowLeft/ArrowRight roving focus
  el.navTabs.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      state.activeArtifact = null;
      if (state.tab !== 'search') {
        state.query = '';
        state.themeId = null;
        state.searchResult = null;
        el.searchInput.value = '';
        engine.setSearch(null);
      }
      engine.focusArtifact(null);
      syncUI();
    });
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        const next = el.navTabs[(idx + dir + el.navTabs.length) % el.navTabs.length];
        next.focus();
      }
    });
  });

  // Search input
  let searchTimer = null;
  el.searchInput.addEventListener('input', () => {
    state.query = el.searchInput.value;
    state.themeId = null;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(runSearch, 70);
  });

  el.searchClear.addEventListener('click', () => {
    state.query = '';
    state.themeId = null;
    state.searchResult = null;
    el.searchInput.value = '';
    if (state.tab === 'search') state.tab = 'overview';
    engine.setSearch(null);
    syncUI();
    el.searchInput.focus();
  });

  // Theme chips
  el.themeChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const id = chip.dataset.theme;
      state.query = '';
      el.searchInput.value = '';
      state.themeId = state.themeId === id ? null : id;
      if (!state.themeId && state.tab === 'search') state.tab = 'overview';
      runSearch();
    });
  });

  // Mobile switchers
  el.mobBtns.forEach((btn) => {
    btn.addEventListener('click', () => setMobileView(btn.dataset.mob));
  });
  el.btnMobileBack.addEventListener('click', () => setMobileView('dossier'));

  el.btnStageReset.addEventListener('click', () => {
    if (state.activeArtifact) {
      clearArtifact();
    } else if (state.searchResult) {
      state.query = '';
      state.themeId = null;
      state.searchResult = null;
      el.searchInput.value = '';
      if (state.tab === 'search') state.tab = 'overview';
      engine.setSearch(null);
      syncUI();
    }
  });

  // Optional on-device neural encoder upgrade
  el.btnModelUpgrade.addEventListener('click', async () => {
    if (semantic.isNeuralReady()) return;
    el.btnModelUpgrade.disabled = true;
    el.btnModelUpgrade.textContent = 'Loading MiniLM (23 MB)...';
    try {
      await semantic.enableNeuralEncoder();
      el.btnModelUpgrade.textContent = 'MiniLM active';
      if (state.query) await runSearch();
    } catch {
      el.btnModelUpgrade.disabled = false;
      el.btnModelUpgrade.textContent = 'Neural model unavailable';
    }
  });

  // Global keyboard shortcuts: / focuses search, Escape backs out cleanly
  document.addEventListener('keydown', (e) => {
    const inField = e.target === el.searchInput || e.target.tagName === 'INPUT';
    if (e.key === '/' && !inField) {
      e.preventDefault();
      el.searchInput.focus();
      return;
    }
    if (e.key === 'Escape') {
      if (state.activeArtifact) {
        clearArtifact();
      } else if (state.query || state.themeId) {
        state.query = '';
        state.themeId = null;
        state.searchResult = null;
        el.searchInput.value = '';
        if (state.tab === 'search') state.tab = 'overview';
        engine.setSearch(null);
        syncUI();
      } else if (state.mobileView === 'stage' && window.innerWidth < 960) {
        setMobileView('dossier');
      }
    }
  });

  setMobileView('dossier');
  syncUI();
  engine.start();
  engine.resize();

  window.__ready = true;
}

init().catch((err) => {
  console.error(err);
  el.dossierMain.innerHTML = `<p style="padding:16px">Failed to initialize portfolio data. Please reload or contact <a href="mailto:somala.abhi@gmail.com">somala.abhi@gmail.com</a>.</p>`;
  window.__ready = true;
});
