// Contact copy and the printed résumé. Facts come only from content.js.
import * as C from '../shared/content.js';
import { esc } from './render.js';

const $ = (s) => document.querySelector(s);

export function resume() {
  const e = C.education[0];
  const row = (a, b) => `<p class="r-row"><span>${esc(a)}</span><span>${esc(b ?? '')}</span></p>`;
  const ul = (xs) => (xs?.length ? `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  return `<h1>${esc(C.person.name)}</h1>
<p>${[C.person.based, C.contact.email, C.contact.github.replace('https://', ''), C.contact.linkedin.replace('https://www.', '')].filter(Boolean).map(esc).join(' · ')}</p>
<h2>Education</h2>${row(`${e.school}, ${e.degree}`, e.graduation)}<p>${esc(e.note)}</p>
<h2>Experience</h2>${C.experience
    .map((x) => `${row(`${x.role}, ${x.org}`, x.dates)}${ul(x.bullets?.length ? x.bullets : [x.text])}${x.earlier ? row(`${x.earlier.role}, ${x.org}`, x.earlier.dates) + ul(x.earlierBullets) : ''}`)
    .join('')}
<h2>Projects</h2>${C.projects.map((p) => `${row(p.name, p.dates ?? p.tag)}<p>${esc(p.oneLine)}</p>${ul(p.id === 'algae' ? p.facts.slice(1, 4) : p.facts.slice(0, 2))}`).join('')}
<h2>Public impact</h2>${C.leadership.map((l) => `${row(`${l.role}, ${l.name}`, l.dates)}<p>${esc(l.text)}</p>`).join('')}
<h2>Awards</h2><p>${C.awards.map((a) => esc(a.name)).join(' · ')}</p>
<h2>Skills</h2>${Object.entries(C.skills).map(([k, v]) => `<p><b>${esc(k)}:</b> ${esc(v.join(', '))}</p>`).join('')}`;
}

export function createContact() {
  let timer = 0;
  const say = (text, state) => {
    const note = $('#page .copy-note');
    if (state) note.dataset.state = state;
    else delete note.dataset.state;
    note.innerHTML = `<span>${text}</span>`;
  };
  const idle = () => 'Press the address to copy it';

  document.addEventListener('click', async (e) => {
    if (e.target.closest('button.print')) return print();
    const link = e.target.closest('.email a');
    if (!link || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(C.contact.email);
      say('Copied', 'ok');
      timer = setTimeout(() => say(idle()), 2000);
    } catch {
      // no clipboard: select the address so one keystroke finishes the job
      getSelection().selectAllChildren(link);
      const mac = /Mac|iPhone|iPad/.test(navigator.platform);
      say(matchMedia('(pointer: coarse)').matches ? 'Selected. Use your copy menu.' : `Press ${mac ? '⌘C' : 'Ctrl+C'}`, 'fail');
    }
  });

  addEventListener('beforeprint', () => {
    let sheet = $('#resume');
    if (!sheet) {
      sheet = document.createElement('article');
      sheet.id = 'resume';
      document.body.append(sheet);
      document.body.classList.add('has-resume');
    }
    sheet.innerHTML = resume();
  });
}
