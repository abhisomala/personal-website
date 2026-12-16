'use strict';

const prediction = document.getElementById('prediction');
const output = document.getElementById('prediction-output');
const predictionPanel = document.getElementById('prediction-panel');
const resultPanel = document.getElementById('result-panel');
const announcement = document.getElementById('announcement');
const stage = document.querySelector('.stage');

// These cells describe schematic regions, not records or station locations.
const cells = document.createDocumentFragment();
for (let i = 0; i < 35; i += 1) cells.append(document.createElement('i'));
document.getElementById('patchwork').append(cells);

prediction.addEventListener('input', () => {
  output.value = (Number(prediction.value) / 1000).toFixed(3);
});

function reveal(withPrediction) {
  const guess = Number(prediction.value) / 1000;
  predictionPanel.hidden = true;
  resultPanel.hidden = false;
  stage.classList.add('revealed');
  document.getElementById('art-score').textContent = '0.512';
  document.getElementById('art-caption').textContent = 'Untouched holdout ROC-AUC';
  document.getElementById('step-indicator').textContent = 'The evidence';
  document.getElementById('stage-status').textContent = 'A geographic test the score didn’t survive.';
  document.getElementById('prediction-comparison').textContent = withPrediction
    ? `You predicted ${guess.toFixed(3)}. The reported result was ${Math.abs(guess - 0.512).toFixed(3)} ${guess >= 0.512 ? 'lower' : 'higher'}.`
    : 'Station-grouped CV: 0.761. New-state holdout: 0.512.';
  announcement.textContent = 'Result revealed. New-state holdout ROC-AUC 0.512, near chance. Research pipeline, not a deployable detector.';
  document.getElementById('result-title').focus({ preventScroll: true });
}

document.getElementById('prediction-form').addEventListener('submit', event => {
  event.preventDefault();
  reveal(true);
});
document.getElementById('skip-prediction').addEventListener('click', () => reveal(false));
document.getElementById('reset').addEventListener('click', () => {
  resultPanel.hidden = true;
  predictionPanel.hidden = false;
  stage.classList.remove('revealed');
  document.getElementById('art-score').textContent = '?';
  document.getElementById('art-caption').textContent = 'Never seen by the model';
  document.getElementById('step-indicator').textContent = 'Your turn';
  document.getElementById('stage-status').textContent = 'Same model. Different geography.';
  announcement.textContent = 'Prediction reset. Adjust your estimate or reveal the evidence again.';
  prediction.focus({ preventScroll: true });
});

let returnFocus = null;
function openDialog(id, trigger) {
  if (trigger) returnFocus = trigger;
  const current = document.querySelector('dialog[open]');
  if (current) current.close();
  document.getElementById(id).showModal();
}

document.querySelectorAll('[data-dialog]').forEach(button => {
  button.addEventListener('click', () => openDialog(button.dataset.dialog, button));
});
document.querySelectorAll('[data-switch]').forEach(button => {
  button.addEventListener('click', () => openDialog(button.dataset.switch));
});
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    // Wait until a sibling dialog has had the chance to open.
    queueMicrotask(() => {
      if (!document.querySelector('dialog[open]') && returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    });
  });
});
document.querySelectorAll('.return-experiment').forEach(button => {
  button.addEventListener('click', () => document.querySelector('dialog[open]').close());
});
