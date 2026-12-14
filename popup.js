const STOPS = {
  minutes: [0, 5, 10, 30],
  videos: [0, 3, 5, 10]
};
const CUSTOM_STOP = 4; // Last slider position

const power = document.getElementById('power');
const statusText = document.getElementById('status');
const modeButtons = document.querySelectorAll('[data-mode]');
const slider = document.getElementById('slider');
const stops = document.getElementById('stops');
const customInput = document.getElementById('custom');
const summary = document.getElementById('summary');

const timeLeft = document.getElementById('timeLeft');
const timeNote = document.getElementById('timeNote');

let settings;

function render() {
  const mode = settings.limitMode;
  const { value, custom } = settings[mode];
  const stop = custom ? CUSTOM_STOP : STOPS[mode].indexOf(value);

  power.setAttribute('aria-pressed', settings.enabled);
  statusText.textContent = settings.enabled ? 'Auto-scroll is on' : 'Auto-scroll is off';

  for (const button of modeButtons) {
    button.setAttribute('aria-pressed', button.dataset.mode === mode);
  }

  const labels = STOPS[mode].map((n) => (mode === 'minutes' && n ? `${n}m` : `${n}`));
  labels.push(custom ? '' : 'Custom'); // The number box takes this label's place
  stops.replaceChildren(...labels.map((text, i) => {
    const label = document.createElement('span');
    label.textContent = text;
    label.style.left = `${(i / CUSTOM_STOP) * 100}%`;
    label.classList.toggle('active', i === stop);
    label.addEventListener('click', () => {
      selectStop(i);
      focusCustom();
    });
    return label;
  }));

  slider.value = stop;
  customInput.hidden = !custom;
  // Don't rewrite the box while it's being typed in
  if (document.activeElement !== customInput) customInput.value = value;

  const amount = `${value} ${value === 1 ? mode.slice(0, -1) : mode}`;
  summary.textContent = value ? `Asks after ${amount}, once the current Short ends.` : 'Never asks.';
  slider.setAttribute('aria-valuetext', value ? amount : 'Never');
}

// ---------- Time left ----------

function showTimer(left, note) {
  latestRequest++; // Anything still in progress is now out of date
  timeLeft.textContent = left;
  timeNote.textContent = note;
}

// Ask every tab; only ones on a Shorts page answer
async function getProgress() {
  const tabs = await chrome.tabs.query({});
  const answers = await Promise.all(tabs.map((tab) => Promise.race([
    chrome.tabs.sendMessage(tab.id, 'progress').catch(() => null),
    new Promise((resolve) => setTimeout(resolve, 400, null)) // Don't wait on sleeping tabs
  ])));
  const found = answers.filter(Boolean);
  return found.find((p) => p.playing) ?? found.find((p) => p.waiting) ?? found[0];
}

let latestRequest = 0;

async function updateTimer() {
  if (!settings.enabled) return showTimer('', '');
  if (!settings[settings.limitMode].value) return showTimer('', 'No pause set');

  const request = ++latestRequest;
  const progress = await getProgress();
  if (request !== latestRequest) return; // A newer update has taken over
  const mode = settings.limitMode;
  const limit = settings[mode].value;

  if (!progress) return showTimer('', 'Open a Short to start the timer');
  if (progress.waiting) return showTimer('Paused', 'Click Keep watching on YouTube');

  if (mode === 'videos') {
    const left = Math.max(1, limit - progress.watchedCount);
    return showTimer(left, left === 1 ? 'video left, then it pauses' : 'videos left');
  }

  const seconds = Math.max(0, Math.ceil((limit * 60000 - progress.watchedMs) / 1000));
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  if (progress.lastShort) showTimer(clock, 'Pausing after this Short');
  else showTimer(clock, progress.playing ? 'left' : 'left (video paused)');
}

function save(changes) {
  Object.assign(settings, changes);
  render();
  chrome.storage.local.set(changes).then(updateTimer);
}

power.addEventListener('click', () => save({ enabled: !settings.enabled }));

for (const button of modeButtons) {
  button.addEventListener('click', () => save({ limitMode: button.dataset.mode }));
}

function selectStop(stop) {
  const mode = settings.limitMode;
  if (stop === CUSTOM_STOP) {
    // Start from the previous stop's number
    save({ [mode]: { value: settings[mode].value || 1, custom: true } });
  } else {
    save({ [mode]: { value: STOPS[mode][stop], custom: false } });
  }
}

function focusCustom() {
  if (!customInput.hidden) {
    customInput.focus();
    customInput.select();
  }
}

slider.addEventListener('input', () => selectStop(Number(slider.value)));
// Fires when the mouse is released, so the box doesn't grab focus mid-drag
slider.addEventListener('click', focusCustom);

customInput.addEventListener('input', () => {
  customInput.value = customInput.value.replace(/[^0-9]/g, ''); // Digits only
  const value = Number(customInput.value);
  if (value > 0) {
    save({ [settings.limitMode]: { value, custom: true } });
  }
});
customInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') customInput.blur();
});
// Put the saved number back if the box was left empty or at 0
customInput.addEventListener('blur', render);

chrome.storage.local.get(DEFAULT_SETTINGS).then((saved) => {
  settings = saved;
  render();
  updateTimer();
  setInterval(updateTimer, 500);
});
