// Causal artifact models & interactive dock controls for State B
import * as C from '../../shared/content.js';
import { build as buildWorld, N as WORLD_N, WATER, RIDGE } from '../catchment/world.js';

const P_MAP = Object.fromEntries(C.projects.map((p) => [p.id, p]));
const E_MAP = Object.fromEntries(C.experience.map((e) => [e.id, e]));

export const OS_STEPS = [
  {
    id: 0,
    say: 'Find me research on omega-3 and brain health',
    agent: 'RESEARCH',
    stage: 2,
    memory: 'omega-3',
    url: 'scholar.example/search?q=omega-3+brain+health',
    reply: 'Found two papers: Omega-3 fatty acids and cognitive function, and DHA supplementation and memory in adults.',
  },
  {
    id: 1,
    say: 'Can you find me a supplement for that under $30',
    agent: 'SHOPPING',
    stage: 2,
    memory: 'omega-3 (carried from Research)',
    url: 'store.example/s?k=omega-3+fish+oil&max=30',
    reply: 'Three options under $30: 120 softgels at $18.99, Triple-Strength at $24.50, Wild Fish Oil at $27.95.',
  },
  {
    id: 2,
    say: 'Open the first one',
    agent: 'SHOPPING',
    stage: 2,
    memory: 'omega-3 + product #1',
    url: 'store.example/dp/omega-3-120-softgels',
    reply: 'Opened the first product page and parsed the specification block.',
  },
  {
    id: 3,
    say: 'What are the ingredients',
    agent: 'GENERAL',
    stage: 3,
    memory: 'product #1 context',
    url: 'store.example/dp/omega-3-120-softgels#ingredients',
    reply: 'Fish oil concentrate, EPA, DHA, gelatin, glycerin, and vitamin E.',
  },
];

export function createArtifactsController({ semantic, onUpdate, onAnnounce, reduceMotion }) {
  // Build deterministic 256x256 valley once from ../catchment/world.js
  const world = buildWorld();

  // Downsample to 64x64 grid for responsive real-time fire + Huygens forecast + MODIS grid
  const SIM_N = 64;
  const elev = new Float32Array(SIM_N * SIM_N);
  const fuel0 = new Float32Array(SIM_N * SIM_N);
  const lakeMask = new Uint8Array(SIM_N * SIM_N);

  for (let j = 0; j < SIM_N; j++) {
    for (let i = 0; i < SIM_N; i++) {
      const wi = Math.min(WORLD_N - 1, i * 4 + 2);
      const wj = Math.min(WORLD_N - 1, j * 4 + 2);
      const wk = wj * WORLD_N + wi;
      const sk = j * SIM_N + i;
      elev[sk] = world.H[wk];
      fuel0[sk] = world.fuel[wk];
      lakeMask[sk] = world.lake[wk];
    }
  }

  // Wildfire state
  const fire = {
    heat: new Float32Array(SIM_N * SIM_N),
    burn: new Float32Array(SIM_N * SIM_N),
    fuel: new Float32Array(fuel0),
    forecast: new Float32Array(SIM_N * SIM_N).fill(99),
    windDeg: 245,
    rain: false,
    hours: 0,
    ignited: false,
    showForecast: true,
    ignX: Math.round(((RIDGE.u + 1) / 2) * (SIM_N - 1)),
    ignY: Math.round(((RIDGE.v + 1) / 2) * (SIM_N - 1)),
  };

  function recomputeForecast() {
    fire.forecast.fill(99);
    const ix = fire.ignX;
    const iy = fire.ignY;
    fire.forecast[iy * SIM_N + ix] = 0;

    const rad = (fire.windDeg * Math.PI) / 180;
    const wx = Math.cos(rad);
    const wy = Math.sin(rad);

    // Deterministic fast sweeping / relaxation for Huygens arrival-time contours (+1h, +2h, +3h)
    for (let iter = 0; iter < 18; iter++) {
      for (let j = 1; j < SIM_N - 1; j++) {
        for (let i = 1; i < SIM_N - 1; i++) {
          const k = j * SIM_N + i;
          if (lakeMask[k] || fuel0[k] < 0.08) continue;
          let best = fire.forecast[k];
          for (let dj = -1; dj <= 1; dj++) {
            for (let di = -1; di <= 1; di++) {
              if (di === 0 && dj === 0) continue;
              const nk = (j + dj) * SIM_N + (i + di);
              const t0 = fire.forecast[nk];
              if (t0 > 90) continue;
              const dist = Math.hypot(di, dj);
              const dirDot = (di * wx + dj * wy) / dist;
              const slope = (elev[k] - elev[nk]) * 12;
              const speed = Math.max(0.25, (0.72 + 0.55 * dirDot + 0.28 * slope) * (0.5 + 0.7 * fuel0[k]));
              best = Math.min(best, t0 + (dist * 0.28) / speed);
            }
          }
          fire.forecast[k] = best;
        }
      }
    }
  }

  function resetFire(autoIgnite = true) {
    fire.heat.fill(0);
    fire.burn.fill(0);
    fire.fuel.set(fuel0);
    fire.hours = 0;
    fire.rain = false;
    fire.ignited = autoIgnite;
    if (autoIgnite) {
      igniteAt(fire.ignX, fire.ignY);
      // Seed 1.4 hours of initial spread so the ridge is visually alive immediately
      for (let s = 0; s < 10; s++) stepFire(0.14);
    }
    recomputeForecast();
  }

  function igniteAt(gx, gy) {
    const x = Math.max(2, Math.min(SIM_N - 3, gx));
    const y = Math.max(2, Math.min(SIM_N - 3, gy));
    fire.ignX = x;
    fire.ignY = y;
    fire.ignited = true;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        const k = (y + dj) * SIM_N + (x + di);
        if (!lakeMask[k]) fire.heat[k] = 1.0;
      }
    }
    recomputeForecast();
  }

  // Deterministic pseudo-random per cell/step so fire edge diverges naturally from smooth Huygens forecast
  function cellRand(i, j, stepTick) {
    let h = (i * 374761393 + j * 668265263 + stepTick * 982451653) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  let simTick = 0;
  function stepFire(dtHours = 0.08) {
    if (!fire.ignited) return;
    simTick++;
    fire.hours += dtHours;
    const nextHeat = fire.heat.slice();
    const rad = (fire.windDeg * Math.PI) / 180;
    const wx = Math.cos(rad);
    const wy = Math.sin(rad);
    const rainDamp = fire.rain ? 0.55 : 1.0;

    for (let j = 1; j < SIM_N - 1; j++) {
      for (let i = 1; i < SIM_N - 1; i++) {
        const k = j * SIM_N + i;
        if (lakeMask[k]) {
          nextHeat[k] = 0;
          continue;
        }
        const h = fire.heat[k];
        if (h > 0.05) {
          const consumed = Math.min(fire.fuel[k], h * dtHours * 0.65);
          fire.fuel[k] -= consumed;
          fire.burn[k] = Math.min(1, fire.burn[k] + consumed * 1.4);
          nextHeat[k] = Math.max(0, h * (fire.rain ? 0.72 : 0.91) - dtHours * 0.25);
          if (fire.fuel[k] <= 0.02) nextHeat[k] *= 0.6;
        }

        if (fire.fuel[k] > 0.05 && nextHeat[k] < 0.85) {
          let incoming = 0;
          for (let dj = -1; dj <= 1; dj++) {
            for (let di = -1; di <= 1; di++) {
              if (di === 0 && dj === 0) continue;
              const nk = (j + dj) * SIM_N + (i + di);
              const nh = fire.heat[nk];
              if (nh < 0.2) continue;
              const dist = Math.hypot(di, dj);
              const dirDot = (di * wx + dj * wy) / dist;
              const slope = (elev[k] - elev[nk]) * 14;
              const spotNoise = 0.65 + 0.75 * cellRand(i, j, simTick);
              incoming += (nh * (0.45 + 0.65 * Math.max(-0.4, dirDot) + 0.25 * slope) * spotNoise) / dist;
            }
          }
          if (incoming * fire.fuel[k] * rainDamp > 0.42) {
            nextHeat[k] = Math.min(1, nextHeat[k] + dtHours * 4.2 * rainDamp);
          }
        }
      }
    }
    fire.heat.set(nextHeat);
  }

  resetFire(true);

  // Artifact-specific states
  const state = {
    opensight: {
      step: 0,
      playing: false,
      timer: null,
    },
    algae: {
      splitIndex: 0, // 0: in-sample 0.761, 1: holdout 0.512, 2: cross-state 0.58-0.64
      showModisGrid: true,
    },
    comsail: {
      mode: 1, // 0 = unaligned (74x), 1 = stitched (1.07x), 2 = zero-seam (-15% accuracy)
      blend: 0.65,
    },
    stealth: {
      running: false,
      elapsedMs: 0,
      done900: false,
      done500: false,
      raf: 0,
    },
    vt: {
      benchmark: null,
    },
  };

  function stopOpenSightPlay() {
    state.opensight.playing = false;
    if (state.opensight.timer) {
      clearTimeout(state.opensight.timer);
      state.opensight.timer = null;
    }
  }

  function stopStealthRace() {
    state.stealth.running = false;
    if (state.stealth.raf) {
      cancelAnimationFrame(state.stealth.raf);
      state.stealth.raf = 0;
    }
  }

  function stopAll() {
    stopOpenSightPlay();
    stopStealthRace();
  }

  function playOpenSight(dockEl) {
    stopOpenSightPlay();
    state.opensight.playing = true;
    const advance = () => {
      if (!state.opensight.playing) return;
      state.opensight.step = (state.opensight.step + 1) % OS_STEPS.length;
      renderDock('opensight', dockEl);
      onUpdate();
      state.opensight.timer = setTimeout(advance, reduceMotion() ? 1800 : 2200);
    };
    state.opensight.timer = setTimeout(advance, reduceMotion() ? 1400 : 1800);
    renderDock('opensight', dockEl);
  }

  function runLatencyRace(dockEl) {
    stopStealthRace();
    if (reduceMotion()) {
      state.stealth.elapsedMs = 900;
      state.stealth.done500 = true;
      state.stealth.done900 = true;
      renderDock('stealth-edtech', dockEl);
      onAnnounce('Latency race complete. New pipeline finished in 500 ms. Previous pipeline finished in 900 ms.');
      return;
    }

    state.stealth.running = true;
    state.stealth.elapsedMs = 0;
    state.stealth.done500 = false;
    state.stealth.done900 = false;
    const t0 = performance.now();

    const tick = (now) => {
      if (!state.stealth.running) return;
      const dt = now - t0;
      state.stealth.elapsedMs = Math.min(900, dt);
      if (dt >= 500 && !state.stealth.done500) state.stealth.done500 = true;
      if (dt >= 900) {
        state.stealth.done900 = true;
        state.stealth.running = false;
        onAnnounce('Latency race complete. Optimized pipeline: 500 ms. Old pipeline: 900 ms.');
      }
      updateRaceDom(dockEl);
      if (state.stealth.running) {
        state.stealth.raf = requestAnimationFrame(tick);
      } else {
        renderDock('stealth-edtech', dockEl);
      }
    };
    state.stealth.raf = requestAnimationFrame(tick);
  }

  function updateRaceDom(dockEl) {
    const fOld = dockEl.querySelector('[data-race="old"]');
    const fNew = dockEl.querySelector('[data-race="new"]');
    const fLocal = dockEl.querySelector('[data-race="local"]');
    const out = dockEl.querySelector('#race-status');
    const ms = state.stealth.elapsedMs;
    if (fOld) fOld.style.transform = `scaleX(${Math.min(1, ms / 900).toFixed(4)})`;
    if (fNew) fNew.style.transform = `scaleX(${Math.min(1, ms / 500).toFixed(4)})`;
    if (fLocal) fLocal.style.transform = 'scaleX(1)';
    if (out) {
      if (ms < 500) out.textContent = `Elapsed ${Math.round(ms)} ms`;
      else if (ms < 900) out.textContent = `500 ms pipeline finished (${Math.round(ms)} ms elapsed)`;
      else out.textContent = 'Finished: 500 ms vs 900 ms (44% latency cut). Local ranking: under 1 ms.';
    }
  }

  function renderDock(artifactId, dockEl) {
    if (!artifactId) {
      dockEl.hidden = true;
      dockEl.innerHTML = '';
      return;
    }

    dockEl.hidden = false;

    if (artifactId === 'opensight') {
      const s = OS_STEPS[state.opensight.step];
      dockEl.innerHTML = `
        <div class="dock-grid">
          <div>
            <p class="dock-title">OpenSight Multi-Agent Trace <span class="mono" style="color:var(--muted);font-weight:400">(Illustrative re-enactment of recorded demo)</span></p>
            <p class="dock-desc">Benchmark: under 60s with OpenSight vs about 10 minutes with NVDA screen reader on the same Amazon task.</p>
          </div>
          <div class="dock-controls">
            <button type="button" class="ctl-btn" id="os-play-btn" aria-pressed="${state.opensight.playing}">${state.opensight.playing ? 'Pause' : 'Play trace'}</button>
            <button type="button" class="ctl-btn" id="os-next-btn">Step</button>
          </div>
        </div>
        <div class="os-steps-row" role="tablist" aria-label="OpenSight demo steps">
          ${OS_STEPS.map((st, idx) => `<button type="button" class="ctl-btn" role="tab" data-os-step="${idx}" aria-selected="${idx === state.opensight.step}">${idx + 1}. ${st.agent}</button>`).join('')}
        </div>
        <div class="os-trace-card">
          <div class="os-trace-meta">
            <span>AGENT: ${s.agent}</span>
            <span>MEMORY: ${s.memory}</span>
            <span>URL: ${s.url}</span>
          </div>
          <div><strong>User:</strong> "${s.say}"</div>
          <div style="margin-top:3px"><strong>OpenSight:</strong> ${s.reply}</div>
        </div>`;

      dockEl.querySelector('#os-play-btn').addEventListener('click', () => {
        if (state.opensight.playing) {
          stopOpenSightPlay();
          renderDock('opensight', dockEl);
        } else {
          playOpenSight(dockEl);
        }
      });
      dockEl.querySelector('#os-next-btn').addEventListener('click', () => {
        stopOpenSightPlay();
        state.opensight.step = (state.opensight.step + 1) % OS_STEPS.length;
        renderDock('opensight', dockEl);
        onUpdate();
      });
      dockEl.querySelectorAll('[data-os-step]').forEach((btn) => {
        btn.addEventListener('click', () => {
          stopOpenSightPlay();
          state.opensight.step = Number(btn.dataset.osStep);
          renderDock('opensight', dockEl);
          onUpdate();
        });
      });
      return;
    }

    if (artifactId === 'wildfire') {
      dockEl.innerHTML = `
        <div class="dock-grid">
          <div>
            <p class="dock-title">375 m VIIRS/MODIS Terrain Simulation <span class="mono" style="color:var(--muted);font-weight:400">(Illustration. Simulated data, not a measured result)</span></p>
            <p class="dock-desc">Drag wind angle to see stochastic ridge spread diverge from analytical Huygens arrival contours (+1h, +2h, +3h). Click terrain to ignite.</p>
          </div>
          <div class="dock-controls">
            <label class="ctl-range">Wind <input type="range" id="wf-wind" min="0" max="355" step="5" value="${fire.windDeg}"> <span id="wf-wind-val">${fire.windDeg}°</span></label>
            <button type="button" class="ctl-btn" id="wf-rain" aria-pressed="${fire.rain}">${fire.rain ? 'Rain on' : 'Rain'}</button>
            <button type="button" class="ctl-btn" id="wf-forecast" aria-pressed="${fire.showForecast}">Forecast</button>
            <button type="button" class="ctl-btn" id="wf-step">Step +1h</button>
            <button type="button" class="ctl-btn" id="wf-reset">Reset ridge</button>
          </div>
        </div>`;

      dockEl.querySelector('#wf-wind').addEventListener('input', (e) => {
        fire.windDeg = Number(e.target.value);
        dockEl.querySelector('#wf-wind-val').textContent = `${fire.windDeg}°`;
        recomputeForecast();
        onUpdate();
      });
      dockEl.querySelector('#wf-rain').addEventListener('click', (e) => {
        fire.rain = !fire.rain;
        e.currentTarget.setAttribute('aria-pressed', String(fire.rain));
        e.currentTarget.textContent = fire.rain ? 'Rain on' : 'Rain';
        onUpdate();
      });
      dockEl.querySelector('#wf-forecast').addEventListener('click', (e) => {
        fire.showForecast = !fire.showForecast;
        e.currentTarget.setAttribute('aria-pressed', String(fire.showForecast));
        onUpdate();
      });
      dockEl.querySelector('#wf-step').addEventListener('click', () => {
        for (let i = 0; i < 8; i++) stepFire(0.125);
        onUpdate();
      });
      dockEl.querySelector('#wf-reset').addEventListener('click', () => {
        resetFire(true);
        onUpdate();
      });
      return;
    }

    if (artifactId === 'algae') {
      const metrics = P_MAP.algae.metrics;
      const m = metrics[state.algae.splitIndex];
      const val = state.algae.splitIndex === 2 ? 0.61 : parseFloat(m.value);
      const pct = Math.max(2, Math.min(98, ((val - 0.4) / 0.45) * 100));
      const bandLeft = ((0.58 - 0.4) / 0.45) * 100;
      const bandWidth = ((0.64 - 0.58) / 0.45) * 100;
      const readoutHtml = `<strong>${m.value}</strong> (${m.verdict}${state.algae.splitIndex === 1 ? ', 95% CI [0.445, 0.587]' : ''})`;

      const existingGauge = dockEl.querySelector('#al-gauge');
      if (existingGauge) {
        dockEl.querySelector('#al-desc').textContent = P_MAP.algae.facts[state.algae.splitIndex + 1];
        dockEl.querySelector('#al-modis').setAttribute('aria-pressed', String(state.algae.showModisGrid));
        dockEl.querySelectorAll('[data-split]').forEach((btn) => {
          btn.setAttribute('aria-checked', String(Number(btn.dataset.split) === state.algae.splitIndex));
        });
        dockEl.querySelector('#al-band').classList.toggle('on', state.algae.splitIndex === 2);
        dockEl.querySelector('#al-needle-wrap').style.transform = `translateX(${pct.toFixed(2)}%)`;
        dockEl.querySelector('#al-readout').innerHTML = readoutHtml;
        return;
      }

      dockEl.innerHTML = `
        <div class="dock-grid">
          <div>
            <p class="dock-title">Algae Bloom Validation Split & MODIS 500 m Resolution</p>
            <p class="dock-desc" id="al-desc">${P_MAP.algae.facts[state.algae.splitIndex + 1]}</p>
          </div>
          <div class="dock-controls">
            <button type="button" class="ctl-btn" id="al-modis" aria-pressed="${state.algae.showModisGrid}">500 m MODIS pixels</button>
          </div>
        </div>
        <div class="split-group" role="radiogroup" aria-label="Validation split">
          <button type="button" class="ctl-btn" role="radio" data-split="0" aria-checked="${state.algae.splitIndex === 0}">In-sample CV (0.761)</button>
          <button type="button" class="ctl-btn" role="radio" data-split="1" aria-checked="${state.algae.splitIndex === 1}">Untouched MI+MO (0.512)</button>
          <button type="button" class="ctl-btn" role="radio" data-split="2" aria-checked="${state.algae.splitIndex === 2}">Cross-state (0.58–0.64)</button>
        </div>
        <div class="gauge-bar" id="al-gauge" aria-label="ROC-AUC scale from 0.40 to 0.85">
          <div class="gauge-band ${state.algae.splitIndex === 2 ? 'on' : ''}" id="al-band" style="left:${bandLeft.toFixed(1)}%;width:${bandWidth.toFixed(1)}%"></div>
          <div class="gauge-needle-wrap" id="al-needle-wrap" style="transform:translateX(${pct.toFixed(2)}%)">
            <div class="gauge-needle"></div>
          </div>
          <div style="position:relative;z-index:2;display:flex;justify-content:space-between;padding:4px 10px;font-size:11px" class="mono">
            <span>0.40</span>
            <span id="al-readout">${readoutHtml}</span>
            <span>0.85</span>
          </div>
        </div>`;

      dockEl.querySelector('#al-modis').addEventListener('click', (e) => {
        state.algae.showModisGrid = !state.algae.showModisGrid;
        e.currentTarget.setAttribute('aria-pressed', String(state.algae.showModisGrid));
        onUpdate();
      });

      const radios = [...dockEl.querySelectorAll('[data-split]')];
      radios.forEach((btn) => {
        btn.addEventListener('click', () => {
          state.algae.splitIndex = Number(btn.dataset.split);
          renderDock('algae', dockEl);
          onUpdate();
        });
        btn.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            const dir = e.key === 'ArrowRight' ? 1 : -1;
            state.algae.splitIndex = (state.algae.splitIndex + dir + 3) % 3;
            renderDock('algae', dockEl);
            dockEl.querySelector(`[data-split="${state.algae.splitIndex}"]`)?.focus();
            onUpdate();
          }
        });
      });
      return;
    }

    if (artifactId === 'comsail') {
      const mode = state.comsail.mode;
      const labels = [
        'Unaligned 64³ chunks: 74x seam error vs real data',
        'Stitched 3D diffusion: 1.07x seam error across 64 test volumes',
        'Zero-seam training method: removes seams, costs ~15% large-scale accuracy',
      ];
      dockEl.innerHTML = `
        <div class="dock-grid">
          <div>
            <p class="dock-title">64³ Turbulence Chunk Stitching (CoMSAIL Lab)</p>
            <p class="dock-desc">${labels[mode]}</p>
          </div>
          <div class="dock-controls">
            <button type="button" class="ctl-btn" data-cm="0" aria-pressed="${mode === 0}">Unaligned (74x)</button>
            <button type="button" class="ctl-btn" data-cm="1" aria-pressed="${mode === 1}">Stitched (1.07x)</button>
            <button type="button" class="ctl-btn" data-cm="2" aria-pressed="${mode === 2}">Zero-seam (-15% acc)</button>
          </div>
        </div>
        <div style="margin-top:8px;display:flex;align-items:center;gap:12px">
          <label class="ctl-range" style="flex:1">Seam continuity
            <input type="range" id="cm-slider" min="0" max="1" step="0.01" value="${state.comsail.blend.toFixed(2)}" style="flex:1">
          </label>
          <span class="mono" style="font-size:11.5px;color:var(--muted)" id="cm-readout">${mode === 0 ? '74x seam error' : mode === 1 ? '1.07x seam error' : '0 seams, -15% accuracy'}</span>
        </div>`;

      dockEl.querySelectorAll('[data-cm]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.comsail.mode = Number(btn.dataset.cm);
          state.comsail.blend = state.comsail.mode === 0 ? 0 : state.comsail.mode === 1 ? 0.72 : 1.0;
          renderDock('comsail', dockEl);
          onUpdate();
        });
      });
      dockEl.querySelector('#cm-slider').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        state.comsail.blend = v;
        state.comsail.mode = v < 0.25 ? 0 : v < 0.88 ? 1 : 2;
        const ro = dockEl.querySelector('#cm-readout');
        if (ro) ro.textContent = v < 0.25 ? '74x seam error' : v < 0.88 ? '1.07x seam error' : '0 seams, -15% accuracy';
        onUpdate();
      });
      return;
    }

    if (artifactId === 'stealth-edtech') {
      dockEl.innerHTML = `
        <div class="dock-grid">
          <div>
            <p class="dock-title">Backend Pipeline Latency Race (Stealth EdTech Startup)</p>
            <p class="dock-desc">Measured at real wall-clock speed: 900 ms legacy pipeline vs 500 ms optimized pipeline.</p>
          </div>
          <div class="dock-controls">
            <button type="button" class="ctl-btn" id="race-run">Run race</button>
          </div>
        </div>
        <div class="race-rows">
          <div class="race-row">
            <span class="mono">Before (900 ms)</span>
            <span class="race-track"><i class="race-fill old" data-race="old"></i></span>
            <span class="mono">900 ms</span>
          </div>
          <div class="race-row">
            <span class="mono">After (500 ms)</span>
            <span class="race-track"><i class="race-fill" data-race="new"></i></span>
            <span class="mono">500 ms</span>
          </div>
          <div class="race-row">
            <span class="mono">Local query</span>
            <span class="race-track"><i class="race-fill fast" data-race="local"></i></span>
            <span class="mono">&lt; 1 ms</span>
          </div>
        </div>
        <p class="mono" id="race-status" style="margin:6px 0 0;font-size:11.5px;color:var(--muted)">Press Run race to compare at real speed.</p>`;

      updateRaceDom(dockEl);
      dockEl.querySelector('#race-run').addEventListener('click', () => runLatencyRace(dockEl));
      return;
    }

    if (artifactId === 'vt-nlp') {
      if (!state.vt.benchmark) state.vt.benchmark = semantic.computeMapBenchmark();
      const b = state.vt.benchmark;
      dockEl.innerHTML = `
        <div>
          <p class="dock-title">Keyword vs. 384-D Embedding MAP Benchmark <span class="mono" style="color:var(--muted);font-weight:400">(Computed live on this page's 82 sentences)</span></p>
          <p class="dock-desc">Query: "${b.query}" | Keyword BM25 AP: <strong>${b.keywordAP.toFixed(3)}</strong> | 384-D Embedding AP: <strong>${b.embeddingAP.toFixed(3)}</strong> (VT lab shipped 40%+ MAP gain for 45,000 users).</p>
        </div>
        <div class="os-trace-card" style="border-left-color:var(--work-fill);margin-top:8px">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            <div>
              <div class="mono" style="font-size:11px;color:var(--muted);margin-bottom:4px">KEYWORD TOP 3 (BM25)</div>
              ${b.keywordTop.slice(0, 3).map((x) => `<div style="font-size:12px;margin-bottom:3px">${x.rel ? '[HIT]' : '[MISS]'} ${x.point.short}</div>`).join('')}
            </div>
            <div>
              <div class="mono" style="font-size:11px;color:var(--muted);margin-bottom:4px">EMBEDDING TOP 3 (all-MiniLM-L6-v2)</div>
              ${b.embeddingTop.slice(0, 3).map((x) => `<div style="font-size:12px;margin-bottom:3px">${x.rel ? '[HIT]' : '[MISS]'} ${x.point.short}</div>`).join('')}
            </div>
          </div>
        </div>`;
      return;
    }

    if (artifactId === 'nomic') {
      const e = E_MAP.nomic;
      dockEl.innerHTML = `
        <div>
          <p class="dock-title">${e.org} · Embedding Visualization & ETL</p>
          <p class="dock-desc">${e.text} Diagnosed and resolved 8 throughput bottlenecks in production ML inference.</p>
        </div>`;
      return;
    }

    // Generic focused artifact summary
    const proj = P_MAP[artifactId];
    const exp = E_MAP[artifactId];
    const lead = C.leadership.find((l) => l.id === artifactId);
    const item = proj || exp || lead;
    if (item) {
      dockEl.innerHTML = `
        <div>
          <p class="dock-title">${item.name || item.org}</p>
          <p class="dock-desc">${item.oneLine || item.text}</p>
        </div>`;
    } else {
      dockEl.hidden = true;
    }
  }

  return {
    world,
    SIM_N,
    elev,
    lakeMask,
    fire,
    state,
    stepFire,
    igniteAt,
    resetFire,
    recomputeForecast,
    renderDock,
    stopAll,
  };
}
