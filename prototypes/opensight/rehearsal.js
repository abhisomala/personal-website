/* Fixed local examples illustrate documented mechanics, not live inference or scraped output. */
const stages = [
  {request:'Find me research on omega-3 and brain health.', note:'OpenSight is a voice-first assistant for blind and low-vision users. Here, you choose the requests instead of speaking.', next:'Rehearse the task', cue:'Your first request', status:'Waiting for you', announcement:'Ready. Choose Rehearse the task to begin.'},
  {request:'Find me research on omega-3 and brain health.', note:'The request becomes a research task. The topic is stored so the next request can refer back to it.', next:'Find supplements for that under $30', cue:'Research request', status:'Research task', announcement:'Research task opened. Two illustrative results are shown. Topic stored: omega-3 and brain health.', html:`<div class="result-heading"><h3 id="action-title">Research results</h3><span>2 sample records</span></div><div class="result-row"><span class="result-number">1</span><div><h4>Example research result A</h4><p>Topic match: omega-3 and brain health</p></div></div><div class="result-row"><span class="result-number">2</span><div><h4>Example research result B</h4><p>Topic match: omega-3 and brain health</p></div></div><p class="source-note">These are neutral sample records, not scientific findings or citations.</p>`},
  {request:'Find supplements for that under $30.', note:'“That” carries the previous topic into a different task. You add a budget, not the whole request again.', next:'Open the first one', cue:'A connected request', status:'Shopping task', announcement:'Shopping task opened with the previous topic and a budget under 30 dollars. Two fixed sample products are shown.', html:`<div class="result-heading"><h3 id="action-title">Shopping results</h3><span>Illustrative data</span></div><div class="carry-note">Searching for <strong id="context-term">omega-3</strong><span>·</span><strong>under $30</strong></div><div class="result-row"><span class="result-number">1</span><div><h4>Example omega-3 capsules</h4><p>Sample result A · 60 capsules</p></div><span class="price">$24</span></div><div class="result-row"><span class="result-number">2</span><div><h4>Example omega-3 softgels</h4><p>Sample result B · 30 softgels</p></div><span class="price">$28</span></div><p class="source-note">Fixed examples. No live inventory, product recommendation or purchase.</p>`},
  {request:'Open the first one.', note:'The follow-up refers to the stored result list. The first sample product becomes the active page.', next:'What are its ingredients?', cue:'A result becomes a page', status:'Page selected', announcement:'The first sample product is now the active page: Example omega-3 capsules. Sample price 24 dollars.', html:`<article class="page-article"><p class="sample-tag">Sample product page · result A</p><h3 id="action-title">Example omega-3 capsules</h3><p class="page-price">$24</p><dl><div><dt>Quantity</dt><dd>60 capsules</dd></div><div><dt>Ingredients on this example page</dt><dd>Fish oil, gelatin, glycerin, water</dd></div></dl><p class="source-note">This is a fixed illustrative page, not an actual product listing.</p></article>`},
  {request:'What are its ingredients?', note:'“Its” points to the active page. The answer uses that page’s details, rather than starting an unrelated search.', next:'Replay the rehearsal', cue:'A page-grounded follow-up', status:'Page details', announcement:'Answer from the active sample page: fish oil, gelatin, glycerin and water. Rehearsal complete. No real product was searched or purchased.', html:`<div class="result-heading"><h3 id="action-title">From the active page</h3></div><p class="answer-quote">“The example page lists fish oil, gelatin, glycerin and water.”</p><p class="source-note">Source: Example omega-3 capsules, the first result you opened. These ingredients are illustrative, not verified product data.</p><a class="completion-link" href="#facts">See the engineering behind the handoff <span aria-hidden="true">↗</span></a>`}
];
const byId = id => document.getElementById(id);
const originalReady = byId('action-content').innerHTML;
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let step = 0;
let contentAnimation;
let transfer;

function clearTransfer() {
  if (!transfer) return;
  transfer.animation.cancel();
  transfer.node.remove();
  transfer.target.style.opacity = '';
  transfer = null;
}

function measureSource(element) {
  if (!element) return null;
  return {rect:element.getBoundingClientRect(), font:getComputedStyle(element).font, text:element.textContent};
}

// Context is copied, not consumed. The selected result, instead, becomes the page.
function transferArtifact(source, target, {copy = false} = {}) {
  if (!source || !target || !target.animate) return;
  const destination = target.getBoundingClientRect();
  // On a phone, keep the transformation in view instead of flying below the viewport.
  if (source.rect.top < 0 || source.rect.bottom > innerHeight || destination.top < 0 || destination.bottom > innerHeight) return;
  const node = document.createElement('span');
  node.className = `transfer-artifact${copy ? ' transfer-context' : ''}`;
  node.textContent = copy ? 'omega-3' : source.text;
  node.setAttribute('aria-hidden', 'true');
  Object.assign(node.style, {left:`${source.rect.left}px`, top:`${source.rect.top}px`, font:source.font, width:`${source.rect.width}px`});
  document.body.append(node);
  if (!copy) target.style.opacity = '0';
  const scale = copy ? 1 : parseFloat(getComputedStyle(target).fontSize) / parseFloat(source.font.match(/([\d.]+)px/)?.[1] || '16');
  const dx = destination.left - source.rect.left;
  const dy = destination.top - source.rect.top;
  const animation = node.animate([
    {transform:'translate(0,0) scale(1)', opacity:1},
    {transform:`translate(${dx * .35}px,${dy * .7}px) scale(${1 + (scale - 1) * .5})`, opacity:1, offset:.5},
    {transform:`translate(${dx}px,${dy}px) scale(${scale})`, opacity:1, offset:.88},
    {transform:`translate(${dx}px,${dy}px) scale(${scale})`, opacity:0}
  ], {duration:copy ? 580 : 420, easing:'cubic-bezier(.23,1,.32,1)'});
  transfer = {animation, node, target};
  animation.onfinish = () => {
    node.remove();
    target.style.opacity = '';
    if (transfer?.animation === animation) transfer = null;
  };
}

function setStep(nextStep, {announce = true, animate = false, updateUrl = true} = {}) {
  clearTransfer();
  const previousStep = step;
  const canAnimate = animate && !motionPreference.matches;
  const contextSource = canAnimate && previousStep === 1 && nextStep === 2 ? measureSource(byId('memory-topic')) : null;
  const resultSource = canAnimate && previousStep === 2 && nextStep === 3 ? measureSource(document.querySelector('.result-row h4')) : null;
  step = Number.isInteger(nextStep) && nextStep >= 0 && nextStep < stages.length ? nextStep : 0;
  const current = stages[step];
  byId('stage').dataset.step = step;
  byId('request-text').textContent = current.request;
  byId('request-note').textContent = current.note;
  byId('advance-label').textContent = current.next;
  byId('cue-label').textContent = current.cue;
  byId('step-count').textContent = step ? `${step} of 4` : 'Ready when you are';
  byId('action-status').textContent = current.status;
  contentAnimation?.cancel();
  byId('action-content').innerHTML = current.html || originalReady;
  byId('previous').disabled = step === 0;
  byId('reset').disabled = step === 0;
  byId('memory-topic').textContent = step ? 'Omega-3 & brain health' : 'Not set yet';
  byId('memory-budget').textContent = step > 1 ? 'Under $30' : '—';
  byId('memory-page').textContent = step > 2 ? 'Example capsules · A' : 'None';
  byId('memory-topic').classList.toggle('changed', step === 1 || step === 2);
  byId('memory-budget').classList.toggle('changed', step === 2);
  byId('memory-page').classList.toggle('changed', step === 3 || step === 4);
  document.querySelectorAll('.step-nav [data-step]').forEach(link => {
    const position = Number(link.dataset.step);
    if (position === step) link.setAttribute('aria-current', 'step');
    else link.removeAttribute('aria-current');
    link.classList.toggle('done', position < step);
  });
  if (canAnimate && byId('action-content').animate) {
    if (contextSource) transferArtifact(contextSource, byId('context-term'), {copy:true});
    else if (resultSource) transferArtifact(resultSource, byId('action-title'));
    else contentAnimation = byId('action-content').animate([{opacity:.65, transform:'translateY(4px)'}, {opacity:1, transform:'translateY(0)'}], {duration:180, easing:'cubic-bezier(.23,1,.32,1)'});
  }
  if (announce) byId('announcement').textContent = current.announcement;
  if (updateUrl) {
    const url = new URL(location.href);
    if (step) url.searchParams.set('step', step);
    else url.searchParams.delete('step');
    history.replaceState(null, '', url);
  }
}

byId('advance').addEventListener('click', event => setStep(step === 4 ? 0 : step + 1, {animate:event.detail > 0}));
byId('previous').addEventListener('click', event => {
  setStep(step - 1, {animate:event.detail > 0});
  if (step === 0) byId('advance').focus({preventScroll:true});
});
byId('reset').addEventListener('click', () => {
  setStep(0);
  byId('advance').focus({preventScroll:true});
});
document.querySelectorAll('.step-nav [data-step]').forEach(link => link.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  setStep(Number(link.dataset.step), {animate:event.detail > 0});
}));

function showPage({focus = true} = {}) {
  clearTransfer();
  const target = location.hash.slice(1) || 'rehearsal';
  const page = document.querySelector(`.page[id="${CSS.escape(target)}"]`) || byId('rehearsal');
  document.querySelectorAll('.page').forEach(item => { item.hidden = item !== page; });
  document.querySelectorAll('.site-header nav a').forEach(link => {
    if (link.hash === `#${page.id}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  document.title = `Abhijit Somala — ${page.id === 'rehearsal' ? 'Task rehearsal' : page.querySelector('h1').textContent}`;
  if (focus) {
    const heading = page.querySelector('h1');
    heading.setAttribute('tabindex', '-1');
    heading.focus({preventScroll:true});
    window.scrollTo({top:0, behavior:'instant'});
  }
}
window.addEventListener('hashchange', () => showPage());
motionPreference.addEventListener('change', () => {
  clearTransfer();
  contentAnimation?.cancel();
});
window.addEventListener('popstate', () => {
  setStep(Number(new URLSearchParams(location.search).get('step')), {announce:false, updateUrl:false});
  showPage({focus:false});
});
setStep(Number(new URLSearchParams(location.search).get('step')), {announce:false, updateUrl:false});
showPage({focus:false});
