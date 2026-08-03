// Highlights — single-screen summary of the signal that matters, built for a quick
// phone photo instead of scrolling through 10 verbose sections.
'use strict';

const HighlightsModule = (function () {
  let container;

  function envLine() {
    const e = AppState.environment || {};
    return `${e.online ? 'online' : 'OFFLINE'} · viewport ${e.viewport || '?'} · ${e.userAgent ? e.userAgent.slice(0, 60) + '…' : '?'}`;
  }

  function sensorRow() {
    const statuses = AppState.sensorStatus || {};
    const names = Object.keys(statuses);
    if (!names.length) return el('div', { class: 'empty-note', text: 'Sensors still probing...' });
    const wrap = el('div', { class: 'hl-sensor-row' });
    names.forEach((name) => {
      wrap.appendChild(el('span', { class: 'hl-sensor-chip' }, [
        statusDot(statuses[name]),
        el('span', { text: name })
      ]));
    });
    return wrap;
  }

  function discoverySummary() {
    const found = AppState.discoveries || [];
    if (!found.length) {
      return el('div', { class: 'empty-note', text: 'No Tesla/vehicle-flavored properties found (yet).' });
    }
    const list = el('div', { class: 'hl-list' });
    found.slice(0, 15).forEach((d) => {
      list.appendChild(el('div', { class: 'hl-list-row', text: `${d.path} = ${d.value}` }));
    });
    if (found.length > 15) {
      list.appendChild(el('div', { class: 'empty-note', text: `...and ${found.length - 15} more, see section 3.` }));
    }
    return list;
  }

  function liveMonitorSummary() {
    const found = AppState.liveMonitor || [];
    if (!found.length) {
      return el('div', { class: 'empty-note', text: 'No properties injected after page load (yet).' });
    }
    const list = el('div', { class: 'hl-list' });
    found.slice(0, 10).forEach((entry) => {
      list.appendChild(el('div', { class: 'hl-list-row hl-new', text: `${entry.timestamp}  ${entry.target}.${entry.key} = ${entry.value}` }));
    });
    return list;
  }

  function render() {
    clearChildren(container);
    container.appendChild(el('div', { class: 'hl-block' }, [
      el('div', { class: 'hl-heading', text: 'Environment' }),
      el('div', { class: 'hl-env-line', text: envLine() })
    ]));
    container.appendChild(el('div', { class: 'hl-block' }, [
      el('div', { class: 'hl-heading', text: 'Sensors at a glance' }),
      sensorRow()
    ]));
    container.appendChild(el('div', { class: 'hl-block' }, [
      el('div', { class: 'hl-heading', text: `Discovery hits (${(AppState.discoveries || []).length})` }),
      discoverySummary()
    ]));
    container.appendChild(el('div', { class: 'hl-block' }, [
      el('div', { class: 'hl-heading', text: `Newly injected properties (${(AppState.liveMonitor || []).length})` }),
      liveMonitorSummary()
    ]));
  }

  function init() {
    container = document.getElementById('highlights-content');
    render();
    setInterval(render, 2000);
  }

  return { init };
})();
