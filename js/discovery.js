// Section 3 — Runtime API Discovery: scan for suspicious/Tesla-flavored property names.
'use strict';

const DiscoveryModule = (function () {
  const KEYWORDS = [
    'tesla', 'vehicle', 'car', 'drive', 'speed', 'gear', 'motion',
    'acceler', 'battery', 'navigation', 'gps', 'location'
  ];
  const ROOTS = { window, navigator, document };
  const MAX_DEPTH = 2;
  let container;
  let searchInput;
  let filter = '';

  function matches(name) {
    const lower = name.toLowerCase();
    return KEYWORDS.some((kw) => lower.includes(kw));
  }

  function scanObject(obj, prefix, depth, seen, out) {
    if (depth > MAX_DEPTH || obj === null || typeof obj !== 'object' && typeof obj !== 'function') return;
    if (seen.has(obj)) return;
    seen.add(obj);
    let keys = [];
    const got = safeGet(() => Object.getOwnPropertyNames(obj));
    if (got.ok) keys = got.value;
    keys.forEach((key) => {
      const path = `${prefix}.${key}`;
      if (matches(key)) {
        const valGot = safeGet(() => obj[key]);
        out.push({
          path,
          type: typeOf(valGot.value),
          value: valGot.ok ? formatValue(valGot.value) : `(error: ${valGot.error})`,
          discoveredAt: nowIso()
        });
      }
      const nested = safeGet(() => obj[key]);
      if (nested.ok && nested.value && typeof nested.value === 'object') {
        scanObject(nested.value, path, depth + 1, seen, out);
      }
    });
  }

  function scan() {
    const found = [];
    Object.keys(ROOTS).forEach((rootName) => {
      scanObject(ROOTS[rootName], rootName, 0, new WeakSet(), found);
    });
    AppState.discoveries = found;
    render();
  }

  function render() {
    clearChildren(container);
    const filtered = AppState.discoveries.filter((d) =>
      !filter || d.path.toLowerCase().includes(filter)
    );
    if (filtered.length === 0) {
      container.appendChild(el('div', { class: 'empty-note', text: 'No matching properties found.' }));
      return;
    }
    const table = el('table', { class: 'data-table' });
    table.appendChild(el('tr', null, [
      el('th', { text: 'Path' }), el('th', { text: 'Type' }),
      el('th', { text: 'Value' }), el('th', { text: 'Discovered' })
    ]));
    filtered.forEach((d) => {
      table.appendChild(el('tr', null, [
        el('td', { text: d.path }), el('td', { text: d.type }),
        el('td', { text: d.value }), el('td', { text: d.discoveredAt })
      ]));
    });
    container.appendChild(table);
  }

  function init() {
    container = document.getElementById('discovery-content');
    searchInput = document.getElementById('discovery-search');
    searchInput.addEventListener('input', () => {
      filter = searchInput.value.trim().toLowerCase();
      render();
    });
    document.getElementById('discovery-rescan').addEventListener('click', scan);
    scan();
  }

  return { init, scan };
})();
