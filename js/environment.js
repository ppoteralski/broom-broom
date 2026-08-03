// Section 1 — Environment: static + live-updating browser/device facts.
'use strict';

const EnvironmentModule = (function () {
  let root;

  function collect() {
    return {
      userAgent: safeGet(() => navigator.userAgent, 'n/a').value,
      platform: safeGet(() => navigator.platform, 'n/a').value,
      language: safeGet(() => navigator.language, 'n/a').value,
      timezone: safeGet(() => Intl.DateTimeFormat().resolvedOptions().timeZone, 'n/a').value,
      currentTime: nowIso(),
      url: safeGet(() => location.href, 'n/a').value,
      referrer: safeGet(() => document.referrer || '(none)', 'n/a').value,
      cookieEnabled: safeGet(() => navigator.cookieEnabled, 'n/a').value,
      online: safeGet(() => navigator.onLine, 'n/a').value,
      screenResolution: safeGet(() => `${screen.width}x${screen.height}`, 'n/a').value,
      viewport: safeGet(() => `${window.innerWidth}x${window.innerHeight}`, 'n/a').value,
      devicePixelRatio: safeGet(() => window.devicePixelRatio, 'n/a').value,
      hardwareConcurrency: safeGet(() => navigator.hardwareConcurrency, 'n/a').value,
      deviceMemory: safeGet(() => navigator.deviceMemory, 'unsupported').value
    };
  }

  function render() {
    const data = collect();
    AppState.environment = data;
    clearChildren(root);
    const table = el('table', { class: 'kv-table' });
    Object.keys(data).forEach((key) => {
      const row = el('tr', null, [
        el('td', { class: 'kv-key', text: key }),
        el('td', { class: 'kv-val', text: formatValue(data[key]) })
      ]);
      table.appendChild(row);
    });
    root.appendChild(table);
  }

  function init() {
    root = document.getElementById('env-content');
    render();
    setInterval(render, 1000);
    window.addEventListener('online', render);
    window.addEventListener('offline', render);
    window.addEventListener('resize', render);
  }

  return { init };
})();
