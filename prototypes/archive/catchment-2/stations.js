// Station index & inspector renderer, sourced exclusively from ../../shared/content.js.
import * as C from '../../shared/content.js';

class GaugeSpring {
  constructor(v, k = 160, z = 0.62) { this.v = v; this.to = v; this.vel = 0; this.k = k; this.z = z; }
  step(dt) {
    const c = 2 * Math.sqrt(this.k) * this.z, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let i = 0; i < n; i++) { this.vel += (this.k * (this.to - this.v) - c * this.vel) * h; this.v += this.vel * h; }
  }
  snap() { this.v = this.to; this.vel = 0; }
  rest(eps = 1e-4) { return Math.abs(this.to - this.v) < eps && Math.abs(this.vel) < eps * 10; }
}

const OS_STAGES = ['1. Research', '2. Shopping', '3. Open Product', '4. Ingredients'];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cp = C.copy || {};
const P = Object.fromEntries(C.projects.map((p) => [p.id, p]));
const E = Object.fromEntries(C.experience.map((e) => [e.id, e]));

export const PROJECT_STATIONS = [
  { id: 'opensight', label: 'OpenSight', color: '#1B3A52' },
  { id: 'wildfire', label: 'Wildfire', color: '#FF6A1A' },
  { id: 'algae', label: 'Algae Bloom', color: '#69A84B' },
  { id: 'serenade', label: 'Seren[ad]e', color: '#8C6640' }
];

export const EXPERIENCE_STATIONS = [
  { id: 'comsail', label: 'CoMSAIL Lab', color: '#3A4A55' },
  { id: 'stealth-edtech', label: 'Stealth EdTech', color: '#FF6A1A' },
  { id: 'rebase', label: 'Rebase Labs', color: '#1B3A52' },
  { id: 'vt-nlp', label: 'Virginia Tech NLP', color: '#8A3A2C' },
  { id: 'nomic', label: 'Nomic AI', color: '#4E8F3A' },
  { id: 'armada', label: 'Armada', color: '#C4AD86' }
];

export function createStations(api) {
  const projPills = document.getElementById('proj-pills');
  const expPills = document.getElementById('exp-pills');
  const body = document.getElementById('inspector-body');
  const inspector = document.getElementById('inspector');
  const navBtns = [...document.querySelectorAll('[data-nav]')];

  function buildPills(container, items) {
    container.innerHTML = items.map((item) => `
      <button type="button" class="pill" role="listitem" data-station="${esc(item.id)}" style="--dot:${esc(item.color)}">
        <span class="dot" aria-hidden="true"></span>
        <span>${esc(item.label)}</span>
      </button>`).join('');
  }
  buildPills(projPills, PROJECT_STATIONS);
  buildPills(expPills, EXPERIENCE_STATIONS);

  const allPills = [...document.querySelectorAll('.pill[data-station]')];

  function setActiveNav(id) {
    const isProjList = id === 'projects';
    const isExpList = id === 'experience';
    const isOver = id === 'overview';
    navBtns.forEach((b) => {
      const target = b.dataset.nav;
      b.setAttribute('aria-pressed', String((target === 'overview' && isOver) || (target === 'projects' && isProjList) || (target === 'experience' && isExpList)));
    });
    allPills.forEach((p) => {
      if (p.dataset.station === id) p.setAttribute('aria-current', 'location');
      else p.removeAttribute('aria-current');
    });
  }

  let activeId = 'overview';
  let cleanup = null;

  function render(id, opts = {}) {
    if (cleanup) { cleanup(); cleanup = null; }
    activeId = id;
    setActiveNav(id);
    if (!opts.preserveScroll) inspector.scrollTop = 0;

    if (id === 'overview') body.innerHTML = renderOverview();
    else if (id === 'projects') body.innerHTML = renderProjectsList();
    else if (id === 'experience') body.innerHTML = renderExperienceList();
    else if (id === 'opensight') body.innerHTML = renderOpenSight();
    else if (id === 'wildfire') body.innerHTML = renderWildfire();
    else if (id === 'algae') body.innerHTML = renderAlgae();
    else if (id === 'serenade') body.innerHTML = renderSerenade();
    else if (E[id]) body.innerHTML = renderExperience(E[id]);

    wireInspector(id);
  }

  function renderOverview() {
    const edu = C.education[0];
    return `
      <div class="ins-head">
        <h2>Valley Overview</h2>
        <span class="ins-tag mono">4 projects · 6 roles</span>
      </div>
      <p class="ins-copy">${esc(cp.person?.story || C.person.summary)}</p>
      <ul class="proof-list" aria-label="Key proof points">
        <li><button type="button" class="proof-btn" data-jump="opensight"><span class="proof-fig">Top 3 NA</span><span class="proof-desc">OpenSight multi-agent voice assistant (under 60s vs ~10 min, GDG 2026)</span></button></li>
        <li><button type="button" class="proof-btn" data-jump="comsail"><span class="proof-fig">74x to 1.07x</span><span class="proof-desc">CoMSAIL Lab 3D turbulence diffusion seam error across 64 test volumes</span></button></li>
        <li><button type="button" class="proof-btn" data-jump="vt-nlp"><span class="proof-fig">40%+ MAP</span><span class="proof-desc">Virginia Tech NLP Lab recommendation pipeline serving 45,000 users</span></button></li>
        <li><button type="button" class="proof-btn" data-jump="nomic"><span class="proof-fig">250,000+</span><span class="proof-desc">Monthly active users on Nomic AI embedding visualization infra</span></button></li>
        <li><button type="button" class="proof-btn" data-jump="stealth-edtech"><span class="proof-fig">900ms to 500ms</span><span class="proof-desc">Backend pipeline latency cut as founding engineer at stealth EdTech</span></button></li>
        <li><button type="button" class="proof-btn" data-jump="algae"><span class="proof-fig">0.58–0.64</span><span class="proof-desc">Honest cross-state ROC-AUC on toxic algal bloom detection</span></button></li>
      </ul>
      <p class="ins-meta"><b>${esc(edu.school)}</b>, ${esc(edu.degree)}, ${esc(edu.graduation)}. ${esc(edu.note)}</p>
      <p class="ins-meta">Select any station above or click a landmark in the valley to inspect the work.</p>
    `;
  }

  function renderProjectsList() {
    return `
      <div class="ins-head">
        <h2>Projects &amp; Research</h2>
        <span class="ins-tag mono">${C.projects.length} stations</span>
      </div>
      <p class="ins-sub">Click a project to fly to its station in the valley and inspect its pipeline.</p>
      <div class="list-cards">
        ${C.projects.map((p) => {
          const c = cp.projects?.[p.id] || {};
          return `
            <article class="list-card">
              <div class="list-card-head">
                <h3>${esc(p.name)}</h3>
                <span class="ins-tag mono">${esc(p.tag)}</span>
              </div>
              <p>${esc(c.short || p.oneLine)}</p>
              <div class="btn-row">
                <button type="button" class="act primary" data-jump="${esc(p.id)}">Fly to station</button>
                ${p.links?.repo || p.url ? `<a class="act" href="${esc(p.links?.repo || p.url)}" target="_blank" rel="noopener">GitHub</a>` : ''}
              </div>
            </article>`;
        }).join('')}
      </div>`;
  }

  function renderExperienceList() {
    return `
      <div class="ins-head">
        <h2>Experience Landmarks</h2>
        <span class="ins-tag mono">${C.experience.length} buildings</span>
      </div>
      <p class="ins-sub">Each role maps to a building in the valley delta. Select one to fly there.</p>
      <div class="list-cards">
        ${C.experience.map((e) => {
          const c = cp.experience?.[e.id] || {};
          return `
            <article class="list-card">
              <div class="list-card-head">
                <h3>${esc(e.org)}</h3>
                <span class="ins-tag mono">${esc(e.dates)}</span>
              </div>
              <p><b>${esc(e.role)}.</b> ${esc(c.short || e.text)}</p>
              <button type="button" class="act primary" data-jump="${esc(e.id)}">Fly to building</button>
            </article>`;
        }).join('')}
      </div>`;
  }

  function renderOpenSight() {
    const p = P.opensight;
    const c = cp.projects?.opensight || {};
    const stage = api.getOpenSightStage ? api.getOpenSightStage() : 0;
    const soundOn = api.isOpenSightSoundOn ? api.isOpenSightSoundOn() : false;
    return `
      <div class="ins-head">
        <h2>${esc(p.name)}</h2>
        <span class="ins-tag mono">${esc(p.tag)}</span>
      </div>
      <p class="ins-lede">${esc(c.line || p.oneLine)}</p>
      <div class="lab-box" data-gl-only>
        <p class="lab-title">Interactive Window Re-enactment</p>
        <div class="stage-grid" role="group" aria-label="OpenSight demo stages">
          ${OS_STAGES.map((label, i) => `<button type="button" class="stage-btn" data-os-stage="${i}" aria-pressed="${stage === i}">${esc(label)}</button>`).join('')}
        </div>
        <div class="btn-row">
          <button type="button" class="act primary" id="os-ins-replay">Replay</button>
          <button type="button" class="act" id="os-ins-sound" aria-pressed="${soundOn}">${soundOn ? 'Sound on' : 'Sound off'}</button>
          <button type="button" class="act" id="os-ins-back">Overview (Esc)</button>
        </div>
        <p class="lab-note">Mapped live onto the town house window via projective matrix3d homography.</p>
      </div>
      <p class="ins-copy">${esc(c.story || p.why)}</p>
      <ul class="fact-list">
        <li>Completed four-step web task in <b>under 60s</b> vs <b>~10 min</b> with NVDA and no prior training.</li>
        <li>All <b>20 of 20</b> testers completed the four-step task without help (simulated visual impairment).</li>
        <li>Problem validated with the <b>Blind Institute of Technology</b> and the <b>Virginia Department for the Blind and Vision Impaired</b>.</li>
        <li>Cross-agent memory carries context from Research into Shopping.</li>
      </ul>
      <p class="ins-meta"><b>Pipeline:</b> ${esc(p.pipeline.join(' -> '))}</p>
      <p class="ins-meta"><b>Stack:</b> ${esc(p.stack.join(', '))}</p>
      <div class="btn-row">
        <a class="act primary" href="${esc(p.links.repo)}" target="_blank" rel="noopener">GitHub Repo</a>
        <a class="act" href="${esc(p.links.demo)}" target="_blank" rel="noopener">Demo Video</a>
      </div>`;
  }

  function renderWildfire() {
    const p = P.wildfire;
    const c = cp.projects?.wildfire || {};
    const ws = api.getWindState ? api.getWindState() : { deg: 337, kmh: 14, model: true, pixels375: true };
    return `
      <div class="ins-head">
        <h2>${esc(p.name)}</h2>
        <span class="ins-tag mono">${esc(p.tag)}</span>
      </div>
      <p class="ins-lede">${esc(c.line || p.oneLine)}</p>
      <div class="lab-box" data-gl-only>
        <p class="lab-title">Causal Fire &amp; Forecast Lab</p>
        <div class="btn-row">
          <button type="button" class="act signal" id="wf-ignite">Run Forecast Divergence</button>
          <button type="button" class="act" id="wf-pixels" aria-pressed="${ws.pixels375}">375m VIIRS Pixels</button>
          <button type="button" class="act" id="wf-model" aria-pressed="${ws.model}">Forecast Lines</button>
        </div>
        <div class="slider-row">
          <label for="wf-angle">Wind angle</label>
          <input type="range" id="wf-angle" min="0" max="355" step="5" value="${ws.deg}">
          <span class="slider-val mono" id="wf-angle-val">${ws.deg}°</span>
        </div>
        <div class="slider-row">
          <label for="wf-speed">Wind speed</label>
          <input type="range" id="wf-speed" min="0" max="39" step="1" value="${ws.kmh}">
          <span class="slider-val mono" id="wf-speed-val">${ws.kmh} km/h</span>
        </div>
        <div class="btn-row">
          <button type="button" class="act" data-wind-preset="315">NW</button>
          <button type="button" class="act" data-wind-preset="45">NE</button>
          <button type="button" class="act" data-wind-preset="90">E</button>
          <button type="button" class="act" data-wind-preset="135">SE</button>
          <button type="button" class="act" id="wf-step">Step 1 h</button>
          <button type="button" class="act" id="wf-reset">Reset</button>
        </div>
        <div class="key-strip">
          <span><i class="key-swatch" style="background:#FF6A1A"></i>375 m pixel</span>
          <span><i class="key-swatch" style="background:#8A3A2C"></i>Burn scar</span>
          <span><i class="key-line"></i>+1, +2, +3 h forecast</span>
        </div>
        <p class="lab-note">Stochastic 375 m fire pixels diverge visibly from the deterministic Huygens arrival forecast.</p>
      </div>
      <p class="ins-copy">${esc(c.story || '')}</p>
      <ul class="fact-list">${p.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <p class="ins-meta"><b>Stack:</b> ${esc(p.stack.join(', '))}. ${esc(c.status || '')}</p>`;
  }

  function renderAlgae() {
    const p = P.algae;
    const c = cp.projects?.algae || {};
    const modisOn = api.getModis ? api.getModis() : false;
    const M = p.metrics || [];
    const m0 = M[0] || {};
    return `
      <div class="ins-head">
        <h2>${esc(p.name)}</h2>
        <span class="ins-tag mono">${esc(p.tag)}</span>
      </div>
      <p class="ins-lede">${esc(c.line || p.oneLine)}</p>
      <div class="lab-box" data-gl-only>
        <p class="lab-title">Sensor Resolution &amp; Runoff Lab</p>
        <div class="btn-row">
          <button type="button" class="act primary" id="al-modis" aria-pressed="${modisOn}">500 m MODIS Mixed-Pixel Overlay</button>
          <button type="button" class="act" id="al-rain">Rain Runoff Pulse</button>
          <button type="button" class="act" id="al-step">Step 1 h</button>
        </div>
        <div class="key-strip">
          <span><i class="key-swatch" style="background:#1B3A52"></i>Lake</span>
          <span><i class="key-swatch" style="background:#69A84B"></i>Bloom</span>
          <span><i class="key-swatch" style="background:#f5d54d"></i>Mixed land + water pixel</span>
        </div>
        <p class="lab-note">Rain carries ridge ash down streams into the Finger Lake. MODIS 500 m hatched pixels mix shore and water.</p>
      </div>
      <figure class="lab-box auc" id="auc">
        <p class="lab-title">Validation Split Honesty Gauge</p>
        <div class="split" role="radiogroup" aria-label="Validation data split">
          <button type="button" role="radio" aria-checked="true" data-split="0">Folds share states</button>
          <button type="button" role="radio" aria-checked="false" data-split="1">New states held out</button>
          <button type="button" role="radio" aria-checked="false" data-split="2">Cross-state band</button>
        </div>
        <svg viewBox="0 0 420 92" class="gauge" aria-hidden="true">
          <defs><pattern id="stip" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.9" fill="#1B3A52"/></pattern></defs>
          <line x1="20" y1="60" x2="400" y2="60" class="axis"/>
          ${[0.4, 0.5, 0.6, 0.7, 0.8].map((x) => `<line x1="${ax(x)}" y1="56" x2="${ax(x)}" y2="64" class="axis"/><text x="${ax(x)}" y="80" class="tick">${x.toFixed(1)}</text>`).join('')}
          <line x1="${ax(0.5)}" y1="18" x2="${ax(0.5)}" y2="60" class="chance"/><text x="${ax(0.5) + 4}" y="24" class="note">chance</text>
          <rect id="band" x="${ax(0.58)}" y="34" width="${ax(0.64) - ax(0.58)}" height="26" fill="url(#stip)" class="band"/>
          <g id="needle"><line x1="0" y1="16" x2="0" y2="60" class="needle"/><circle cx="0" cy="60" r="4.5" class="hub"/></g>
        </svg>
        <p class="auc-read" aria-live="polite"><span class="fig" id="auc-v">${esc(m0.value)}</span> <span id="auc-l">${esc(m0.label)}, ${esc(m0.verdict)}.</span></p>
        <p class="lab-note" id="auc-why">${esc(p.facts[1] || '')}</p>
      </figure>
      <p class="ins-copy">${esc(c.story || '')}</p>
      <ul class="fact-list">${p.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <p class="ins-meta">${esc(p.method.label)}. Holdout CI: ${esc(p.method.holdoutCI)}. ${esc(p.method.gap)}.</p>
      <div class="btn-row">
        <a class="act primary" href="${esc(p.links.repo)}" target="_blank" rel="noopener">GitHub Repo</a>
      </div>`;
  }

  function renderSerenade() {
    const p = P.serenade;
    const c = cp.projects?.serenade || {};
    const stages = [
      { title: '1. Listener context', detail: 'Reads activity context and Spotify playback signals to determine listener state, such as running.' },
      { title: '2. Ad selection (Chalk)', detail: 'Chalk selects a matching ad voice track for the listener situation and passes it as a pipeline parameter.' },
      { title: '3. Droid pipeline', detail: 'Factory Droid loop processes the song ending and synthesizes instrumental backing directly from the track.' },
      { title: '4. Mixed audio out', detail: 'Outputs one continuous audio file where the ad resolves naturally at the end of the song.' }
    ];
    return `
      <div class="ins-head">
        <h2>${esc(p.name)}</h2>
        <span class="ins-tag mono">${esc(p.tag)}</span>
      </div>
      <p class="ins-lede">${esc(c.line || p.oneLine)}</p>
      <div class="lab-box">
        <p class="lab-title">Audio Transition Pipeline</p>
        <div class="stage-grid" role="group" aria-label="Serenade pipeline stages">
          ${stages.map((s, i) => `<button type="button" class="stage-btn" data-ser-stage="${i}" aria-pressed="${i === 0}">${esc(s.title)}</button>`).join('')}
        </div>
        <p class="ins-copy" id="ser-detail" style="margin-top:8px;margin-bottom:0">${esc(stages[0].detail)}</p>
      </div>
      <p class="ins-copy">${esc(c.story || '')}</p>
      <ul class="fact-list">${p.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <p class="ins-meta"><b>Stack:</b> ${esc(p.stack.join(', '))}. ${esc(c.status || '')}</p>`;
  }

  function renderExperience(e) {
    const c = cp.experience?.[e.id] || {};
    let artifact = '';
    if (e.id === 'comsail') {
      artifact = `
        <div class="lab-box">
          <p class="lab-title">64³ Chunk Boundary Seam Comparison</p>
          <div class="seam-grid">
            <div class="seam-card" id="seam-before">
              <svg viewBox="0 0 120 68" aria-hidden="true">
                <rect x="2" y="2" width="56" height="64" fill="#DCE6EC" stroke="#0F1B24" stroke-width="1"/>
                <rect x="62" y="2" width="56" height="64" fill="#C4AD86" stroke="#0F1B24" stroke-width="1"/>
                <path d="M12 18 Q30 8 56 26 M12 42 Q34 52 56 36" fill="none" stroke="#1B3A52" stroke-width="2"/>
                <path d="M62 12 Q86 24 110 14 M62 50 Q88 38 110 52" fill="none" stroke="#8A3A2C" stroke-width="2"/>
                <line x1="59" y1="0" x2="59" y2="68" stroke="#FF6A1A" stroke-width="2.5" stroke-dasharray="3 2"/>
              </svg>
              <b>Baseline: <span class="fig">74x</span></b>
              <span>Visible seam discontinuity</span>
            </div>
            <div class="seam-card active" id="seam-after">
              <svg viewBox="0 0 120 68" aria-hidden="true">
                <rect x="2" y="2" width="116" height="64" fill="#DCE6EC" stroke="#0F1B24" stroke-width="1"/>
                <path d="M10 22 Q45 10 60 22 T110 22 M10 46 Q45 34 60 46 T110 46" fill="none" stroke="#1B3A52" stroke-width="2"/>
                <line x1="60" y1="2" x2="60" y2="66" stroke="rgba(15,27,36,0.25)" stroke-width="1" stroke-dasharray="2 2"/>
              </svg>
              <b>3D Diffusion: <span class="fig">1.07x</span></b>
              <span>Across 64 test volumes</span>
            </div>
          </div>
          <p class="lab-note">A training methodology that removes seams completely costs ~15% accuracy at large scale.</p>
        </div>`;
    } else if (e.id === 'stealth-edtech') {
      artifact = `
        <div class="lab-box">
          <p class="lab-title">Real-Time Latency Race (900ms vs 500ms)</p>
          <figure class="race" id="race">
            <div class="lane"><span class="lbl">Before</span><span class="track"><i data-ms="900"></i></span><span class="fig">900ms</span></div>
            <div class="lane"><span class="lbl">After</span><span class="track"><i class="opt" data-ms="500"></i></span><span class="fig">500ms</span></div>
          </figure>
          <div class="btn-row">
            <button type="button" class="act signal" id="race-go">Run 900ms vs 500ms Race</button>
          </div>
          <p class="lab-note" id="race-out" aria-live="polite">Syncs with pulse rings on the 3D tower in the town delta.</p>
        </div>`;
    } else if (e.metric) {
      const m = e.metric;
      artifact = `
        <div class="lab-box">
          <p class="lab-title">${esc(m.label)}</p>
          <p class="ins-lede" style="margin:0"><span class="fig">${esc(m.from ? `${m.from} to ${m.to}` : m.value)}</span>${m.extra ? ` (${esc(m.extra)})` : ''}</p>
        </div>`;
    }

    return `
      <div class="ins-head">
        <h2>${esc(e.org)}</h2>
        <span class="ins-tag mono">${esc(e.dates)}</span>
      </div>
      <p class="ins-sub"><b>${esc(e.role)}</b>${e.orgNote ? ` · ${esc(e.orgNote)}` : ''}${e.location ? ` · ${esc(e.location)}` : ''}</p>
      <p class="ins-copy">${esc(c.story || c.line || e.text)}</p>
      ${artifact}
      ${e.bullets ? `<ul class="fact-list">${e.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
      ${e.earlier ? `<p class="ins-meta"><b>Earlier (${esc(e.earlier.dates)}):</b> ${esc(e.earlier.role)}. ${(e.earlierBullets || []).map(esc).join(' ')}</p>` : ''}
      ${e.note ? `<p class="ins-meta">${esc(e.note)}</p>` : ''}
      <div class="btn-row">
        <button type="button" class="act" id="exp-overview">Back to Overview</button>
      </div>`;
  }

  function wireInspector(id) {
    body.querySelectorAll('[data-jump]').forEach((b) => {
      b.addEventListener('click', () => api.selectStation(b.dataset.jump));
    });

    if (id === 'opensight') {
      body.querySelectorAll('[data-os-stage]').forEach((b) => {
        b.addEventListener('click', () => api.jumpOpenSightStage(+b.dataset.osStage));
      });
      body.querySelector('#os-ins-replay')?.addEventListener('click', () => api.replayOpenSight());
      body.querySelector('#os-ins-sound')?.addEventListener('click', (e) => {
        const on = api.toggleOpenSightSound();
        e.currentTarget.setAttribute('aria-pressed', String(on));
        e.currentTarget.textContent = on ? 'Sound on' : 'Sound off';
      });
      body.querySelector('#os-ins-back')?.addEventListener('click', () => api.selectStation('overview'));
    }

    if (id === 'wildfire') {
      const ang = body.querySelector('#wf-angle');
      const angVal = body.querySelector('#wf-angle-val');
      const spd = body.querySelector('#wf-speed');
      const spdVal = body.querySelector('#wf-speed-val');
      const applyWind = () => {
        const d = +ang.value, k = +spd.value;
        angVal.textContent = `${d}°`;
        spdVal.textContent = `${k} km/h`;
        api.setWindPolar(d, k);
      };
      ang?.addEventListener('input', applyWind);
      spd?.addEventListener('input', applyWind);
      body.querySelectorAll('[data-wind-preset]').forEach((b) => {
        b.addEventListener('click', () => {
          ang.value = b.dataset.windPreset;
          if (+spd.value < 10) spd.value = 16;
          applyWind();
        });
      });
      body.querySelector('#wf-ignite')?.addEventListener('click', () => api.runForecastDivergence());
      body.querySelector('#wf-pixels')?.addEventListener('click', (e) => {
        const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
        e.currentTarget.setAttribute('aria-pressed', String(on));
        api.setViirsPixels(on);
      });
      body.querySelector('#wf-model')?.addEventListener('click', (e) => {
        const on = api.toggleModel();
        e.currentTarget.setAttribute('aria-pressed', String(on));
      });
      body.querySelector('#wf-step')?.addEventListener('click', () => api.stepHour());
      body.querySelector('#wf-reset')?.addEventListener('click', () => api.resetValley());
    }

    if (id === 'algae') {
      body.querySelector('#al-modis')?.addEventListener('click', (e) => {
        const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
        e.currentTarget.setAttribute('aria-pressed', String(on));
        api.setModis(on);
      });
      body.querySelector('#al-rain')?.addEventListener('click', () => api.pulseRainRunoff());
      body.querySelector('#al-step')?.addEventListener('click', () => api.stepHour());

      const split = [...body.querySelectorAll('[data-split]')];
      const needle = body.querySelector('#needle');
      const band = body.querySelector('#band');
      const aucV = body.querySelector('#auc-v');
      const aucL = body.querySelector('#auc-l');
      const aucWhy = body.querySelector('#auc-why');
      const M = P.algae.metrics || [];
      const nv = new GaugeSpring(0.761, 160, 0.62);
      let nraf = 0, nlast = 0;

      const drawNeedle = () => needle?.setAttribute('transform', `translate(${ax(nv.v).toFixed(2)} 0)`);
      const tickNeedle = (t) => {
        const dt = Math.min(0.033, (t - nlast) / 1000);
        nlast = t;
        nv.step(dt);
        drawNeedle();
        if (!nv.rest(1e-4)) nraf = requestAnimationFrame(tickNeedle);
        else { nv.snap(); drawNeedle(); nraf = 0; }
      };
      const setSplit = (i, announce) => {
        split.forEach((b, k) => { b.setAttribute('aria-checked', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
        const m = M[i] || {};
        nv.to = i === 2 ? 0.61 : parseFloat(m.value);
        aucV.textContent = m.value;
        aucL.textContent = `${m.label}, ${m.verdict}.`;
        aucWhy.textContent = P.algae.facts[i + 1] || '';
        band.classList.toggle('on', i === 2);
        needle.classList.toggle('band-mode', i === 2);
        if (api.reduce.matches) { nv.snap(); drawNeedle(); }
        else if (!nraf) { nlast = performance.now(); nraf = requestAnimationFrame(tickNeedle); }
        if (announce) api.say(`${m.label}: ${m.value}, ${m.verdict}.`);
      };
      split.forEach((b, i) => {
        b.addEventListener('click', () => setSplit(i, true));
        b.addEventListener('keydown', (e) => {
          const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
          if (d) { e.preventDefault(); const k = (i + d + 3) % 3; split[k].focus(); setSplit(k, true); }
        });
      });
      setSplit(0, false);
      drawNeedle();
      cleanup = () => { if (nraf) cancelAnimationFrame(nraf); };
    }

    if (id === 'serenade') {
      const details = [
        'Reads activity context and Spotify playback signals to determine listener state, such as running.',
        'Chalk selects a matching ad voice track for the listener situation and passes it as a pipeline parameter.',
        'Factory Droid loop processes the song ending and synthesizes instrumental backing directly from the track.',
        'Outputs one continuous audio file where the ad resolves naturally at the end of the song.'
      ];
      const btns = [...body.querySelectorAll('[data-ser-stage]')];
      const detailEl = body.querySelector('#ser-detail');
      btns.forEach((b) => {
        b.addEventListener('click', () => {
          const i = +b.dataset.serStage;
          btns.forEach((x, k) => x.setAttribute('aria-pressed', String(k === i)));
          detailEl.textContent = details[i];
        });
      });
    }

    if (id === 'stealth-edtech') {
      const raceBtn = body.querySelector('#race-go');
      let raceTimers = [];
      const runRace = () => {
        raceTimers.forEach(clearTimeout);
        raceTimers = [];
        api.triggerTowerRings?.();
        const bars = [...body.querySelectorAll('#race i')];
        const out = body.querySelector('#race-out');
        bars.forEach((b) => { b.style.transition = 'none'; b.style.transform = 'scaleX(0)'; });
        out.textContent = 'Running 900ms and 500ms pipelines...';
        if (api.reduce.matches) {
          bars.forEach((b) => { b.style.transform = 'scaleX(1)'; });
          out.textContent = 'Optimized pipeline finished in 500ms. Baseline finished in 900ms.';
          return;
        }
        requestAnimationFrame(() => requestAnimationFrame(() => bars.forEach((b) => {
          const ms = +b.dataset.ms;
          b.style.transition = `transform ${ms}ms linear`;
          b.style.transform = 'scaleX(1)';
          raceTimers.push(setTimeout(() => {
            if (ms === 500) out.textContent = 'Optimized pipeline finished in 500ms.';
            else out.textContent += ' Baseline finished in 900ms.';
          }, ms));
        })));
      };
      raceBtn?.addEventListener('click', runRace);
      cleanup = () => raceTimers.forEach(clearTimeout);
    }

    body.querySelector('#exp-overview')?.addEventListener('click', () => api.selectStation('overview'));
  }

  function syncOpenSightStage(idx) {
    if (activeId !== 'opensight') return;
    body.querySelectorAll('[data-os-stage]').forEach((b) => {
      b.setAttribute('aria-pressed', String(+b.dataset.osStage === idx));
    });
  }

  function ax(x) { return 20 + ((x - 0.35) / 0.5) * 380; }

  return {
    render,
    active: () => activeId,
    syncOpenSightStage
  };
}
