// Editorial Dossier renderer: strictly sourced from ../../shared/content.js
import * as C from '../../shared/content.js';

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const P_MAP = Object.fromEntries(C.projects.map((p) => [p.id, p]));
const E_MAP = Object.fromEntries(C.experience.map((e) => [e.id, e]));
const L_MAP = Object.fromEntries(C.leadership.map((l) => [l.id, l]));

const ACCENTS = {
  opensight: { bar: 'var(--opensight)', text: 'var(--opensight)' },
  wildfire: { bar: 'var(--wildfire)', text: 'var(--wildfire)' },
  algae: { bar: 'var(--algae-fill)', text: 'var(--algae)' },
  serenade: { bar: '#1D7782', text: '#165F68' },
  comsail: { bar: 'var(--work-fill)', text: 'var(--work)' },
  'vt-nlp': { bar: 'var(--work-fill)', text: 'var(--work)' },
  'stealth-edtech': { bar: 'var(--work-fill)', text: 'var(--work)' },
  nomic: { bar: 'var(--work-fill)', text: 'var(--work)' },
  rebase: { bar: 'var(--work-fill)', text: 'var(--work)' },
  armada: { bar: 'var(--work-fill)', text: 'var(--work)' },
  'stem-c': { bar: '#A8841C', text: 'var(--impact)' },
  vsas: { bar: '#A8841C', text: 'var(--impact)' },
};

const FEATURED_PROOF = [
  {
    id: 'opensight',
    title: 'OpenSight',
    metric: 'Top 3 North America',
    sub: C.projects.find((p) => p.id === 'opensight').oneLine,
  },
  {
    id: 'comsail',
    title: 'CoMSAIL Lab, Cornell',
    metric: '74x to 1.07x seam error',
    sub: C.experience.find((e) => e.id === 'comsail').text,
  },
  {
    id: 'vt-nlp',
    title: 'Virginia Tech NLP Research Lab',
    metric: '40%+ MAP, 45k users',
    sub: C.copy.experience['vt-nlp'].short,
  },
  {
    id: 'algae',
    title: 'Algae Bloom',
    metric: '0.58–0.64 cross-state AUC',
    sub: C.copy.projects.algae.short,
  },
  {
    id: 'stealth-edtech',
    title: 'Stealth EdTech startup',
    metric: '900ms to 500ms',
    sub: C.copy.experience['stealth-edtech'].short,
  },
  {
    id: 'nomic',
    title: 'Nomic AI',
    metric: '250k+ monthly users',
    sub: C.experience.find((e) => e.id === 'nomic').text,
  },
  {
    id: 'wildfire',
    title: 'Wildfire',
    metric: '100K+ NASA points',
    sub: C.copy.projects.wildfire.short,
  },
  {
    id: 'stem-c',
    title: 'STEM+C Competition Grant',
    metric: '$1.7M+, 37,976 students',
    sub: C.leadership.find((l) => l.id === 'stem-c').text,
  },
];

export function renderHeaderIdentity() {
  document.getElementById('person-name').textContent = C.person.name;
  document.getElementById('person-role').textContent = C.copy.person.short;
  document.getElementById('person-line').textContent = C.person.line;
}

export function renderPrintResume() {
  const el = document.getElementById('print-resume');
  const edu = C.education[0];
  el.innerHTML = `
    <header class="pr-head">
      <div>
        <h1>${esc(C.person.name)}</h1>
        <p>${esc(C.copy.person.short)} · ${esc(edu.school)} (${esc(edu.graduation)})</p>
      </div>
      <div class="pr-contact">
        <div>${esc(C.contact.email)}</div>
        <div>github.com/abhisomala · linkedin.com/in/abhijitsomala</div>
        <div>${esc(C.person.based)}</div>
      </div>
    </header>

    <section class="pr-sec">
      <h2>Education</h2>
      <div class="pr-item">
        <div class="pr-row"><span>${esc(edu.school)} · ${esc(edu.degree)}</span><span class="pr-dates">${esc(edu.graduation)}</span></div>
        <div>${esc(edu.standing)}. ${esc(edu.note)}</div>
      </div>
    </section>

    <section class="pr-sec">
      <h2>Experience</h2>
      ${C.experience
        .map(
          (e) => `
        <div class="pr-item">
          <div class="pr-row"><span>${esc(e.role)}, ${esc(e.org)}${e.orgNote ? ` (${esc(e.orgNote)})` : ''}</span><span class="pr-dates">${esc(e.dates)}</span></div>
          ${
            e.bullets?.length
              ? `<ul>${e.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
              : `<div>${esc(e.text)}</div>`
          }
          ${e.earlier ? `<div>Earlier: ${esc(e.earlier.role)} (${esc(e.earlier.dates)}). ${(e.earlierBullets || []).map(esc).join('. ')}</div>` : ''}
        </div>`
        )
        .join('')}
    </section>

    <section class="pr-sec">
      <h2>Selected Projects</h2>
      ${C.projects
        .map(
          (p) => `
        <div class="pr-item">
          <div class="pr-row"><span>${esc(p.name)} (${esc(p.tag)})</span><span class="pr-dates">${esc(p.dates || p.status || '')}</span></div>
          <div>${esc(p.oneLine)} ${esc(p.facts[0] || '')} ${p.id === 'algae' ? 'In-sample CV 0.761, untouched holdout 0.512, cross-state 0.58–0.64.' : ''}</div>
        </div>`
        )
        .join('')}
    </section>

    <div class="pr-cols">
      <section class="pr-sec">
        <h2>Public Impact & Awards</h2>
        ${C.leadership.map((l) => `<div class="pr-item"><strong>${esc(l.name)}</strong> (${esc(l.dates)}): ${esc(l.text)}</div>`).join('')}
        ${C.awards
          .filter((a) => a.id !== 'stem-c')
          .map((a) => `<div class="pr-item"><strong>${esc(a.name)}:</strong> ${esc(a.text)}</div>`)
          .join('')}
      </section>
      <section class="pr-sec">
        <h2>Technical Stack</h2>
        ${Object.entries(C.stack)
          .map(([k, list]) => `<div class="pr-item"><strong>${esc(k)}:</strong> ${esc(list.join(', '))}</div>`)
          .join('')}
      </section>
    </div>`;
}

export function createDossierRenderer(mainEl, { onSelectArtifact, onClearArtifact, onSelectPoint, onOpenStageMobile, onTab }) {
  function proofCardHtml(item, activeId) {
    const acc = ACCENTS[item.id] || { bar: 'var(--rule-strong)', text: 'var(--ink)' };
    return `
      <li>
        <button type="button" class="proof-card" data-artifact="${esc(item.id)}" aria-current="${activeId === item.id ? 'true' : 'false'}" style="--accent:${acc.bar};--accent-text:${acc.text}">
          <span class="proof-top">
            <span class="proof-name">${esc(item.title)}</span>
            <span class="proof-metric">${esc(item.metric)}</span>
          </span>
          <span class="proof-sub">${esc(item.sub)}</span>
        </button>
      </li>`;
  }

  function renderFocusedArtifact(id) {
    const p = P_MAP[id];
    const e = E_MAP[id];
    const l = L_MAP[id];
    const acc = ACCENTS[id] || { bar: 'var(--ink)', text: 'var(--ink)' };

    let title = '';
    let sub = '';
    let lead = '';
    let bullets = [];
    let tags = [];
    let links = [];

    if (p) {
      const cp = C.copy.projects[p.id] || {};
      title = p.name;
      sub = [p.tag, p.dates, p.location].filter(Boolean).join(' · ');
      lead = cp.story || p.oneLine;
      bullets = p.facts || [];
      tags = p.stack || [];
      if (p.links?.repo) links.push({ label: 'Read the code on GitHub', href: p.links.repo });
      if (p.links?.demo) links.push({ label: cp.demoLabel || 'Watch demo video', href: p.links.demo });
      if (p.status && p.id === 'algae') bullets = [...bullets, p.status];
    } else if (e) {
      const ce = C.copy.experience[e.id] || {};
      title = e.org;
      sub = [e.role, e.dates, e.location].filter(Boolean).join(' · ');
      lead = ce.story || e.text || '';
      bullets = [...(e.bullets || []), ...(e.earlierBullets || [])];
      if (e.note) bullets.push(e.note);
    } else if (l) {
      const cl = C.copy.leadership[l.id] || {};
      title = l.name;
      sub = [l.role, l.dates, l.place].filter(Boolean).join(' · ');
      lead = cl.story || l.text;
      bullets = l.bullets || [];
    }

    mainEl.innerHTML = `
      <div class="focus-banner">
        <button type="button" class="btn-back" id="dossier-back">Back to Overview <kbd>Esc</kbd></button>
        <button type="button" class="stage-trigger primary dossier-stage-only" id="dossier-stage-go">Inspect causal model</button>
      </div>
      <article class="artifact-header" style="border-left:3px solid ${acc.bar};padding-left:12px">
        <h2>${esc(title)}</h2>
        <p class="artifact-sub">${esc(sub)}</p>
        <p class="artifact-lead">${esc(lead)}</p>
        ${bullets.length ? `<ul class="facts-list">${bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
        ${tags.length ? `<div class="tag-row">${tags.map((t) => `<span class="tech-tag">${esc(t)}</span>`).join('')}</div>` : ''}
        ${
          links.length
            ? `<div class="link-row">${links
                .map((lk) => `<a class="ext-link" href="${esc(lk.href)}" target="_blank" rel="noopener">${esc(lk.label)}</a>`)
                .join('')}</div>`
            : ''
        }
      </article>`;

    mainEl.querySelector('#dossier-back').addEventListener('click', () => onClearArtifact());
    mainEl.querySelector('#dossier-stage-go').addEventListener('click', () => onOpenStageMobile());
  }

  function render({ tab, activeArtifact, searchResult, selectedPoint, semantic }) {
    if (activeArtifact) {
      renderFocusedArtifact(activeArtifact);
      return;
    }

    if (tab === 'search' || searchResult) {
      if (!searchResult) {
        mainEl.innerHTML = `
          <section class="dossier-block">
            <div class="section-head"><h2 class="section-title">Semantic Search</h2><span class="section-meta">${semantic.points.length} sentences</span></div>
            <p class="search-summary">Type a query above or pick a theme chip to rank all portfolio claims in the 384-d embedding manifold.</p>
          </section>`;
        return;
      }

      const topIds = searchResult.order.filter((i) => searchResult.scores[i] > 0.14).slice(0, 24);
      if (!topIds.length) {
        mainEl.innerHTML = `
          <section class="dossier-block">
            <div class="section-head"><h2 class="section-title">Search Results</h2><span class="section-meta">${searchResult.ms.toFixed(1)} ms</span></div>
            <p class="search-summary">Nothing matched "${esc(searchResult.query)}". Try OpenSight, latency, validation, or résumé.</p>
          </section>`;
        return;
      }

      // Group matching evidence cleanly without resizing or jumping text
      const byGroup = new Map();
      for (const idx of topIds) {
        const pt = semantic.points[idx];
        const gName = pt.group.name;
        if (!byGroup.has(gName)) byGroup.set(gName, { color: pt.group.ink || pt.group.color, items: [] });
        byGroup.get(gName).items.push({ pt, score: searchResult.scores[idx] });
      }

      mainEl.innerHTML = `
        <section class="dossier-block">
          <div class="section-head">
            <h2 class="section-title">Matched Evidence</h2>
            <span class="section-meta">${esc(searchResult.mode)} · ${searchResult.ms.toFixed(1)} ms</span>
          </div>
          <p class="search-summary">Showing ${topIds.length} closest claims for "${esc(searchResult.query)}". Click any sentence to trace its 384-d neighbors on the terrain.</p>
          ${[...byGroup.entries()]
            .map(
              ([gName, grp]) => `
            <div class="evidence-group" style="--group-ink:${grp.color}">
              <h3 class="evidence-group-title"><span>${esc(gName)}</span><span>${grp.items.length}</span></h3>
              <ul class="evidence-list">
                ${grp.items
                  .map(
                    ({ pt, score }) => `
                  <li>
                    <button type="button" class="evidence-btn" data-pt-idx="${pt.i}" aria-current="${selectedPoint?.i === pt.i ? 'true' : 'false'}">
                      <span class="evidence-score">${score.toFixed(2)}</span>
                      <span>${esc(pt.text)}</span>
                    </button>
                  </li>`
                  )
                  .join('')}
              </ul>
            </div>`
            )
            .join('')}
        </section>`;

      mainEl.querySelectorAll('[data-pt-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.ptIdx);
          onSelectPoint(semantic.points[idx]);
        });
      });
      return;
    }

    if (tab === 'overview') {
      const edu = C.education[0];
      mainEl.innerHTML = `
        <section class="dossier-block">
          <div class="section-head"><h2 class="section-title">Featured Work & Proof</h2><span class="section-meta">Select to morph stage</span></div>
          <ul class="proof-list">
            ${FEATURED_PROOF.map((item) => proofCardHtml(item, activeArtifact)).join('')}
          </ul>
        </section>

        <section class="dossier-block">
          <div class="section-head"><h2 class="section-title">Education</h2><span class="section-meta">${esc(edu.graduation)}</span></div>
          <p style="margin:0;font-size:13.5px"><strong>${esc(edu.school)}</strong> · ${esc(edu.degree)}</p>
          <p style="margin:4px 0 0;font-size:12.5px;color:var(--muted)">${esc(edu.standing)}. ${esc(edu.note)}</p>
        </section>

        <section class="dossier-block">
          <div class="section-head"><h2 class="section-title">Now & Stack</h2><span class="section-meta">${esc(C.person.based)}</span></div>
          <p style="margin:0 0 8px;font-size:13px;color:var(--muted)">${esc(C.copy.person.method)}</p>
          <div class="tag-row">
            ${Object.values(C.skills)
              .flat()
              .map((s) => `<span class="tech-tag">${esc(s)}</span>`)
              .join('')}
          </div>
          <div class="link-row">
            <button type="button" class="stage-trigger primary" id="ov-open-stage">Explore Spatial Stage</button>
            <button type="button" class="stage-trigger" id="ov-open-resume">View Résumé</button>
          </div>
        </section>`;

      bindProofCards();
      mainEl.querySelector('#ov-open-stage')?.addEventListener('click', () => onOpenStageMobile());
      mainEl.querySelector('#ov-open-resume')?.addEventListener('click', () => onTab('resume'));
      return;
    }

    if (tab === 'projects') {
      mainEl.innerHTML = `
        <section class="dossier-block">
          <div class="section-head"><h2 class="section-title">Projects</h2><span class="section-meta">${C.projects.length} systems</span></div>
          <ul class="proof-list">
            ${C.projects
              .map((p) =>
                proofCardHtml(
                  {
                    id: p.id,
                    title: p.name,
                    metric: p.tag,
                    sub: p.oneLine,
                  },
                  activeArtifact
                )
              )
              .join('')}
          </ul>
        </section>`;
      bindProofCards();
      return;
    }

    if (tab === 'experience') {
      mainEl.innerHTML = `
        <section class="dossier-block">
          <div class="section-head"><h2 class="section-title">Experience</h2><span class="section-meta">${C.experience.length} roles</span></div>
          <ul class="proof-list">
            ${C.experience
              .map((e) =>
                proofCardHtml(
                  {
                    id: e.id,
                    title: `${e.org} · ${e.role}`,
                    metric: e.metric ? (e.metric.value || `${e.metric.from} to ${e.metric.to}`) : e.dates,
                    sub: e.text,
                  },
                  activeArtifact
                )
              )
              .join('')}
          </ul>
        </section>

        <section class="dossier-block">
          <div class="section-head"><h2 class="section-title">Public Impact & Awards</h2><span class="section-meta">${C.awards.length} honors</span></div>
          <ul class="proof-list">
            ${C.leadership
              .map((l) =>
                proofCardHtml(
                  {
                    id: l.id,
                    title: l.name,
                    metric: l.metric?.value || l.dates,
                    sub: l.text,
                  },
                  activeArtifact
                )
              )
              .join('')}
          </ul>
          <ul class="facts-list" style="margin-top:12px">
            ${C.awards.map((a) => `<li><strong>${esc(a.name)}:</strong> ${esc(a.text)}</li>`).join('')}
          </ul>
        </section>`;
      bindProofCards();
      return;
    }

    if (tab === 'resume') {
      const edu = C.education[0];
      mainEl.innerHTML = `
        <div class="resume-preview">
          <div class="resume-actions">
            <span style="font-size:13px;font-weight:500">1-page formatted print layout ready</span>
            <button type="button" class="btn-print" id="btn-print-resume">Print / Save PDF</button>
          </div>
          <section class="dossier-block">
            <div class="section-head"><h2 class="section-title">Education</h2><span class="section-meta">${esc(edu.graduation)}</span></div>
            <p style="margin:0;font-size:13.5px"><strong>${esc(edu.school)}</strong> · ${esc(edu.degree)}</p>
            <p style="margin:3px 0 0;font-size:12.5px;color:var(--muted)">${esc(edu.standing)}. ${esc(edu.note)}</p>
          </section>
          <section class="dossier-block">
            <div class="section-head"><h2 class="section-title">Experience</h2><span class="section-meta">2024 to present</span></div>
            ${C.experience
              .map(
                (e) => `
              <div style="margin-bottom:12px">
                <div style="display:flex;justify-content:space-between;gap:8px;font-size:13.5px">
                  <strong>${esc(e.role)}, ${esc(e.org)}</strong>
                  <span class="mono" style="font-size:11px;color:var(--muted);white-space:nowrap">${esc(e.dates)}</span>
                </div>
                <p style="margin:3px 0 0;font-size:12.5px;color:var(--muted)">${esc(e.bullets?.[0] || e.text)}</p>
              </div>`
              )
              .join('')}
          </section>
          <section class="dossier-block">
            <div class="section-head"><h2 class="section-title">Technical Stack</h2></div>
            ${Object.entries(C.stack)
              .map(([k, arr]) => `<p style="margin:0 0 6px;font-size:12.5px"><strong>${esc(k)}:</strong> ${esc(arr.join(', '))}</p>`)
              .join('')}
          </section>
        </div>`;

      mainEl.querySelector('#btn-print-resume').addEventListener('click', () => window.print());
      return;
    }

    if (tab === 'contact') {
      mainEl.innerHTML = `
        <section class="dossier-block">
          <div class="section-head"><h2 class="section-title">Contact</h2><span class="section-meta">${esc(C.person.based)}</span></div>
          <div class="contact-box">
            <div class="contact-row">
              <a href="mailto:${esc(C.contact.email)}">${esc(C.contact.email)}</a>
              <button type="button" class="copy-btn" id="btn-copy-email">Copy my email address</button>
            </div>
            <p class="status-line" id="copy-status" aria-live="polite"></p>
            <div class="contact-row">
              <span>GitHub</span>
              <a href="${esc(C.contact.github)}" target="_blank" rel="noopener">github.com/abhisomala</a>
            </div>
            <div class="contact-row">
              <span>LinkedIn</span>
              <a href="${esc(C.contact.linkedin)}" target="_blank" rel="noopener">linkedin.com/in/abhijitsomala</a>
            </div>
          </div>
        </section>`;

      mainEl.querySelector('#btn-copy-email').addEventListener('click', async () => {
        const st = mainEl.querySelector('#copy-status');
        try {
          await navigator.clipboard.writeText(C.contact.email);
          st.textContent = C.copy.site.contact.copied;
        } catch {
          st.textContent = C.copy.site.contact.copyFailed.replace('{email}', C.contact.email);
        }
      });
    }
  }

  function bindProofCards() {
    mainEl.querySelectorAll('[data-artifact]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onSelectArtifact(btn.dataset.artifact);
      });
    });
  }

  return { render };
}
