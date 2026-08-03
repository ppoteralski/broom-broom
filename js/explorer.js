// Section 2 — Global Object Explorer: recursive, depth-capped inspector with search.
'use strict';

const ExplorerModule = (function () {
  const ROOTS = {
    window: () => window,
    navigator: () => navigator,
    document: () => document,
    screen: () => screen,
    history: () => history,
    location: () => location,
    performance: () => performance
  };
  const MAX_DEPTH = 4;
  let container;
  let searchInput;
  let currentFilter = '';

  function getOwnKeys(obj) {
    const keys = new Set();
    try {
      Object.getOwnPropertyNames(obj).forEach((k) => keys.add(k));
    } catch (e) {}
    // Walk a couple of prototype levels for useful inherited members (e.g. Navigator.prototype).
    try {
      let proto = Object.getPrototypeOf(obj);
      let hops = 0;
      while (proto && hops < 2) {
        Object.getOwnPropertyNames(proto).forEach((k) => keys.add(k));
        proto = Object.getPrototypeOf(proto);
        hops++;
      }
    } catch (e) {}
    return Array.from(keys);
  }

  function buildNode(label, valueGetter, depth, seen) {
    const details = el('details', { class: 'tree-node' });
    const got = safeGet(valueGetter);
    const value = got.value;
    const t = typeOf(value);
    const summaryText = `${label} : ${t}${got.ok ? '' : ' (error)'}`;
    const summary = el('summary', { class: 'tree-summary', text: summaryText });
    details.appendChild(summary);

    if (!got.ok) {
      details.appendChild(el('div', { class: 'tree-error', text: got.error }));
      return details;
    }

    if (t === 'object' && value !== null) {
      if (seen.has(value)) {
        details.appendChild(el('div', { class: 'tree-value', text: '[Circular reference]' }));
        return details;
      }
      if (depth >= MAX_DEPTH) {
        details.appendChild(el('div', { class: 'tree-value', text: '[Max depth reached]' }));
        return details;
      }
      seen.add(value);
      const keys = getOwnKeys(value);
      const childList = el('div', { class: 'tree-children' });
      keys.forEach((key) => {
        const child = buildNode(key, () => value[key], depth + 1, seen);
        childList.appendChild(child);
      });
      details.appendChild(childList);
    } else if (t === 'function') {
      details.appendChild(el('div', { class: 'tree-value', text: '[Function]' }));
    } else {
      details.appendChild(el('div', { class: 'tree-value', text: formatValue(value) }));
    }
    return details;
  }

  function render() {
    clearChildren(container);
    Object.keys(ROOTS).forEach((rootName) => {
      if (currentFilter && !rootName.toLowerCase().includes(currentFilter)) return;
      const node = buildNode(rootName, ROOTS[rootName], 0, new WeakSet());
      container.appendChild(node);
    });
  }

  function init() {
    container = document.getElementById('explorer-content');
    searchInput = document.getElementById('explorer-search');
    searchInput.addEventListener('input', () => {
      currentFilter = searchInput.value.trim().toLowerCase();
      render();
    });
    render();
  }

  return { init, render };
})();
