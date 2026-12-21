// The whole site as one semantic document, generated from content.js, held in the quad's collar sheet.
// Blaze tabs and places open it at a section in one action. It reads fine with no canvas at all.
import * as C from '../../shared/content.js';
import { Spring } from './rig.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cp = C.copy || {};
const P = Object.fromEntries(C.projects.map((p) => [p.id, p]));

export function createDoc(ctx, api) {
  const { reduce, say, S, sim, U } = ctx;
  const sheet = document.getElementById('sheet'), body = document.getElementById('sheet-body'), main = document.getElementById('doc');
  const title = document.getElementById('sheet-title'), scrim = document.getElementById('scrim');
  const person = C.person, pc = cp.person || {};
  const exp = C.experience, lead = C.leadership || [];

  const metricLine = (m) => !m ? '' : m.from ? `${esc(m.label)}: <span class="fig">${esc(m.from)}</span> to <span class="fig">${esc(m.to)}</span>` : `${esc(m.label)}: <span class="fig">${esc(m.value)}</span>${m.extra ? `, ${esc(m.extra)}` : ''}`;
  const link = (href, text) => `<a href="${esc(href)}" rel="noopener" target="_blank">${esc(text)}</a>`;

  main.innerHTML = `
  <article id="d-resume" class="resume" aria-labelledby="r-name">
    <header class="r-head">
      <h2 id="r-name">${esc(person.name)}</h2>
      <p>${esc(pc.short || person.role)}</p>
      <p class="r-contact">${link('mailto:' + C.contact.email, C.contact.email)} <span aria-hidden="true">/</span> ${link(C.contact.github, 'github.com/abhisomala')} <span aria-hidden="true">/</span> ${link(C.contact.linkedin, 'linkedin.com/in/abhijitsomala')} <span aria-hidden="true">/</span> ${esc(person.based)}</p>
      <button type="button" class="act r-print" id="r-print">Print or save as PDF</button>
    </header>
    <section><h3>Education</h3>${C.education.map((e) => `<div class="r-row"><p><b>${esc(e.school)}</b>, ${esc(e.degree)}</p><p class="r-date">${esc(e.graduation)}</p><p class="r-sub">${esc(e.standing)}. ${esc(e.note)}</p></div>`).join('')}</section>
    <section><h3>Experience</h3>${exp.map((e) => `<div class="r-row"><p><b>${esc(e.role)}</b>, ${esc(e.org)}</p><p class="r-date">${esc(e.dates)}</p>${e.text ? `<p class="r-sub">${esc(e.text)}${e.metric ? ` ${metricLine(e.metric)}.` : ''}</p>` : ''}</div>`).join('')}</section>
    <section><h3>Projects</h3>${C.projects.map((p) => `<div class="r-row"><p><b>${esc(p.name)}</b>, ${esc(p.tag)}</p><p class="r-date">${esc(p.dates || '')}</p><p class="r-sub">${esc(cp.projects?.[p.id]?.line || p.oneLine)}${p.team ? ` Team: ${esc(p.team.join(', '))} and me.` : ''}</p></div>`).join('')}</section>
    <section><h3>Public impact</h3>${lead.map((l) => `<div class="r-row"><p><b>${esc(l.role)}</b>, ${esc(l.name)}</p><p class="r-date">${esc(l.dates)}</p><p class="r-sub">${esc(l.text)}</p></div>`).join('')}</section>
    <section><h3>Awards</h3><ul class="r-list">${C.awards.map((a) => `<li><b>${esc(a.name)}.</b> ${esc(a.text)}</li>`).join('')}</ul></section>
    <section><h3>Skills</h3>${Object.entries(C.stack || C.skills).filter(([k]) => k !== 'src').map(([k, v]) => `<p class="r-skill"><b>${esc(k)}</b> ${esc(v.join(', '))}</p>`).join('')}</section>
  </article>

  <div id="d-ledger">
    <p class="no-gl-note">${esc(cp.site?.states?.noWebGL || 'This view needs WebGL, which this browser does not have. The same content is on this page as text.')}</p>
    <section id="d-about" aria-labelledby="h-about">
      <h2 id="h-about" class="sec">About</h2>
      <p class="lede">${esc(pc.line || person.line)}</p>
      <p>${esc(pc.story || person.summary)}</p>
      ${pc.method ? `<p>${esc(pc.method)}</p>` : ''}
      <p class="meta">${esc(person.based)}</p>
    </section>

    <section id="d-projects" aria-labelledby="h-projects">
      <h2 id="h-projects" class="sec">Projects</h2>
      ${projectOpenSight()}
      ${projectWildfire()}
      ${projectAlgae()}
      ${C.projects.filter((p) => !['opensight', 'wildfire', 'algae'].includes(p.id)).map(projectPlain).join('')}
    </section>

    <section id="d-experience" aria-labelledby="h-experience">
      <h2 id="h-experience" class="sec">Experience</h2>
      <p class="meta">Each role is a building in the town. Zoom in on the delta to find them.</p>
      ${exp.map(role).join('')}
    </section>

    ${lead.length ? `<section id="d-leadership" aria-labelledby="h-lead"><h2 id="h-lead" class="sec">Public impact</h2>${lead.map((l) => `<article class="entry" id="d-${l.id}"><h3>${esc(l.name)}</h3><p class="role">${esc(l.role)}, ${esc(l.place)}, ${esc(l.dates)}</p><p>${esc(cp.leadership?.[l.id]?.story || l.text)}</p>${l.metric ? `<p class="metric">${metricLine(l.metric)}</p>` : ''}</article>`).join('')}</section>` : ''}

    <section id="d-awards" aria-labelledby="h-awards"><h2 id="h-awards" class="sec">Awards</h2><ul class="awards">${C.awards.map((a) => `<li><b>${esc(a.name)}</b>${a.role ? `, ${esc(a.role)}` : ''}. ${esc(a.text)}</li>`).join('')}</ul></section>

    <section id="d-education" aria-labelledby="h-edu"><h2 id="h-edu" class="sec">Education</h2>${C.education.map((e) => `<p><b>${esc(e.school)}</b>, ${esc(e.place)}. ${esc(e.degree)}. ${esc(e.standing)}, ${esc(e.graduation)}. ${esc(e.note)}</p>`).join('')}</section>

    <section id="d-skills" aria-labelledby="h-skills"><h2 id="h-skills" class="sec">Skills</h2><dl class="skills">${Object.entries(C.stack || C.skills).filter(([k]) => k !== 'src').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v.join(', '))}</dd>`).join('')}</dl></section>

    <section id="d-contact" aria-labelledby="h-contact">
      <h2 id="h-contact" class="sec">Contact</h2>
      <p>Email is the fastest way to reach me.</p>
      <p class="contact-main"><a class="act big" href="mailto:${esc(C.contact.email)}">${esc(C.contact.email)}</a> <button type="button" class="act" id="copy-email">Copy my email address</button></p>
      <p>${link(C.contact.github, 'GitHub')} <span aria-hidden="true">/</span> ${link(C.contact.linkedin, 'LinkedIn')}</p>
      <p class="meta" id="copy-status" aria-live="polite"></p>
    </section>
    <p class="colophon">This valley is synthetic. The land, fire, runoff and bloom are simulations I wrote for this page, not observations or results.</p>
  </div>`;

  function projectOpenSight() {
    const p = P.opensight, c = cp.projects?.opensight || {};
    return `<article class="entry project" id="d-opensight" aria-labelledby="h-os">
      <h3 id="h-os">${esc(p.name)} <span class="tag">${esc(p.tag)}</span></h3>
      <p class="lede">${esc(c.line || p.oneLine)}</p>
      <p>${esc(c.story || p.why)}</p>
      <p class="meta">${esc(c.team || '')}</p>
      <ul class="facts">${p.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <h4>Pipeline</h4>
      <ol class="pipeline">${(p.pipelineDetail || p.pipeline.map((s) => ({ stage: s, tech: '' }))).map((d) => `<li><b>${esc(d.stage)}</b> ${esc(d.tech)}</li>`).join('')}</ol>
      ${p.reasoningSteps ? `<p class="meta">Reasoning flow in the app: ${esc(p.reasoningSteps.join(', '))}.</p>` : ''}
      <p class="row"><button type="button" class="act primary" data-fly="opensight">Fly to the screen and watch it work</button> ${link(p.links?.repo || p.url, 'Read the code on GitHub')}${p.links?.demo ? ` ${link(p.links.demo, c.demoLabel || 'Watch the demo video')}` : ''}</p>
      <p class="meta">${esc(p.stack.join(', '))}</p>
    </article>`;
  }
  function projectWildfire() {
    const p = P.wildfire, c = cp.projects?.wildfire || {};
    return `<article class="entry project" id="d-wildfire" aria-labelledby="h-wf">
      <h3 id="h-wf">${esc(p.name)} <span class="tag">${esc(p.tag)}</span></h3>
      <p class="lede">${esc(c.line || p.oneLine)}</p>
      <p>${esc(c.story || '')}</p>
      <ul class="facts">${p.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      <div class="try">
        <p><b>On the ridge.</b> The fire on this map is a small simulation I wrote for this page, not my model. Squares are simulated fire pixels at 375 m, the way satellite detections appear. Lines are a separate forecast run ahead of them for one, two and three hours, so you can watch it miss.</p>
        <p class="row"><button type="button" class="act primary" data-fly="wildfire">Show the ridge</button> <button type="button" class="act" data-do="ignite">Light the ridge</button> <button type="button" class="act" data-do="model" aria-pressed="true">Forecast lines</button></p>
      </div>
      <p class="meta">${esc(p.stack.join(', '))}. ${esc(c.status || '')}</p>
    </article>`;
  }
  function projectAlgae() {
    const p = P.algae, c = cp.projects?.algae || {}, M = p.metrics || [];
    const m0 = M[0] || {}, m1 = M[1] || {}, m2 = M[2] || {};
    return `<article class="entry project" id="d-algae" aria-labelledby="h-al">
      <h3 id="h-al">${esc(p.name)} <span class="tag">${esc(p.tag)}</span></h3>
      <p class="lede">${esc(c.line || p.oneLine)}</p>
      <figure class="auc" id="auc">
        <div class="split" role="radiogroup" aria-label="How the data is split for testing">
          <button type="button" role="radio" aria-checked="true" data-split="0">Folds share states</button>
          <button type="button" role="radio" aria-checked="false" data-split="1">New states held out</button>
          <button type="button" role="radio" aria-checked="false" data-split="2">Across states</button>
        </div>
        <svg viewBox="0 0 420 96" class="gauge" aria-hidden="true">
          <defs><pattern id="stip" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.9" fill="#1B3A52"/></pattern></defs>
          <line x1="20" y1="62" x2="400" y2="62" class="axis"/>
          ${[0.4, 0.5, 0.6, 0.7, 0.8].map((x) => `<line x1="${ax(x)}" y1="58" x2="${ax(x)}" y2="66" class="axis"/><text x="${ax(x)}" y="82" class="tick">${x.toFixed(1)}</text>`).join('')}
          <line x1="${ax(0.5)}" y1="20" x2="${ax(0.5)}" y2="62" class="chance"/><text x="${ax(0.5) + 4}" y="26" class="note">chance</text>
          <rect id="band" x="${ax(0.58)}" y="36" width="${ax(0.64) - ax(0.58)}" height="26" fill="url(#stip)" class="band"/>
          <g id="needle"><line x1="0" y1="18" x2="0" y2="62" class="needle"/><circle cx="0" cy="62" r="4.5" class="hub"/></g>
        </svg>
        <p class="auc-read" aria-live="polite"><span class="fig" id="auc-v">${esc(m0.value)}</span> <span id="auc-l">${esc(m0.label)}, ${esc(m0.verdict)}.</span></p>
        <figcaption id="auc-why">${esc(p.facts[1] || '')}</figcaption>
      </figure>
      <p>${esc(c.story || '')}</p>
      <ul class="facts">${p.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      ${p.method ? `<p class="meta">${esc(p.method.label)}. ${esc(p.method.imagery)}. ${esc(p.method.validation)}.</p>` : ''}
      <div class="try"><p><b>On the lake.</b> Hold Rain after a fire and the ash runs down the streams into the lake, where a simulated bloom grows. Then lay MODIS-sized 500 m pixels over the shore and count how many mix land and water.</p>
      <p class="row"><button type="button" class="act primary" data-fly="algae">Show the lake</button> <button type="button" class="act" data-do="modis" aria-pressed="false">500 m pixels</button></p></div>
      <p class="meta">${esc(p.status || '')} ${link(p.links?.repo || p.url, 'Read the code on GitHub')}</p>
    </article>`;
  }
  function projectPlain(p) {
    const c = cp.projects?.[p.id] || {};
    return `<article class="entry project" id="d-${esc(p.id)}"><h3>${esc(p.name)} <span class="tag">${esc(p.tag)}</span></h3><p class="lede">${esc(c.line || p.oneLine)}</p><p>${esc(c.story || '')}</p><p class="meta">${esc((p.stack || []).join(', '))}. ${esc(c.status || '')}</p></article>`;
  }
  function role(e) {
    const c = cp.experience?.[e.id] || {};
    let fig = '';
    if (e.id === 'stealth-edtech' && e.metric) fig = `<figure class="race" id="race"><div class="lane"><span class="lbl">Before</span><span class="track"><i data-ms="${parseInt(e.metric.from)}"></i></span><span class="fig">${esc(e.metric.from)}</span></div><div class="lane"><span class="lbl">After</span><span class="track"><i data-ms="${parseInt(e.metric.to)}"></i></span><span class="fig">${esc(e.metric.to)}</span></div><figcaption><button type="button" class="act" id="race-go">Run both at real speed</button> <span id="race-out" aria-live="polite"></span></figcaption></figure>`;
    else if (e.metric) fig = `<p class="metric">${metricLine(e.metric)}</p>`;
    return `<article class="entry role" id="d-${esc(e.id)}" aria-labelledby="h-${esc(e.id)}">
      <h3 id="h-${esc(e.id)}">${esc(e.org)}</h3>
      <p class="role">${esc(e.role)}, ${esc(e.dates)}${e.orgNote ? `. ${esc(e.orgNote)}` : ''}</p>
      ${c.line || e.text ? `<p>${esc(c.story || c.line || e.text)}</p>` : ''}
      ${fig}
      ${e.earlier ? `<p class="meta">Earlier: ${esc(e.earlier.role)}, ${esc(e.earlier.dates)}.</p>` : ''}
      <p class="row"><button type="button" class="act" data-building="${esc(e.id)}">Find it in the town</button></p>
    </article>`;
  }
  function ax(x) { return 20 + ((x - 0.35) / 0.5) * 380; }

  // ---------- behaviours ----------
  main.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.fly === 'opensight') { close(true); api.flyOpenSight(); }
    else if (b.dataset.fly) { api.flyProject(b.dataset.fly); if (innerWidth < 760) close(true); }
    else if (b.dataset.building) { close(true); api.flyBuilding(b.dataset.building); }
    else if (b.dataset.do === 'ignite') {
      ctx.ignite([Math.floor(((-0.47 + 1) / 2) * 256), Math.floor(((-0.3 + 1) / 2) * 256)]);
      if (innerWidth < 760) close(true);
      else { scrim.classList.remove('on'); document.body.classList.remove('sheet-dim'); }
    }
    else if (b.dataset.do === 'model') {
      api.toggleModel(); syncModel();
      if (innerWidth >= 760) { scrim.classList.remove('on'); document.body.classList.remove('sheet-dim'); }
    }
    else if (b.dataset.do === 'modis') {
      const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); U.uModis.value = on ? 1 : 0;
      if (on) api.flyProject('algae', { low: true });
      if (innerWidth < 760) close(true);
      else { scrim.classList.remove('on'); document.body.classList.remove('sheet-dim'); }
      say(on ? 'MODIS-sized 500 meter pixels drawn over the lake. Hatched pixels mix land and water.' : 'MODIS pixels hidden.');
    }
  });
  function syncModel() { main.querySelectorAll('[data-do="model"]').forEach((b) => b.setAttribute('aria-pressed', S.model)); }
  document.getElementById('model').addEventListener('click', syncModel);
  document.getElementById('r-print').addEventListener('click', () => window.print());
  const copyBtn = document.getElementById('copy-email'), copyStatus = document.getElementById('copy-status');
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(C.contact.email); copyStatus.textContent = cp.site?.contact?.copied || 'Email address copied.'; }
    catch { copyStatus.textContent = (cp.site?.contact?.copyFailed || 'Copying did not work. My email is {email}.').replace('{email}', C.contact.email); }
  });

  // Algae: the score falls as the split gets honest. A damped needle on an AUC axis.
  const split = [...main.querySelectorAll('[data-split]')], needle = main.querySelector('#needle'), band = main.querySelector('#band');
  const aucV = main.querySelector('#auc-v'), aucL = main.querySelector('#auc-l'), aucWhy = main.querySelector('#auc-why');
  const M = P.algae.metrics || [];
  const nv = new Spring(0.761, 160, 0.62); let nraf = 0, nlast = 0;
  function setSplit(i, announce) {
    split.forEach((b, k) => { b.setAttribute('aria-checked', k === i); b.tabIndex = k === i ? 0 : -1; });
    const m = M[i] || {}; const val = i === 2 ? 0.61 : parseFloat(m.value);
    nv.to = val; aucV.textContent = m.value; aucL.textContent = `${m.label}, ${m.verdict}.`;
    aucWhy.textContent = P.algae.facts[i + 1] || '';
    band.classList.toggle('on', i === 2); needle.classList.toggle('band-mode', i === 2);
    if (reduce.matches) { nv.snap(); drawNeedle(); } else if (!nraf) { nlast = performance.now(); nraf = requestAnimationFrame(tickNeedle); }
    if (announce) say(`${m.label}: ${m.value}, ${m.verdict}.`);
  }
  function drawNeedle() { needle.setAttribute('transform', `translate(${ax(nv.v).toFixed(2)} 0)`); }
  function tickNeedle(t) { const dt = Math.min(0.033, (t - nlast) / 1000); nlast = t; nv.step(dt); drawNeedle(); if (!nv.rest(1e-4)) nraf = requestAnimationFrame(tickNeedle); else { nv.snap(); drawNeedle(); nraf = 0; } }
  split.forEach((b, i) => {
    b.addEventListener('click', () => setSplit(i, true));
    b.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (d) { e.preventDefault(); const k = (i + d + 3) % 3; split[k].focus(); setSplit(k, true); } });
  });
  setSplit(0, false); drawNeedle();

  // Latency race at real speed: the bars fill in exactly 900 ms and 500 ms (interruptible)
  const raceBtn = main.querySelector('#race-go');
  let raceTimers = [];
  if (raceBtn) raceBtn.addEventListener('click', () => {
    raceTimers.forEach(clearTimeout); raceTimers = [];
    const bars = [...main.querySelectorAll('#race i')], out = main.querySelector('#race-out');
    bars.forEach((b) => { b.style.transition = 'none'; b.style.transform = 'scaleX(0)'; b.classList.remove('done'); });
    out.textContent = '';
    if (reduce.matches) {
      bars.forEach((b) => { b.style.transform = 'scaleX(1)'; b.classList.add('done'); });
      out.textContent = 'Finished in 500 ms. Old pipeline: 900 ms.';
      return;
    }
    requestAnimationFrame(() => requestAnimationFrame(() => bars.forEach((b) => {
      const ms = +b.dataset.ms;
      b.style.transition = `transform ${ms}ms linear`;
      b.style.transform = 'scaleX(1)';
      raceTimers.push(setTimeout(() => {
        b.classList.add('done');
        if (ms < 600) out.textContent = `Finished in ${ms} ms.`;
        else out.textContent += ` Old pipeline: ${ms} ms.`;
      }, ms));
    })));
  });

  // ---------- open / close ----------
  let isOpen = false, opener = null, current = null;
  const blazes = [...document.querySelectorAll('.blaze')];
  const TITLES = { resume: 'Résumé', experience: 'Experience', projects: 'Projects', contact: 'Contact', top: person.name };
  const ANCHOR = { experience: 'd-experience', projects: 'd-projects', contact: 'd-contact', top: 'd-about' };
  function open(id, { dim = true, from = null } = {}) {
    opener = from || document.activeElement;
    current = id;
    const resume = id === 'resume';
    main.querySelector('#d-resume').hidden = !resume;
    main.querySelector('#d-ledger').hidden = resume;
    title.textContent = TITLES[id] || P[id]?.name || C.experience.find((e) => e.id === id)?.org || person.name;
    blazes.forEach((b) => b.setAttribute('aria-expanded', b.dataset.open === id));
    sheet.inert = false; sheet.classList.add('open'); document.body.classList.add('sheet-open'); sheet.style.removeProperty('--sheet-y'); isOpen = true;
    scrim.classList.toggle('on', dim);
    document.body.classList.toggle('sheet-dim', dim);
    const target = main.querySelector('#' + (ANCHOR[id] || 'd-' + id));
    const prev = body.style.scrollBehavior; body.style.scrollBehavior = 'auto';
    body.scrollTop = resume || !target ? 0 : target.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 6;
    body.style.scrollBehavior = prev;
    setTimeout(() => (target && !resume ? (target.querySelector('h2, h3') || title) : title).focus({ preventScroll: true }), reduce.matches ? 0 : 60);
    const h = target?.querySelector('h2, h3'); if (h) h.tabIndex = -1;
  }
  function close(silent) {
    if (!isOpen || document.body.classList.contains('no-gl')) return;
    isOpen = false; sheet.classList.remove('open'); document.body.classList.remove('sheet-open'); sheet.style.removeProperty('--sheet-y'); scrim.classList.remove('on'); document.body.classList.remove('sheet-dim');
    blazes.forEach((b) => b.setAttribute('aria-expanded', 'false'));
    sheet.inert = true;
    if (!silent && opener && document.contains(opener)) opener.focus({ preventScroll: true });
  }
  document.getElementById('close').addEventListener('click', () => close());
  scrim.addEventListener('click', () => close());

  // ---------- bottom sheet: drag to dismiss, 1:1 while the finger is down, distance or velocity on release ----------
  const handles = [document.getElementById('grip'), sheet.querySelector('.sheet-head')];
  let drag = null;
  for (const h of handles) {
    h.addEventListener('pointerdown', (e) => {
      if (innerWidth >= 760 || e.target.closest('button')) return;
      h.setPointerCapture(e.pointerId);
      drag = { y0: e.clientY, y: 0, hist: [{ y: e.clientY, t: e.timeStamp }] };
      sheet.classList.add('dragging');
    });
    h.addEventListener('pointermove', (e) => {
      if (!drag) return;
      let dy = e.clientY - drag.y0;
      if (dy < 0) dy = -Math.pow(-dy, 0.7); // rubber band upward
      drag.y = dy; sheet.style.setProperty('--sheet-y', dy + 'px');
      scrim.style.opacity = Math.max(0, 1 - dy / sheet.offsetHeight);
      drag.hist.push({ y: e.clientY, t: e.timeStamp }); if (drag.hist.length > 6) drag.hist.shift();
    });
    const end = (e) => {
      if (!drag) return;
      const a = drag.hist[0], b = drag.hist[drag.hist.length - 1], v = (b.y - a.y) / Math.max(8, b.t - a.t);
      sheet.classList.remove('dragging'); scrim.style.opacity = '';
      if (drag.y > sheet.offsetHeight * 0.3 || v > 0.5) close();
      else sheet.style.setProperty('--sheet-y', '0px');
      drag = null;
    };
    h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
  }

  return { open, close, isOpen: () => isOpen, resize() {}, current: () => current };
}
