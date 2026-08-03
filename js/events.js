// Section 4 — Event Monitor: attach listeners for a broad set of browser events, log newest-first.
'use strict';

const EventsModule = (function () {
  const MAX_LOG = 500;
  // Each event bound to a single target (window vs document) to avoid double-logging
  // the same physical event when it bubbles through both.
  const WINDOW_EVENTS = [
    'focus', 'blur', 'resize', 'message', 'pageshow', 'pagehide',
    'online', 'offline', 'devicemotion', 'deviceorientation', 'orientationchange'
  ];
  const DOCUMENT_EVENTS = [
    'visibilitychange',
    'pointerdown', 'pointerup', 'pointermove',
    'mousedown', 'mouseup', 'mousemove', 'click',
    'keydown', 'keyup',
    'touchstart', 'touchend', 'touchmove',
    'wheel'
  ];
  let container;

  function summarizePayload(evt) {
    const parts = {};
    safeGet(() => { if (evt.key !== undefined) parts.key = evt.key; });
    safeGet(() => { if (evt.button !== undefined) parts.button = evt.button; });
    safeGet(() => { if (evt.clientX !== undefined) { parts.x = evt.clientX; parts.y = evt.clientY; } });
    safeGet(() => { if (evt.deltaY !== undefined) parts.deltaY = evt.deltaY; });
    safeGet(() => { if (evt.alpha !== undefined) { parts.alpha = evt.alpha; parts.beta = evt.beta; parts.gamma = evt.gamma; } });
    safeGet(() => { if (evt.acceleration !== undefined) parts.acceleration = evt.acceleration; });
    safeGet(() => { if (evt.data !== undefined) parts.data = evt.data; });
    return formatValue(parts);
  }

  function logEvent(evt) {
    const entry = { name: evt.type, timestamp: nowIso(), payload: summarizePayload(evt) };
    AppState.events.unshift(entry);
    if (AppState.events.length > MAX_LOG) AppState.events.length = MAX_LOG;
    render();
  }

  function render() {
    clearChildren(container);
    AppState.events.slice(0, 200).forEach((entry) => {
      container.appendChild(el('div', { class: 'log-row' }, [
        el('span', { class: 'log-time', text: entry.timestamp }),
        el('span', { class: 'log-name', text: entry.name }),
        el('span', { class: 'log-payload', text: entry.payload })
      ]));
    });
  }

  function attachAll() {
    WINDOW_EVENTS.forEach((name) => {
      safeGet(() => window.addEventListener(name, logEvent, { passive: true }));
    });
    DOCUMENT_EVENTS.forEach((name) => {
      safeGet(() => document.addEventListener(name, logEvent, { passive: true }));
    });
  }

  function init() {
    container = document.getElementById('events-content');
    document.getElementById('events-clear').addEventListener('click', () => {
      AppState.events = [];
      render();
    });
    attachAll();
    render();
  }

  return { init };
})();
