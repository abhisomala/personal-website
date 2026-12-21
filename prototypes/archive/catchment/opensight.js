// OpenSight: one camera move from orbit to a street to a screen in a front window, never a cut.
// The screen is real DOM, mapped onto the 3D window with a projective (matrix3d) transform every frame.
// On it, a re-enactment of the recorded four-sentence demo runs on a copy of the app's own UI.
import * as THREE from 'three';
import { projects, copy } from '../../shared/content.js';

const OS = projects.find((p) => p.id === 'opensight');
const L = Math.log;

// The four sentences from the recorded demo (repo DEMO.md). Replies are the brand-free placeholders written for
// the README animation, marked illustrative on screen. Page contents are mock pages on example domains.
const SCRIPT = [
  { say: 'Find me research on omega-3 and brain health', agent: 'RESEARCH', status: 'searching research papers', page: 'papers', query: 'omega-3 brain health',
    reply: 'Got two papers. First is “Omega-3 fatty acids and cognitive function,” and second is “DHA supplementation and memory in adults.” Want to know more about either?', memory: 'omega-3' },
  { say: 'Can you find me a supplement for that under $30', agent: 'SHOPPING', status: 'searching Amazon', page: 'store', query: 'omega-3 fish oil', constraint: 'under $30',
    reply: 'Got three options. Omega-3 Fish Oil 120 softgels at 18.99, Triple-Strength Omega-3 at 24.50, or Wild Fish Oil + Vitamin D at 27.95. Which one?' },
  { say: 'Open the first one', agent: 'SHOPPING', status: 'searching Amazon', page: 'product', reply: 'Opening the first one and reading the page…' },
  { say: 'What are the ingredients', agent: 'GENERAL', status: 'thinking', page: 'product', reply: 'Fish oil concentrate, EPA, DHA, gelatin, glycerin, and vitamin E.' },
];
const STEPS = { titles: ['Classify intent', 'Extract constraints', 'Route to agent', 'Execute task', 'Generate response'],
  active: ['Classifying user intent', 'Extracting user constraints', 'Selecting specialist agent', 'Executing task with agent', 'Composing spoken response'],
  done: ['Intent identified', 'Constraints extracted', 'Routed to agent', 'Task executed', 'Response generated'] };
const AGENTS = [['BRAIN', 'routing requests'], ['SHOPPING', 'scanning options'], ['CALENDAR', 'checking schedules'], ['RESEARCH', 'pulling sources'], ['GENERAL', 'composing responses']];

export function createOpenSight(ctx, { say }) {
  const { rig, camera, town, reduce, heightAt, S } = ctx;
  const el = document.getElementById('screen');
  const story = copy?.projects?.opensight || {};
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', 'OpenSight, illustrative re-enactment of the recorded demo');
  el.innerHTML = `
  <div class="os-desk">
    <section class="os-browser" aria-label="Browser the agent operates (mock pages)">
      <div class="os-bar"><span class="os-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="os-url mono" id="os-url">about:blank</span></div>
      <div class="os-page" id="os-page"><p class="os-blank">The agent opens pages here.</p></div>
      <div class="os-finder" id="os-finder" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    </section>
    <section class="os-app" aria-label="OpenSight app">
      <header class="os-head"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><div><b>OpenSight</b><span class="mono">Technology that Adapts to You</span></div></header>
      <div class="os-talk">
        <p class="os-k">YOU</p><p class="os-you" id="os-you">Speak and your words will appear here…</p>
        <p class="os-k">OPENSIGHT</p><p class="os-out" id="os-out" aria-live="polite">Response will appear here…</p>
      </div>
      <div class="os-side">
        <ul class="os-agents" id="os-agents">${AGENTS.map(([a, d]) => `<li data-a="${a}"><b>${a}</b><span class="mono">${d}</span></li>`).join('')}</ul>
        <div class="os-flow"><p><b>REASONING FLOW</b><span class="mono" id="os-count">0 / 5</span></p>
          <ol id="os-steps">${STEPS.titles.map((t) => `<li><b>${t}</b><span>Waiting for request</span></li>`).join('')}</ol></div>
        <p class="os-mem mono" id="os-mem" hidden></p>
      </div>
      <div class="os-mic"><span class="os-state mono" id="os-state">IDLE</span><span class="os-micb" aria-hidden="true"></span></div>
      <ol class="os-pipe mono" id="os-pipe" aria-label="Pipeline">${OS.pipeline.map((s) => `<li>${s}</li>`).join('')}</ol>
    </section>
  </div>
  <footer class="os-foot">
    <p>Illustrative re-enactment of our recorded demo, played back here. The real system hears through Deepgram, routes with Gemini on Vertex AI, drives the browser with Playwright and speaks with Google Cloud TTS. ${story.team || ''}</p>
    <div class="os-btns"><button type="button" id="os-replay">Replay</button><button type="button" id="os-sound" aria-pressed="false">Sound off</button><button type="button" id="os-back">Back to the valley</button></div>
  </footer>`;
  el.hidden = true;
  const $ = (s) => el.querySelector(s);
  const page = $('#os-page'), url = $('#os-url'), you = $('#os-you'), out = $('#os-out'), stateEl = $('#os-state'), steps = [...el.querySelectorAll('#os-steps li')];
  const agents = Object.fromEntries([...el.querySelectorAll('#os-agents li')].map((li) => [li.dataset.a, li]));
  const pipe = [...el.querySelectorAll('#os-pipe li')], count = $('#os-count'), mem = $('#os-mem'), finder = $('#os-finder');

  let sound = false;
  $('#os-sound').addEventListener('click', (e) => { sound = !sound; e.currentTarget.setAttribute('aria-pressed', sound); e.currentTarget.textContent = sound ? 'Sound on' : 'Sound off'; if (!sound) speechSynthesis?.cancel(); });
  $('#os-replay').addEventListener('click', () => run());
  $('#os-back').addEventListener('click', () => back());

  // ---------- geometry: which CSS size the screen has, and where the camera ends ----------
  let cssW = 1100, cssH = 690;
  function size() {
    const W = innerWidth, H = innerHeight;
    if (W >= H) { cssW = Math.min(1180, W - 72); cssH = Math.min(cssW / 1.62, H - 150); cssW = Math.min(cssW, cssH * 1.75); }
    else { cssW = W - 20; cssH = Math.min(H - 150, cssW * 1.95); }
    el.style.width = cssW + 'px'; el.style.height = cssH + 'px';
    el.classList.toggle('tall', cssH > cssW);
    town.setWindow(cssW / cssH);
  }
  function finalDistance() {
    const fov = (camera.fov * Math.PI) / 180, h = town.screen.h;
    return (h / 2) / Math.tan(fov / 2) * (innerHeight / cssH);
  }
  function keys() {
    const sc = town.screen, az = sc.az, cx = sc.center.x, cz = sc.center.z;
    const lift = sc.center.y - heightAt(cx, cz);
    return [
      { tx: cx, tz: cz, lift: 0, ld: L(0.07), az: az + 0.75, pitch: 0.9 },
      { tx: cx, tz: cz, lift: 0, ld: L(0.0055), az: az + 0.42, pitch: 0.52 },
      { tx: cx, tz: cz, lift, ld: L(0.00042), az: az + 0.1, pitch: 0.1 },
      { tx: cx, tz: cz, lift, ld: L(finalDistance()), az, pitch: 0 },
    ];
  }

  let flying = false, arrived = false, path = null;
  function fly() {
    size();
    el.hidden = false; el.inert = true;
    path = rig.fly(keys(), { speed: 1.15, reduce: reduce.matches, tag: 'opensight', onArrive: (end) => { flying = false; if (end === 'end') arrive(); else leave(); } });
    flying = true; arrived = false;
    document.body.classList.add('os-on');
    say('Flying down to the town, to a screen in a front window, where OpenSight runs a web task.');
  }
  function arrive() {
    arrived = true; el.inert = false; el.classList.add('live');
    setTimeout(() => $('#os-replay').focus({ preventScroll: true }), 50);
    say('At the screen. An illustrative re-enactment of the OpenSight demo is playing. Press Escape to fly back to the valley.');
    run();
  }
  function leave() { stopRun(); arrived = false; el.inert = true; el.classList.remove('live'); document.body.classList.remove('os-on'); el.hidden = true; }
  function back() {
    stopRun(); arrived = false; el.inert = true; el.classList.remove('live');
    if (rig.path) { rig.retrace(reduce.matches); flying = true; }
    else { const r = rig.retrace(reduce.matches); if (r) { flying = true; rig.path.onArrive = () => { flying = false; leave(); }; } else leave(); }
    say('Flying back to the valley.');
    document.querySelector('.place[data-id="opensight"]')?.focus({ preventScroll: true });
  }

  // ---------- per-frame: map the DOM onto the window ----------
  const v = new THREE.Vector3(), corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let amt = 0;
  function frame() {
    const sc = town.screen;
    const d = camera.position.distanceTo(sc.center);
    const near = finalDistance();
    amt = Math.min(1, Math.max(0, (L(0.06) - L(d)) / (L(0.06) - L(near))));
    if (el.hidden) return;
    const hw = sc.w / 2, hh = sc.h / 2;
    corners[0].copy(sc.center).addScaledVector(sc.right, -hw).addScaledVector(sc.up, hh);
    corners[1].copy(sc.center).addScaledVector(sc.right, hw).addScaledVector(sc.up, hh);
    corners[2].copy(sc.center).addScaledVector(sc.right, hw).addScaledVector(sc.up, -hh);
    corners[3].copy(sc.center).addScaledVector(sc.right, -hw).addScaledVector(sc.up, -hh);
    const pts = [];
    for (const c of corners) {
      v.copy(c).applyMatrix4(camera.matrixWorldInverse); if (v.z > -1e-9) { el.style.opacity = 0; return; }
      v.copy(c).project(camera); pts.push([(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]);
    }
    const ph = Math.hypot(pts[3][0] - pts[0][0], pts[3][1] - pts[0][1]);
    const o = Math.min(1, Math.max(0, (ph - 30) / 90));
    el.style.opacity = o.toFixed(3);
    el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    el.style.transform = homography(cssW, cssH, pts);
    town.glow.visible = o < 0.99;
  }

  // ---------- the re-enactment ----------
  let runId = 0, timers = [];
  const wait = (ms, id) => new Promise((res, rej) => { const t = setTimeout(() => (id === runId ? res() : rej('cancel')), reduce.matches ? Math.min(ms, 250) : ms); timers.push(t); });
  function stopRun() { runId++; timers.forEach(clearTimeout); timers = []; speechSynthesis?.cancel(); }
  function setStage(i) { pipe.forEach((p, k) => p.classList.toggle('on', k === i)); }
  function setAgent(a) { for (const [k, li] of Object.entries(agents)) li.classList.toggle('on', k === a); }
  function setStep(i, st) { const li = steps[i]; li.dataset.s = st; li.querySelector('span').textContent = st === 'active' ? STEPS.active[i] : st === 'done' ? STEPS.done[i] : 'Waiting for request'; count.textContent = `${steps.filter((s) => s.dataset.s === 'done').length} / 5`; }
  function speak(t) { if (sound && 'speechSynthesis' in window) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = 1.05; speechSynthesis.speak(u); } }
  function aim(target) {
    if (!target) { finder.classList.remove('on'); return; }
    const pr = el.querySelector('.os-browser').getBoundingClientRect(), r = target.getBoundingClientRect();
    // rects are in screen space after the 3D transform; convert back to the element's own CSS pixels
    const k = cssW / el.getBoundingClientRect().width;
    const x = (r.left - pr.left) * k - 6, y = (r.top - pr.top) * k - 6, w = r.width * k + 12, h = r.height * k + 12;
    finder.style.transform = `translate(${x}px,${y}px)`; finder.style.width = w + 'px'; finder.style.height = h + 'px'; finder.classList.add('on');
  }
  async function typeInto(node, text, id, ms = 34) { node.textContent = ''; for (const ch of text) { node.textContent += ch; await wait(ms, id); } }

  function render(kind, sc) {
    if (kind === 'papers') {
      url.textContent = 'papers.example/search?q=omega-3+brain+health';
      page.innerHTML = `<div class="pg"><div class="pg-search"><span class="pg-q" id="pg-q"></span></div>
        <ol class="pg-results"><li><a>Omega-3 fatty acids and cognitive function</a><span>Review article</span></li><li><a>DHA supplementation and memory in adults</a><span>Randomized trial</span></li></ol><p class="pg-note">Mock results page. Titles from the README animation, illustrative.</p></div>`;
    } else if (kind === 'store') {
      url.textContent = 'store.example/s?k=omega-3+fish+oil';
      page.innerHTML = `<div class="pg"><div class="pg-search"><span class="pg-q" id="pg-q"></span></div>
        <ol class="pg-results shop"><li><a>Omega-3 Fish Oil, 120 softgels</a><b class="mono">$18.99</b></li><li><a>Triple-Strength Omega-3</a><b class="mono">$24.50</b></li><li><a>Wild Fish Oil + Vitamin D</a><b class="mono">$27.95</b></li></ol><p class="pg-note">Mock store page, illustrative.</p></div>`;
    } else if (kind === 'product') {
      url.textContent = 'store.example/dp/omega-3-fish-oil-120';
      page.innerHTML = `<div class="pg pg-product"><h4>Omega-3 Fish Oil, 120 softgels</h4><b class="mono">$18.99</b><p class="pg-ing" id="pg-ing"><span>Ingredients</span> Fish oil concentrate, EPA, DHA, gelatin, glycerin, and vitamin E.</p><p class="pg-note">Mock product page, illustrative.</p></div>`;
    }
  }

  async function run() {
    stopRun(); const id = runId;
    try {
      steps.forEach((_, i) => setStep(i, 'wait')); setAgent(null); setStage(-1); mem.hidden = true; aim(null);
      page.innerHTML = '<p class="os-blank">The agent opens pages here.</p>'; url.textContent = 'about:blank';
      out.textContent = 'Response will appear here…'; you.textContent = 'Speak and your words will appear here…';
      await wait(180, id);
      for (const [n, sc] of SCRIPT.entries()) {
        // Speech in
        setStage(0); stateEl.textContent = 'LISTENING'; el.classList.add('listening');
        steps.forEach((_, i) => setStep(i, 'wait'));
        await typeInto(you, sc.say, id, 38);
        await wait(350, id); el.classList.remove('listening'); stateEl.textContent = 'THINKING';
        // Router: the BRAIN classifies, extracts constraints, routes
        setStage(1); setAgent('BRAIN');
        for (let i = 0; i < 3; i++) { setStep(i, 'active'); await wait(n === 1 && i === 1 ? 700 : 420, id); setStep(i, 'done'); }
        if (n === 1) { mem.hidden = false; mem.textContent = 'Memory: “that” = omega-3. Searching omega-3 fish oil, under $30.'; }
        // Agent
        setStage(2); setAgent(sc.agent); setStep(3, 'active');
        if (sc.page !== 'product' || n === 2) {
          render(sc.page, sc);
          if (sc.query) { const q = page.querySelector('#pg-q'); aim(q); await typeInto(q, sc.query, id, 26); await wait(250, id); }
          const first = page.querySelector('.pg-results li, h4');
          if (first) { aim(first); await wait(650, id); }
        } else { const ing = page.querySelector('#pg-ing'); aim(ing); await wait(700, id); }
        setStep(3, 'done');
        // Speech out
        setStage(3); setStep(4, 'active'); await wait(380, id); setStep(4, 'done');
        stateEl.textContent = 'SPEAKING'; out.textContent = sc.reply; speak(sc.reply);
        await wait(Math.max(1900, sc.reply.length * 34), id);
        stateEl.textContent = 'IDLE'; setAgent(null); setStage(-1);
      }
      aim(null);
      say('Re-enactment finished. Four requests, research to shopping to an answer read from the product page.');
    } catch (e) { if (e !== 'cancel') throw e; }
  }

  size();
  return {
    get active() { return flying || arrived || (!el.hidden && amt > 0.001); },
    amount: () => amt, flying: () => flying, fly, back,
    frame, resize() { size(); },
  };
}

// projective transform taking the element rect (0,0)-(w,h) to four screen points (TL, TR, BR, BL)
function homography(w, h, p) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]], A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = p[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const H = solve(A, b);
  const m = [H[0], H[3], 0, H[6], H[1], H[4], 0, H[7], 0, 0, 1, 0, H[2], H[5], 0, 1];
  return `matrix3d(${m.map((x) => +x.toFixed(10)).join(',')})`;
}
function solve(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let m = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
    [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]];
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
  }
  const x = new Array(n);
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; }
  return x;
}
