// Section 7 — Console Viewer: mirror console.log/info/warn/error into the page without breaking them.
'use strict';

const ConsoleMirrorModule = (function () {
  let container;
  const LEVELS = ['log', 'info', 'warn', 'error'];
  const MAX_LOG = 500;

  function render() {
    clearChildren(container);
    AppState.consoleLog.slice(0, 200).forEach((entry) => {
      container.appendChild(el('div', { class: `console-row console-${entry.level}` }, [
        el('span', { class: 'log-time', text: entry.timestamp }),
        el('span', { class: 'console-level', text: entry.level.toUpperCase() }),
        el('span', { class: 'console-msg', text: entry.message })
      ]));
    });
  }

  function patch() {
    LEVELS.forEach((level) => {
      const original = console[level].bind(console);
      console[level] = (...args) => {
        original(...args); // preserve normal devtools behavior
        const message = args.map((a) => (typeof a === 'string' ? a : formatValue(a))).join(' ');
        AppState.consoleLog.unshift({ level, message, timestamp: nowIso() });
        if (AppState.consoleLog.length > MAX_LOG) AppState.consoleLog.length = MAX_LOG;
        render();
      };
    });
    window.addEventListener('error', (e) => {
      AppState.consoleLog.unshift({ level: 'error', message: `Uncaught: ${e.message}`, timestamp: nowIso() });
      render();
    });
  }

  function init() {
    container = document.getElementById('console-content');
    patch();
    document.getElementById('console-clear').addEventListener('click', () => {
      AppState.consoleLog = [];
      render();
    });
    render();
  }

  return { init };
})();
