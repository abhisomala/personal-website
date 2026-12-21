// Dedicated modal sheet for Printable 1-Page Résumé and Contact/Recognition.
import * as C from '../../shared/content.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cp = C.copy || {};

export function createSheet({ say, reduce }) {
  const sheet = document.getElementById('sheet');
  const body = document.getElementById('sheet-body');
  const title = document.getElementById('sheet-title');
  const scrim = document.getElementById('scrim');
  const printBtn = document.getElementById('sheet-print');
  const closeBtn = document.getElementById('sheet-close');
  const sheetTriggers = [...document.querySelectorAll('[data-sheet]')];

  const person = C.person;
  const pc = cp.person || {};
  const exp = C.experience || [];
  const lead = C.leadership || [];
  const link = (href, text) => `<a href="${esc(href)}" rel="noopener" target="_blank">${esc(text)}</a>`;
  const metricLine = (m) => {
    if (!m) return '';
    if (m.from) return `${esc(m.label)}: <span class="fig">${esc(m.from)}</span> to <span class="fig">${esc(m.to)}</span>`;
    return `${esc(m.label)}: <span class="fig">${esc(m.value)}</span>${m.extra ? `, ${esc(m.extra)}` : ''}`;
  };
  const hasMetricInText = (e) => {
    if (!e.metric || !e.text) return false;
    const needle = e.metric.to || e.metric.value || '';
    return Boolean(needle && e.text.toLowerCase().includes(needle.toLowerCase()));
  };

  const resumeHTML = `
  <article class="resume" aria-labelledby="r-name">
    <header class="r-head">
      <h2 id="r-name">${esc(person.name)}</h2>
      <p>${esc(pc.short || person.role)}</p>
      <p class="r-contact">${link('mailto:' + C.contact.email, C.contact.email)} / ${link(C.contact.github, 'github.com/abhisomala')} / ${link(C.contact.linkedin, 'linkedin.com/in/abhijitsomala')} / ${esc(person.based)}</p>
    </header>
    <section>
      <h3>Education</h3>
      ${C.education.map((e) => `<div class="r-row"><p><b>${esc(e.school)}</b>, ${esc(e.degree)}</p><p class="r-date">${esc(e.graduation)}</p><p class="r-sub">${esc(e.standing)}. ${esc(e.note)}</p></div>`).join('')}
    </section>
    <section>
      <h3>Experience</h3>
      ${exp.map((e) => `<div class="r-row"><p><b>${esc(e.role)}</b>, ${esc(e.org)}</p><p class="r-date">${esc(e.dates)}</p>${e.text ? `<p class="r-sub">${esc(e.text)}${e.metric && !hasMetricInText(e) ? ` ${metricLine(e.metric)}.` : ''}</p>` : ''}</div>`).join('')}
    </section>
    <section>
      <h3>Projects</h3>
      ${C.projects.map((p) => `<div class="r-row"><p><b>${esc(p.name)}</b>, ${esc(p.tag)}</p><p class="r-date">${esc(p.dates || '')}</p><p class="r-sub">${esc(cp.projects?.[p.id]?.line || p.oneLine)}${p.team ? ` Team: ${esc(p.team.join(', '))} and me.` : ''}</p></div>`).join('')}
    </section>
    <section>
      <h3>Public impact</h3>
      ${lead.map((l) => `<div class="r-row"><p><b>${esc(l.role)}</b>, ${esc(l.name)}</p><p class="r-date">${esc(l.dates)}</p><p class="r-sub">${esc(l.text)}</p></div>`).join('')}
    </section>
    <section>
      <h3>Awards</h3>
      <ul class="r-list">${C.awards.map((a) => `<li><b>${esc(a.name)}.</b> ${esc(a.text)}</li>`).join('')}</ul>
    </section>
    <section>
      <h3>Skills</h3>
      ${Object.entries(C.stack || C.skills).map(([k, v]) => `<p class="r-skill"><b>${esc(k)}</b> ${esc(v.join(', '))}</p>`).join('')}
    </section>
  </article>`;

  const contactHTML = `
  <div class="contact-sheet">
    <p class="ins-lede">${esc(pc.line || person.line)}</p>
    <p class="ins-copy">Email is the fastest way to reach me. Based between ${esc(person.based)}.</p>
    <div class="contact-links">
      <a class="act primary" href="mailto:${esc(C.contact.email)}">${esc(C.contact.email)}</a>
      <button type="button" class="act" id="copy-email">Copy email address</button>
      ${link(C.contact.github, 'GitHub')}
      ${link(C.contact.linkedin, 'LinkedIn')}
    </div>
    <p class="ins-meta" id="copy-status" aria-live="polite"></p>

    <h3>Education</h3>
    ${C.education.map((e) => `<p class="ins-copy"><b>${esc(e.school)}</b>, ${esc(e.place)}. ${esc(e.degree)}. ${esc(e.standing)}, ${esc(e.graduation)}. ${esc(e.note)}</p>`).join('')}

    <h3>Public impact</h3>
    ${lead.map((l) => `<p class="ins-copy"><b>${esc(l.name)}</b> (${esc(l.dates)}). ${esc(cp.leadership?.[l.id]?.story || l.text)}</p>`).join('')}

    <h3>Awards</h3>
    <ul class="fact-list">${C.awards.map((a) => `<li><b>${esc(a.name)}.</b> ${esc(a.text)}</li>`).join('')}</ul>

    <h3>Technical stack</h3>
    ${Object.entries(C.stack || C.skills).map(([k, v]) => `<p class="r-skill"><b>${esc(k)}:</b> ${esc(v.join(', '))}</p>`).join('')}
  </div>`;

  let isOpen = false;
  let opener = null;
  let kind = null;

  function open(which, from = null) {
    opener = from || document.activeElement;
    kind = which;
    const isResume = which === 'resume';
    title.textContent = isResume ? 'Résumé' : 'Contact & Credentials';
    printBtn.hidden = !isResume;
    body.innerHTML = isResume ? resumeHTML : contactHTML;
    body.scrollTop = 0;

    if (!isResume) {
      const copyBtn = body.querySelector('#copy-email');
      const status = body.querySelector('#copy-status');
      body.querySelectorAll('.contact-links a').forEach((a) => a.classList.add('act'));
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(C.contact.email);
          status.textContent = cp.site?.contact?.copied || 'Email address copied.';
        } catch {
          status.textContent = (cp.site?.contact?.copyFailed || 'Copying failed. My email is {email}.').replace('{email}', C.contact.email);
        }
      });
    }

    sheetTriggers.forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.sheet === which)));
    sheet.inert = false;
    sheet.classList.add('open');
    scrim.classList.add('on');
    isOpen = true;
    setTimeout(() => title.focus({ preventScroll: true }), reduce.matches ? 0 : 40);
    say(`${title.textContent} opened. Press Escape to close.`);
  }

  function close(silent = false) {
    if (!isOpen) return;
    isOpen = false;
    kind = null;
    sheet.classList.remove('open');
    scrim.classList.remove('on');
    sheet.inert = true;
    sheetTriggers.forEach((b) => b.setAttribute('aria-expanded', 'false'));
    if (!silent && opener && document.contains(opener)) opener.focus({ preventScroll: true });
    if (!silent) say('Closed panel.');
  }

  printBtn.addEventListener('click', () => window.print());
  closeBtn.addEventListener('click', () => close());
  scrim.addEventListener('click', () => close());

  return {
    open,
    close,
    isOpen: () => isOpen,
    current: () => kind
  };
}
