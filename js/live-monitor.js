// Live Runtime Monitoring — diffs Object.keys(window/navigator/document) every 1s.
// Tesla may inject APIs after page load, so new keys are highlighted and logged.
'use strict';

const LiveMonitorModule = (function () {
  const TARGETS = { window, navigator, document };
  let container;
  const previousKeys = {};

  function snapshotKeys(obj) {
    return safeGet(() => new Set(Object.keys(obj)), new Set()).value;
  }

  function tick() {
    Object.keys(TARGETS).forEach((name) => {
      const current = snapshotKeys(TARGETS[name]);
      const prev = previousKeys[name];
      if (prev) {
        current.forEach((key) => {
          if (!prev.has(key)) {
            const valGot = safeGet(() => TARGETS[name][key]);
            const entry = {
              target: name, key,
              value: valGot.ok ? formatValue(valGot.value) : `(error: ${valGot.error})`,
              timestamp: nowIso()
            };
            AppState.liveMonitor.unshift(entry);
            render(entry);
          }
        });
      }
      previousKeys[name] = current;
    });
  }

  function render(newEntry) {
    if (newEntry) {
      const row = el('div', { class: 'log-row flash' }, [
        el('span', { class: 'log-time', text: newEntry.timestamp }),
        el('span', { class: 'log-name', text: `${newEntry.target}.${newEntry.key}` }),
        el('span', { class: 'log-payload', text: newEntry.value })
      ]);
      container.insertBefore(row, container.firstChild);
    } else if (container.childElementCount === 0) {
      container.appendChild(el('div', { class: 'empty-note', text: 'Watching for new properties injected after load...' }));
    }
  }

  function init() {
    container = document.getElementById('livemonitor-content');
    render(null);
    // Prime baseline snapshots before diffing so first tick isn't a false-positive flood.
    Object.keys(TARGETS).forEach((name) => { previousKeys[name] = snapshotKeys(TARGETS[name]); });
    setInterval(tick, 1000);
  }

  return { init };
})();
