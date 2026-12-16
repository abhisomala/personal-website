const walkthrough = document.querySelector('.walkthrough');
const controls = document.querySelector('.step-controls');
const next = document.querySelector('#next-step');
const title = document.querySelector('.demo-title');
const detail = document.querySelector('.demo-detail');
const status = document.querySelector('.demo-status');
const content = document.querySelector('.demo-content');
const number = document.querySelector('#step-number');
const announcement = document.querySelector('#demo-announcement');
const nextLabel = document.querySelector('#next-label');
const nextIcon = next.querySelector('use');
const visuals = [...document.querySelectorAll('.demo-visual')];
const buttons = [...controls.querySelectorAll('button')];
const steps = [
  ['Voice request', '“Find the application form.”', 'Start with a request, in your own words.'],
  ['Plan the task', 'One request. A sequence of actions.', 'Agents turn intent into steps on the web.'],
  ['Carry it through', 'From a request to a result.', 'Execute the task and hear the outcome.'],
];
let selected = 0;

function selectStep(index, animate) {
  if (index === selected) return;
  selected = index;
  walkthrough.dataset.step = String(index);
  [status.textContent, title.textContent, detail.textContent] = steps[index];
  number.textContent = String(index + 1);
  announcement.textContent = `Step ${index + 1} of 3. ${steps[index][0]}.`;
  visuals.forEach((visual, i) => { visual.hidden = i !== index; });
  buttons.forEach((button, i) => { button.setAttribute('aria-pressed', String(i === index)); });
  next.setAttribute('aria-label', index === 2 ? 'Replay walkthrough from the beginning' : 'Next walkthrough step');
  nextLabel.textContent = index === 2 ? 'Replay' : 'Next';
  nextIcon.setAttribute('href', index === 2 ? '#restart' : '#arrow');
  content.classList.remove('changing');
  if (animate) requestAnimationFrame(() => content.classList.add('changing'));
}

controls.hidden = false;
document.querySelector('.demo-bottom').hidden = false;
buttons.forEach((button, index) => button.addEventListener('click', event => selectStep(index, event.detail > 0)));
next.addEventListener('click', event => selectStep((selected + 1) % steps.length, event.detail > 0));
