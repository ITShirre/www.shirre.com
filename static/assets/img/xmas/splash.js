/* SHIRRE Christmas welcome splash.
   Shows the web-v11 animation (e-card v2 ending: Merry Christmas fades out, SHIRRE logo floats in; 19.75 s, with music) once per browser session as a full-screen overlay, then fades out and removes itself.
   No cookies, no tracking, no network calls other than loading its own video/poster. */
(function () {
  'use strict';

  // ---- configuration -------------------------------------------------------
  var SHOW_UNTIL = '2026-12-31T23:59:00+08:00'; // inclusive end, Asia/Taipei (UTC+8)
  var SESSION_KEY = 'shirre_xmas_splash_seen';  // sessionStorage only
  var START_TIMEOUT_MS = 1800;                 // if playback hasn't started by then, skip
  var FALLBACK_EXTRA_MS = 3000;                // v4: hard stop = video duration (19.75 s) + this
  var FALLBACK_DEFAULT_MS = 23000;             // v11: hard stop if duration is unknown (19.75 s + ~3.25 s)
  var STALL_TIMEOUT_MS = 2500;                 // if playback stops progressing for this long mid-video, close
  var FADE_MS = 400;
  var PORTRAIT_QUERY = '(max-width: 767px), (orientation: portrait)';
  // --------------------------------------------------------------------------

  var root = document.getElementById('shirre-xmas-splash');
  if (!root) return;
  var video = root.querySelector('.shirre-xmas-splash__video');
  var skipBtn = root.querySelector('.shirre-xmas-splash__skip');
  var soundBtn = root.querySelector('.shirre-xmas-splash__sound');

  function removeNow() {
    if (root && root.parentNode) root.parentNode.removeChild(root);
  }
  function sessionSeen() {
    try { return window.sessionStorage.getItem(SESSION_KEY) === '1'; } catch (e) { return false; }
  }
  function markSeen() {
    try { window.sessionStorage.setItem(SESSION_KEY, '1'); } catch (e) { /* storage blocked: show at most once per page */ }
  }
  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // Decide early; if the splash will not be shown, remove the markup right away.
  if (sessionSeen() || reducedMotion() || Date.now() > Date.parse(SHOW_UNTIL) || !video) {
    removeNow();
    return;
  }
  markSeen();

  var html = document.documentElement;
  var prevFocus = document.activeElement;
  var started = false, closing = false, startTimer = null, fallbackTimer = null, stallTimer = null;
  var lastProgress = 0, soundOn = false, soundBlocked = false;
  var soundPrompt = root.querySelector('.shirre-xmas-splash__sound-prompt');

  // v11: prominent "🔊 Turn on BGM" button, shown only when the browser blocked playback with sound.
  function updatePrompt() {
    if (soundPrompt) soundPrompt.hidden = !(soundBlocked && !soundOn);
  }
  function onPromptClick() {
    soundBlocked = false;
    setSound(true);                              // unmute; playback continues from the current position
    updatePrompt();
    if (video.paused && !closing) {
      var q; try { q = video.play(); } catch (e) {}
      if (q && q.catch) q.catch(function () { setSound(false); soundBlocked = true; updatePrompt(); });
    }
  }

  function setSound(on) {
    soundOn = !!on;
    video.muted = !soundOn;
    if (soundOn) video.removeAttribute('muted');
    if (soundBtn) {
      soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
      soundBtn.setAttribute('aria-label', soundOn ? 'Turn off Christmas music' : 'Turn on Christmas music');
    }
    root.setAttribute('data-sound', soundOn ? 'on' : 'off');
    updatePrompt();
  }
  function onSoundClick() {
    setSound(!soundOn);
    if (started && video.paused && !closing) {
      var q; try { q = video.play(); } catch (e) {}
      if (q && q.catch) q.catch(function () { setSound(false); try { video.play(); } catch (e) {} });
    }
  }
  function armStall() {
    if (stallTimer) clearTimeout(stallTimer);
    stallTimer = setTimeout(function () {
      if (closing || !started) return;
      if (video.ended) return;
      if (Date.now() - lastProgress >= STALL_TIMEOUT_MS - 50) close('stalled');
      else armStall();
    }, STALL_TIMEOUT_MS);
  }

  function lockScroll(on) {
    html.classList[on ? 'add' : 'remove']('shirre-xmas-splash-lock');
  }
  function onKey(e) {
    if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); close('esc'); }
  }
  function cleanupTimers() {
    if (startTimer) { clearTimeout(startTimer); startTimer = null; }
    if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
    if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
  }
  function finish() {
    cleanupTimers();
    document.removeEventListener('keydown', onKey, true);
    try { video.pause(); video.muted = true; } catch (e) {}
    lockScroll(false);
    removeNow();
    if (prevFocus && prevFocus.focus && prevFocus !== document.body) {
      try { prevFocus.focus({ preventScroll: true }); } catch (e) {}
    }
  }
  function close(reason, instant) {
    if (closing) return;
    closing = true;
    root.setAttribute('data-close-reason', reason || '');
    if (instant) { finish(); return; }
    root.classList.add('is-leaving');
    setTimeout(finish, FADE_MS + 50);
  }

  function show() {
    var portrait = window.matchMedia && window.matchMedia(PORTRAIT_QUERY).matches;
    var kind = portrait ? 'square' : 'landscape';
    video.setAttribute('poster', video.getAttribute('data-poster-' + kind));
    video.src = video.getAttribute('data-' + kind);
    video.muted = true;          // required for autoplay
    video.defaultMuted = true;
    video.playsInline = true;
    video.loop = false;

    root.hidden = false;
    root.setAttribute('aria-hidden', 'false');
    root.setAttribute('data-variant', kind);
    lockScroll(true);
    document.addEventListener('keydown', onKey, true);
    skipBtn.addEventListener('click', function () { close('skip'); });
    if (soundBtn) soundBtn.addEventListener('click', onSoundClick);
    if (soundPrompt) soundPrompt.addEventListener('click', onPromptClick);
    try { skipBtn.focus({ preventScroll: true }); } catch (e) {}

    function onStarted() {
      if (started) return;
      started = true;
      lastProgress = Date.now();
      armStall();
      if (startTimer) { clearTimeout(startTimer); startTimer = null; }
      var d = video.duration;
      var ms = (isFinite(d) && d > 0) ? d * 1000 + FALLBACK_EXTRA_MS : FALLBACK_DEFAULT_MS;
      if (fallbackTimer) clearTimeout(fallbackTimer);
      fallbackTimer = setTimeout(function () { close('fallback'); }, ms);
    }
    video.addEventListener('playing', onStarted);
    video.addEventListener('timeupdate', function () {
      if (video.currentTime > 0) onStarted();
      lastProgress = Date.now();
    });
    video.addEventListener('ended', function () { close('ended'); });
    video.addEventListener('error', function () { close('error', !started); });

    startTimer = setTimeout(function () {
      if (!started) close('not-started', true);
    }, START_TIMEOUT_MS);
    // overall safety net even if nothing ever fires
    fallbackTimer = setTimeout(function () { close('fallback'); }, FALLBACK_DEFAULT_MS + START_TIMEOUT_MS);

    video.load();
    // try with sound first (only works if the browser/visitor allows it); otherwise start muted and let the
    // speaker button turn the music on.
    function playMuted() {
      soundBlocked = true;
      setSound(false);
      var q;
      try { q = video.play(); } catch (e) { close('play-threw', true); return; }
      if (q && typeof q.then === 'function') {
        q.then(onStarted, function () { close('autoplay-blocked', true); });
      }
    }
    setSound(true);
    var p;
    try { p = video.play(); } catch (e) { playMuted(); return; }
    if (p && typeof p.then === 'function') {
      p.then(onStarted, function () { if (!closing) playMuted(); });
    } else if (video.paused) {
      playMuted();
    }
  }

  // Don't compete with the page's own loading: start after window load, in idle time.
  function later(fn) { setTimeout(fn, 0); }
  if (document.readyState === 'complete') later(show);
  else window.addEventListener('load', function () { later(show); });
})();
