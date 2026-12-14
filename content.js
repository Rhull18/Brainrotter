const NO_VIDEO_WAIT_MS = 12000; // How long to show an item that has no video
const MAX_TICK_MS = 65000;      // Hidden tabs may only tick once a minute; longer gaps mean sleep

let settings = { ...DEFAULT_SETTINGS, enabled: false }; // Off until saved settings load
let isScrolling = false;
let lastPlayingVideo = null;
let unloopedVideo = null;

// "Still watching?" progress
let watchedMs = 0;
let watchedCount = 0;
let counted = false; // Whether the current item is already in watchedCount
let lastTick = Date.now();
let lastWatched = 0; // When watch time was last added
let notice = null; // "Pausing after this Short" label
let prompt = null; // { host, path, video } while the question is on screen

// Item without a video that is currently on screen
let noVideoItem = null;
let noVideoPath = '';
let noVideoSince = 0;

function resetProgress() {
  watchedMs = 0;
  watchedCount = 0;
}

function addWatchTime(ms) {
  watchedMs += ms;
  lastWatched = Date.now();
}

// The popup asks for this while it's open, to show what's left
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message !== 'progress' || !location.pathname.startsWith('/shorts/')) return;
  sendResponse({
    watchedMs,
    watchedCount,
    playing: Date.now() - lastWatched < 1500,
    lastShort: Boolean(notice),
    waiting: Boolean(prompt)
  });
});

// ---------- Settings ----------

function applySettings(next) {
  const wasEnabled = settings.enabled;
  settings = next;
  resetProgress();
  noVideoItem = null;

  if (!settings.enabled) {
    const pausedVideo = prompt?.video;
    closePrompt();
    if (wasEnabled) restoreLooping();
    pausedVideo?.play().catch(() => {});
  } else if (prompt) {
    // Changing a setting shows someone is there
    keepWatching();
  }
}

// Give the current Short its normal looping back when switched off
function restoreLooping() {
  if (!unloopedVideo) return;
  unloopedVideo.loop = true;
  if (unloopedVideo.ended && unloopedVideo.isConnected) {
    unloopedVideo.play().catch(() => {});
  }
  unloopedVideo = null;
}

chrome.storage.local.get(DEFAULT_SETTINGS).then(applySettings);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    chrome.storage.local.get(DEFAULT_SETTINGS).then(applySettings);
  }
});

// ---------- "Still watching?" ----------

function limitReached() {
  const limit = settings[settings.limitMode].value;
  if (!limit) return false;
  return settings.limitMode === 'minutes'
    ? watchedMs >= limit * 60000
    : watchedCount >= limit;
}

// Will the limit be up by the time the current item ends?
function isLastItem(msLeft) {
  const limit = settings[settings.limitMode].value;
  if (!limit) return false;
  if (settings.limitMode === 'minutes') return watchedMs + msLeft >= limit * 60000;
  return watchedCount + (counted ? 0 : 1) >= limit;
}

function setNotice(visible) {
  if (visible === Boolean(notice)) return;
  if (!visible) {
    notice.remove();
    notice = null;
    return;
  }
  notice = document.createElement('div');
  notice.popover = 'manual'; // Top layer, so it also shows over fullscreen
  notice.setAttribute('role', 'status');
  notice.textContent = 'Pausing after this Short';
  notice.style.cssText = 'position:fixed;inset:72px 0 auto;margin:0 auto;width:fit-content;' +
    'padding:10px 18px;border:0;border-radius:20px;background:#212121;color:#fff;' +
    'font:600 15px system-ui,sans-serif;box-shadow:0 4px 20px #000a;pointer-events:none';
  document.documentElement.append(notice);
  notice.showPopover();
}

function showPrompt(video) {
  setNotice(false);
  video?.pause();

  const host = document.createElement('div');
  host.popover = 'manual'; // Top layer, so it also shows over fullscreen
  host.style.cssText = 'border:0;padding:0;background:none;margin:auto;overflow:visible';

  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `
    div { padding: 28px 36px; border-radius: 16px; background: #212121; color: #fff;
          font: 16px system-ui, sans-serif; text-align: center; box-shadow: 0 8px 40px #000a; }
    p { margin: 0 0 18px; font-size: 22px; font-weight: 600; }
    button { padding: 12px 24px; border: 0; border-radius: 24px; background: #e00; color: #fff;
             font: inherit; font-weight: 600; cursor: pointer; }
    button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
  `;
  const box = document.createElement('div');
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Still watching?');
  const text = document.createElement('p');
  text.textContent = 'Still watching?';
  const button = document.createElement('button');
  button.textContent = 'Keep watching';
  button.addEventListener('click', keepWatching);
  box.append(text, button);
  root.append(style, box);

  // Stop YouTube's keyboard shortcuts reacting to keys pressed on the button
  host.addEventListener('keydown', (e) => e.stopPropagation());

  document.documentElement.append(host);
  host.showPopover();
  button.focus();
  prompt = { host, path: location.pathname, video };
}

function closePrompt() {
  prompt?.host.remove();
  prompt = null;
}

function keepWatching() {
  setNotice(false);
  closePrompt();
  resetProgress();
  advanceToNextShort();
}

// ---------- Advancing ----------

function advanceToNextShort() {
  if (isScrolling) return;
  isScrolling = true;

  // 1. Try clicking YouTube's built-in "Next" button first
  const nextBtn = document.querySelector('#navigation-button-down button');
  if (nextBtn && !nextBtn.disabled) {
    nextBtn.click();
  } else {
    // 2. Fallback for unfocused windows: physically scroll the Shorts snap container
    const container = document.querySelector('#shorts-container');
    if (container) {
      container.scrollBy({
        top: window.innerHeight,
        behavior: 'smooth'
      });
    }
  }

  // Cooldown to prevent skipping multiple videos during the scroll animation
  setTimeout(() => {
    isScrolling = false;
  }, 1200);
}

// The current item is done: ask if the limit is up, otherwise move on
function finishItem(video) {
  if (isScrolling) return;

  // Count each item once, even if moving on takes several tries
  if (!counted) {
    counted = true;
    watchedCount++;
  }

  if (limitReached()) {
    showPrompt(video);
  } else {
    advanceToNextShort();
  }
}

// ---------- Finding what's on screen ----------

function coversY(element, y) {
  const rect = element.getBoundingClientRect();
  return rect.height > 0 && rect.width > 0 && rect.top <= y && rect.bottom >= y;
}

function findCurrent() {
  const container = document.querySelector('#shorts-container');
  if (!container) return {};
  const rect = container.getBoundingClientRect();
  const middle = rect.top + rect.height / 2;

  const item = Array.from(document.querySelectorAll('#shorts-inner-container > *'))
    .find(el => coversY(el, middle));

  // The playing video, or the one we last saw playing (it may have just ended).
  // Off-screen videos don't count: they belong to another item.
  const visible = Array.from(container.querySelectorAll('video')).filter(v => coversY(v, middle));
  const playing = visible.find(v => !v.paused);
  if (playing) lastPlayingVideo = playing;
  const video = playing ?? (visible.includes(lastPlayingVideo) ? lastPlayingVideo : null);

  return { item, video, hasVideo: visible.length > 0 };
}

// ---------- Main loop ----------

function check() {
  const now = Date.now();
  const elapsed = now - lastTick;
  lastTick = now;

  // Moving to another Short or page by hand answers the question
  if (prompt && location.pathname !== prompt.path) {
    closePrompt();
    resetProgress();
  }

  if (!settings.enabled || prompt) {
    setNotice(false);
    return;
  }
  if (!location.pathname.startsWith('/shorts/')) {
    setNotice(false);
    noVideoItem = null;
    return;
  }

  const { item, video, hasVideo } = findCurrent();

  // Items without a video never "end", so move on after a normal viewing time
  if (item && !hasVideo) {
    if (item !== noVideoItem || location.pathname !== noVideoPath) {
      noVideoItem = item;
      noVideoPath = location.pathname;
      counted = false;
      noVideoSince = now;
    } else {
      if (elapsed < MAX_TICK_MS) addWatchTime(elapsed);
      if (now - noVideoSince >= NO_VIDEO_WAIT_MS) {
        noVideoSince = now;
        finishItem(null);
      }
    }
    if (!prompt) setNotice(isLastItem(NO_VIDEO_WAIT_MS - (now - noVideoSince)));
    return;
  }
  noVideoItem = null;

  if (!video || !video.duration) return;
  if (!video.paused && elapsed < MAX_TICK_MS) addWatchTime(elapsed);

  // Force loop off continuously
  if (video.loop) {
    video.loop = false;
    unloopedVideo = video;
  }

  // Advance just before the end, or once it has stopped there if a late check missed
  // that window. A video the user paused partway through is left alone.
  const timeRemaining = video.duration - video.currentTime;
  if (timeRemaining > 1) counted = false; // Not near its end, so this is a new play
  if (!isScrolling) setNotice(isLastItem((timeRemaining * 1000) / (video.playbackRate || 1)));
  if (video.ended || timeRemaining <= 0.05 || (timeRemaining <= 0.25 && !video.paused)) {
    finishItem(video);
  }
}

// Run a lightweight check every 250ms. Hidden tabs slow this to once a second or less,
// so also check on the video's own events, which keep firing while it plays.
setInterval(check, 250);
for (const event of ['timeupdate', 'play', 'pause', 'ended']) {
  document.addEventListener(event, check, true); // Media events don't bubble, so capture them
}
