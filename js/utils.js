// Shared helpers + global state bucket used by every section module.
'use strict';

const AppState = {
  environment: {},
  discoveries: [],
  events: [],
  sensors: {},
  sensorStatus: {},
  watches: [],
  consoleLog: [],
  liveMonitor: [],
  perf: {},
  storage: {}
};

// Never let a bad property access take the whole app down.
function safeGet(fn, fallback) {
  try {
    const value = fn();
    return { ok: true, value };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err), value: fallback };
  }
}

function typeOf(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function formatValue(value) {
  const t = typeOf(value);
  try {
    if (t === 'function') return '[Function]';
    if (t === 'object' || t === 'array') {
      if (value instanceof Date) return value.toISOString();
      return JSON.stringify(value, safeReplacer(), 0).slice(0, 200);
    }
    if (t === 'undefined') return 'undefined';
    return String(value);
  } catch (e) {
    return '[Unserializable]';
  }
}

function safeReplacer() {
  const seen = new WeakSet();
  return function (key, val) {
    if (typeof val === 'object' && val !== null) {
      if (seen.has(val)) return '[Circular]';
      seen.add(val);
    }
    if (typeof val === 'function') return '[Function]';
    return val;
  };
}

function nowIso() {
  return new Date().toISOString();
}

function el(tag, attrs, children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const k in attrs) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    }
  }
  if (children) {
    children.forEach((c) => c && node.appendChild(c));
  }
  return node;
}

function statusDot(status) {
  // status: 'green' | 'yellow' | 'red' | 'blue'
  return el('span', { class: `dot dot-${status}` });
}

function downloadJson(filename, dataObj) {
  const blob = new Blob([JSON.stringify(dataObj, safeReplacer(), 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function clearChildren(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}
