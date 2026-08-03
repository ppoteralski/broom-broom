// Section 6 — Property Watcher: user-added expressions re-evaluated every 250ms.
'use strict';

const WatcherModule = (function () {
  let container, input;

  function evalExpr(expr) {
    return safeGet(() => new Function('return (' + expr + ')')());
  }

  function addWatch(expr) {
    if (!expr.trim()) return;
    AppState.watches.push({ expr, value: undefined, previous: undefined, lastChanged: null, flash: false });
    render();
  }

  function tick() {
    AppState.watches.forEach((w) => {
      const result = evalExpr(w.expr);
      const newVal = result.ok ? formatValue(result.value) : `(error: ${result.error})`;
      if (newVal !== w.value) {
        w.previous = w.value;
        w.value = newVal;
        w.lastChanged = nowIso();
        w.flash = true;
      } else {
        w.flash = false;
      }
    });
    render();
  }

  function render() {
    clearChildren(container);
    AppState.watches.forEach((w, idx) => {
      const row = el('div', { class: `watch-row${w.flash ? ' flash' : ''}` }, [
        el('span', { class: 'watch-expr', text: w.expr }),
        el('span', { class: 'watch-val', text: w.value === undefined ? '(pending)' : w.value }),
        el('span', { class: 'watch-prev', text: w.previous !== undefined ? `prev: ${w.previous}` : '' }),
        el('span', { class: 'watch-time', text: w.lastChanged || '' }),
        el('button', { class: 'watch-remove', text: '×' })
      ]);
      row.querySelector('.watch-remove').addEventListener('click', () => {
        AppState.watches.splice(idx, 1);
        render();
      });
      container.appendChild(row);
    });
  }

  function init() {
    container = document.getElementById('watcher-content');
    input = document.getElementById('watcher-input');
    document.getElementById('watcher-add').addEventListener('click', () => {
      addWatch(input.value);
      input.value = '';
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        addWatch(input.value);
        input.value = '';
      }
    });
    setInterval(tick, 250);
    render();
  }

  return { init };
})();
