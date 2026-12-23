// OpenSight: smooth camera flight from orbit to the town street and onto a front house window.
// Real DOM mapped onto the 3D window via a per-frame projective matrix3d homography, with stage jumping.
import { projects, copy } from '../../shared/content.js';

const OS = projects.find((p) => p.id === 'opensight');
const L = Math.log;

export const SCRIPT = [
  {
    id: 'research',
    label: '1. Research',
    say: 'Find me research on omega-3 and brain health',
    agent: 'RESEARCH',
    status: 'searching research papers',
    page: 'papers',
    query: 'omega-3 brain health',
    reply: 'Got two papers. First is "Omega-3 fatty acids and cognitive function," and second is "DHA supplementation and memory in adults." Want to know more about either?',
    memory: 'omega-3'
  },
  {
    id: 'shopping',
    label: '2. Shopping',
    say: 'Can you find me a supplement for that under $30',
    agent: 'SHOPPING',
    status: 'searching Amazon',
    page: 'store',
    query: 'omega-3 fish oil',
    constraint: 'under $30',
    reply: 'Got three options. Omega-3 Fish Oil 120 softgels at 18.99, Triple-Strength Omega-3 at 24.50, or Wild Fish Oil + Vitamin D at 27.95. Which one?'
  },
  {
    id: 'product',
    label: '3. Open Product',
    say: 'Open the first one',
    agent: 'SHOPPING',
    status: 'searching Amazon',
    page: 'product',
    reply: 'Opening the first one and reading the page...'
  },
  {
    id: 'ingredients',
    label: '4. Ingredients',
    say: 'What are the ingredients',
    agent: 'GENERAL',
    status: 'thinking',
    page: 'product',
    reply: 'Fish oil concentrate, EPA, DHA, gelatin, glycerin, and vitamin E.'
  }
];

const STEPS = {
  titles: ['Classify intent', 'Extract constraints', 'Route to agent', 'Execute task', 'Generate response'],
  active: ['Classifying user intent', 'Extracting user constraints', 'Selecting specialist agent', 'Executing task with agent', 'Composing spoken response'],
  done: ['Intent identified', 'Constraints extracted', 'Routed to agent', 'Task executed', 'Response generated']
};

const AGENTS = [
  ['BRAIN', 'routing requests'],
  ['SHOPPING', 'scanning options'],
  ['CALENDAR', 'checking schedules'],
  ['RESEARCH', 'pulling sources'],
  ['GENERAL', 'composing responses']
];

export function createOpenSight(ctx, { say, onStageChange } = {}) {
  const { THREE, rig, camera, town, reduce, heightAt, stageBox } = ctx;
  const el = document.getElementById('screen');
  const railEl = document.getElementById('rail');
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
      <header class="os-head"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><div><b>OpenSight</b><span class="mono">Technology that Adapts to You</span></div></header>
      <div class="os-talk">
        <p class="os-k">YOU</p><p class="os-you" id="os-you">Speak and your words will appear here...</p>
        <p class="os-k">OPENSIGHT</p><p class="os-out" id="os-out" aria-live="polite">Response will appear here...</p>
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
    <p>Illustrative re-enactment of the recorded demo. Real pipeline: Deepgram, Gemini on Vertex AI, Playwright, Google Cloud TTS. ${story.team || ''}</p>
    <div class="os-btns"><button type="button" id="os-replay">Replay</button><button type="button" id="os-sound" aria-pressed="false">Sound off</button><button type="button" id="os-back">Overview (Esc)</button></div>
  </footer>`;
  el.hidden = true;

  const $ = (s) => el.querySelector(s);
  const page = $('#os-page'), url = $('#os-url'), you = $('#os-you'), out = $('#os-out'), stateEl = $('#os-state');
  const steps = [...el.querySelectorAll('#os-steps li')];
  const agents = Object.fromEntries([...el.querySelectorAll('#os-agents li')].map((li) => [li.dataset.a, li]));
  const pipe = [...el.querySelectorAll('#os-pipe li')], count = $('#os-count'), mem = $('#os-mem'), finder = $('#os-finder');

  let sound = false;
  let currentStage = 0;

  function setSound(on) {
    sound = on;
    const btn = $('#os-sound');
    btn.setAttribute('aria-pressed', sound);
    btn.textContent = sound ? 'Sound on' : 'Sound off';
    if (!sound && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }
  $('#os-sound').addEventListener('click', () => setSound(!sound));
  $('#os-replay').addEventListener('click', () => run(0));
  $('#os-back').addEventListener('click', () => back());

  let cssW = 860, cssH = 540;
  function size() {
    const box = stageBox();
    const desktop = innerWidth > 760;
    const railRight = desktop && railEl ? railEl.getBoundingClientRect().right : 0;
    const availW = Math.max(260, box.w - railRight - (desktop ? 56 : 16));
    const availH = Math.max(180, box.h - (desktop ? 110 : 14));
    if (availW >= availH * 1.1) {
      cssW = Math.min(920, availW);
      cssH = Math.min(cssW / 1.56, availH);
      cssW = Math.min(cssW, cssH * 1.72);
    } else {
      cssW = availW;
      cssH = Math.min(availH, cssW * 1.65);
    }
    el.style.width = cssW + 'px';
    el.style.height = cssH + 'px';
    el.classList.toggle('tall', cssH > cssW * 0.92 || cssW < 520);
    town.setWindow(cssW / cssH);
  }

  function finalDistance() {
    const box = stageBox();
    const fov = (camera.fov * Math.PI) / 180, h = town.screen.h;
    return (h / 2) / Math.tan(fov / 2) * (box.h / cssH);
  }

  function keys() {
    const sc = town.screen, az = sc.az, cx = sc.center.x, cz = sc.center.z;
    const lift = sc.center.y - heightAt(cx, cz);
    return [
      { tx: cx, tz: cz, lift: 0, ld: L(0.07), az: az + 0.72, pitch: 0.88 },
      { tx: cx, tz: cz, lift: 0, ld: L(0.0055), az: az + 0.38, pitch: 0.5 },
      { tx: cx, tz: cz, lift, ld: L(0.00042), az: az + 0.1, pitch: 0.1 },
      { tx: cx, tz: cz, lift, ld: L(finalDistance()), az, pitch: 0 },
    ];
  }

  let flying = false, arrived = false;
  function fly(startStage = 0) {
    size();
    el.hidden = false;
    el.inert = true;
    currentStage = startStage;
    rig.fly(keys(), {
      speed: 1.6,
      reduce: reduce.matches,
      tag: 'opensight',
      onArrive: (end) => {
        flying = false;
        if (end === 'end') arrive(currentStage);
        else leave();
      }
    });
    flying = true;
    arrived = false;
    document.body.classList.add('os-on');
    say('Flying into the town street, to the front window running OpenSight.');
  }

  function arrive(startStage = 0) {
    arrived = true;
    el.inert = false;
    el.classList.add('live');
    say('OpenSight window active. Use the stage buttons or press Escape to return to overview.');
    run(startStage);
  }

  function leave() {
    stopRun();
    arrived = false;
    el.inert = true;
    el.classList.remove('live');
    document.body.classList.remove('os-on');
    el.hidden = true;
    town.glow.visible = true;
  }

  function back() {
    stopRun();
    arrived = false;
    el.inert = true;
    el.classList.remove('live');
    if (rig.path) {
      rig.retrace(reduce.matches);
      flying = true;
    } else {
      const r = rig.retrace(reduce.matches);
      if (r) {
        flying = true;
        rig.path.onArrive = () => { flying = false; leave(); };
      } else {
        leave();
      }
    }
    say('Flying back to the valley.');
  }

  const v = new THREE.Vector3();
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let amt = 0;

  function frame() {
    const sc = town.screen;
    const d = camera.position.distanceTo(sc.center);
    const near = finalDistance();
    amt = Math.min(1, Math.max(0, (L(0.06) - L(d)) / (L(0.06) - L(near))));
    if (el.hidden) return;
    const box = stageBox();
    const hw = sc.w / 2, hh = sc.h / 2;
    corners[0].copy(sc.center).addScaledVector(sc.right, -hw).addScaledVector(sc.up, hh);
    corners[1].copy(sc.center).addScaledVector(sc.right, hw).addScaledVector(sc.up, hh);
    corners[2].copy(sc.center).addScaledVector(sc.right, hw).addScaledVector(sc.up, -hh);
    corners[3].copy(sc.center).addScaledVector(sc.right, -hw).addScaledVector(sc.up, -hh);
    const pts = [];
    for (const c of corners) {
      v.copy(c).applyMatrix4(camera.matrixWorldInverse);
      if (v.z > -1e-9) { el.style.opacity = 0; return; }
      v.copy(c).project(camera);
      pts.push([(v.x + 1) / 2 * box.w, (1 - v.y) / 2 * box.h]);
    }
    const ph = Math.hypot(pts[3][0] - pts[0][0], pts[3][1] - pts[0][1]);
    const o = Math.min(1, Math.max(0, (ph - 26) / 84));
    el.style.opacity = o.toFixed(3);
    el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    el.style.transform = homography(cssW, cssH, pts);
    town.glow.visible = o < 0.99;
  }

  let runId = 0, timers = [];
  const wait = (ms, id) => new Promise((res, rej) => {
    const t = setTimeout(() => (id === runId ? res() : rej('cancel')), reduce.matches ? Math.min(ms, 180) : ms);
    timers.push(t);
  });

  function stopRun() {
    runId++;
    timers.forEach(clearTimeout);
    timers = [];
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  function setStage(i) { pipe.forEach((p, k) => p.classList.toggle('on', k === i)); }
  function setAgent(a) { for (const [k, li] of Object.entries(agents)) li.classList.toggle('on', k === a); }
  function setStep(i, st) {
    const li = steps[i];
    li.dataset.s = st;
    li.querySelector('span').textContent = st === 'active' ? STEPS.active[i] : st === 'done' ? STEPS.done[i] : 'Waiting for request';
    count.textContent = `${steps.filter((s) => s.dataset.s === 'done').length} / 5`;
  }
  function speak(t) {
    if (sound && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(t);
      u.rate = 1.05;
      window.speechSynthesis.speak(u);
    }
  }

  function aim(target) {
    if (!target) { finder.classList.remove('on'); return; }
    const pr = el.querySelector('.os-browser').getBoundingClientRect(), r = target.getBoundingClientRect();
    const elW = el.getBoundingClientRect().width || cssW;
    const k = cssW / elW;
    const x = (r.left - pr.left) * k - 5, y = (r.top - pr.top) * k - 5, w = r.width * k + 10, h = r.height * k + 10;
    finder.style.transform = `translate(${x}px,${y}px)`;
    finder.style.width = w + 'px';
    finder.style.height = h + 'px';
    finder.classList.add('on');
  }

  async function typeInto(node, text, id, ms = 30) {
    node.textContent = '';
    for (const ch of text) { node.textContent += ch; await wait(ms, id); }
  }

  function render(kind) {
    if (kind === 'papers') {
      url.textContent = 'papers.example/search?q=omega-3+brain+health';
      page.innerHTML = `<div class="pg"><div class="pg-search"><span class="pg-q" id="pg-q"></span></div>
        <ol class="pg-results"><li><a>Omega-3 fatty acids and cognitive function</a><span>Review article</span></li><li><a>DHA supplementation and memory in adults</a><span>Randomized trial</span></li></ol><p class="pg-note">Mock results page, illustrative.</p></div>`;
    } else if (kind === 'store') {
      url.textContent = 'store.example/s?k=omega-3+fish+oil';
      page.innerHTML = `<div class="pg"><div class="pg-search"><span class="pg-q" id="pg-q"></span></div>
        <ol class="pg-results shop"><li><a>Omega-3 Fish Oil, 120 softgels</a><b class="mono">$18.99</b></li><li><a>Triple-Strength Omega-3</a><b class="mono">$24.50</b></li><li><a>Wild Fish Oil + Vitamin D</a><b class="mono">$27.95</b></li></ol><p class="pg-note">Mock store page, illustrative.</p></div>`;
    } else if (kind === 'product') {
      url.textContent = 'store.example/dp/omega-3-fish-oil-120';
      page.innerHTML = `<div class="pg pg-product"><h4>Omega-3 Fish Oil, 120 softgels</h4><b class="mono">$18.99</b><p class="pg-ing" id="pg-ing"><span>Ingredients</span> Fish oil concentrate, EPA, DHA, gelatin, glycerin, and vitamin E.</p><p class="pg-note">Mock product page, illustrative.</p></div>`;
    }
  }

  async function run(startIdx = 0) {
    stopRun();
    const id = runId;
    try {
      steps.forEach((_, i) => setStep(i, 'wait'));
      setAgent(null);
      setStage(-1);
      mem.hidden = startIdx === 0;
      if (startIdx >= 1) {
        mem.hidden = false;
        mem.textContent = 'Memory: "that" = omega-3. Searching omega-3 fish oil, under $30.';
      }
      aim(null);
      if (startIdx === 0) {
        page.innerHTML = '<p class="os-blank">The agent opens pages here.</p>';
        url.textContent = 'about:blank';
        out.textContent = 'Response will appear here...';
        you.textContent = 'Speak and your words will appear here...';
        await wait(140, id);
      } else if (startIdx === 3) {
        render('product');
      }

      for (let n = startIdx; n < SCRIPT.length; n++) {
        const sc = SCRIPT[n];
        currentStage = n;
        if (onStageChange) onStageChange(n);
        setStage(0);
        stateEl.textContent = 'LISTENING';
        el.classList.add('listening');
        steps.forEach((_, i) => setStep(i, 'wait'));
        await typeInto(you, sc.say, id, 28);
        await wait(240, id);
        el.classList.remove('listening');
        stateEl.textContent = 'THINKING';

        setStage(1);
        setAgent('BRAIN');
        for (let i = 0; i < 3; i++) {
          setStep(i, 'active');
          await wait(n === 1 && i === 1 ? 520 : 320, id);
          setStep(i, 'done');
        }
        if (n === 1) {
          mem.hidden = false;
          mem.textContent = 'Memory: "that" = omega-3. Searching omega-3 fish oil, under $30.';
        }

        setStage(2);
        setAgent(sc.agent);
        setStep(3, 'active');
        if (sc.page !== 'product' || n === 2) {
          render(sc.page);
          if (sc.query) {
            const q = page.querySelector('#pg-q');
            aim(q);
            await typeInto(q, sc.query, id, 22);
            await wait(200, id);
          }
          const first = page.querySelector('.pg-results li, h4');
          if (first) { aim(first); await wait(480, id); }
        } else {
          const ing = page.querySelector('#pg-ing');
          aim(ing);
          await wait(520, id);
        }
        setStep(3, 'done');

        setStage(3);
        setStep(4, 'active');
        await wait(260, id);
        setStep(4, 'done');
        stateEl.textContent = 'SPEAKING';
        out.textContent = sc.reply;
        speak(sc.reply);
        await wait(Math.max(1600, sc.reply.length * 26), id);
        stateEl.textContent = 'IDLE';
        setAgent(null);
        setStage(-1);
      }
      aim(null);
      say('OpenSight re-enactment finished. Four stages completed.');
    } catch (e) {
      if (e !== 'cancel') throw e;
    }
  }

  function jumpToStage(idx) {
    const clamped = Math.max(0, Math.min(SCRIPT.length - 1, idx));
    currentStage = clamped;
    if (onStageChange) onStageChange(clamped);
    if (!arrived && !flying) {
      fly(clamped);
      return;
    }
    if (flying) return;
    run(clamped);
  }

  size();
  return {
    get active() { return flying || arrived || (!el.hidden && amt > 0.001); },
    amount: () => amt,
    flying: () => flying,
    arrived: () => arrived,
    stage: () => currentStage,
    soundOn: () => sound,
    toggleSound: () => { setSound(!sound); return sound; },
    replay: () => { if (arrived) run(0); else fly(0); },
    jumpToStage,
    fly,
    back,
    leave,
    frame,
    resize: () => size()
  };
}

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
    let m = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
    [A[i], A[m]] = [A[m], A[i]];
    [b[i], b[m]] = [b[m], b[i]];
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i];
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  const x = new Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
    x[i] = s / A[i][i];
  }
  return x;
}
