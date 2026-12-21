'use strict';
// Resize the embedded browsing context rather than transforming the game canvas.
// The browser maps pointer/touch coordinates to the rotated iframe automatically.
(() => {
  const stage = document.getElementById('player');
  const frame = document.getElementById('game');
  const panel = document.getElementById('exit-panel');
  const resume = document.getElementById('resume');
  const allowRotate = new URLSearchParams(location.search).get('rotate') !== 'off';
  let queued = false;
  function fit() {
    queued = false;
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    const rotate = allowRotate && h > w;
    const availableW = rotate ? h : w, availableH = rotate ? w : h;
    // The Construct canvas uses scale-outer, so its viewport really expands.
    // Keep the optional unrotated portrait preview compact, not the actual player.
    const portraitPreview = !allowRotate && h > w;
    const previewScale = Math.min(availableW / 1280, availableH / 720);
    const width = portraitPreview ? Math.floor(1280 * previewScale) : availableW;
    const height = portraitPreview ? Math.floor(720 * previewScale) : availableH;
    stage.style.setProperty('--game-width', Math.max(1, width) + 'px');
    stage.style.setProperty('--game-height', Math.max(1, height) + 'px');
    stage.style.setProperty('--rotation', rotate ? '90deg' : '0deg');
    stage.dataset.orientation = rotate ? 'rotated' : 'landscape';
  }
  function scheduleFit() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(fit);
  }
  if ('ResizeObserver' in window) new ResizeObserver(scheduleFit).observe(stage);
  window.addEventListener('resize', scheduleFit, {passive:true});
  window.addEventListener('orientationchange', scheduleFit, {passive:true});
  if (window.visualViewport) visualViewport.addEventListener('resize', scheduleFit, {passive:true});
  fit();
  frame.addEventListener('load', () => { 
    scheduleFit();
    window.dispatchEvent(new CustomEvent('gamehub:frame-loaded', {detail:{game:'rabbit-adventure'}}));
  });
  // Only trust a message from this particular same-origin game frame.
  window.addEventListener('message', event => {
    if (event.source !== frame.contentWindow || event.origin !== location.origin ||
        event.data?.type !== 'gamehub:exit' || event.data?.game !== 'rabbit-adventure') return;
    const message = {type:'gamehub:exit',game:'rabbit-adventure'};
    if (window.GameHub && typeof window.GameHub.onGameExit === 'function') {
      try { window.GameHub.onGameExit(message.game); return; } catch (_) { /* fallback */ }
    }
    if (window.parent !== window) {
      // Public event only. The hub must validate the game iframe's origin and source.
      window.parent.postMessage(message, '*');
      return;
    }
    if (document.referrer && history.length > 1) { history.back(); return; }
    panel.hidden = false; resume.focus();
  });
  resume.addEventListener('click', () => { panel.hidden = true; frame.focus(); });
  document.addEventListener('contextmenu', e => e.preventDefault());
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js', {scope:'./'}).catch(() => {});
  }
})();
