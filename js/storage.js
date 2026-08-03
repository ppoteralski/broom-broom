// Section 8 — Storage Inspector: localStorage, sessionStorage, cookies, IndexedDB, quota.
'use strict';

const StorageModule = (function () {
  let container;

  function dumpStorage(storageObj) {
    const out = {};
    const got = safeGet(() => {
      for (let i = 0; i < storageObj.length; i++) {
        const key = storageObj.key(i);
        out[key] = storageObj.getItem(key);
      }
    });
    return got.ok ? out : { error: got.error };
  }

  function dumpCookies() {
    return safeGet(() => document.cookie.split(';').map((c) => c.trim()).filter(Boolean)).value || [];
  }

  function render(data) {
    clearChildren(container);
    Object.keys(data).forEach((key) => {
      const block = el('div', { class: 'storage-block' }, [
        el('div', { class: 'storage-title', text: key }),
        el('pre', { class: 'sensor-pre', text: formatValue(data[key]) })
      ]);
      container.appendChild(block);
    });
  }

  async function collect() {
    const data = {
      localStorage: dumpStorage(safeGet(() => window.localStorage).value || { length: 0, key: () => null, getItem: () => null }),
      sessionStorage: dumpStorage(safeGet(() => window.sessionStorage).value || { length: 0, key: () => null, getItem: () => null }),
      cookies: dumpCookies(),
      indexedDBDatabases: 'unsupported',
      storageEstimate: 'unsupported'
    };

    if ('indexedDB' in window && indexedDB.databases) {
      try {
        const dbs = await indexedDB.databases();
        data.indexedDBDatabases = dbs.map((d) => ({ name: d.name, version: d.version }));
      } catch (err) {
        data.indexedDBDatabases = `error: ${err.message}`;
      }
    }

    if ('storage' in navigator && navigator.storage.estimate) {
      try {
        data.storageEstimate = await navigator.storage.estimate();
      } catch (err) {
        data.storageEstimate = `error: ${err.message}`;
      }
    }

    AppState.storage = data;
    render(data);
  }

  function init() {
    container = document.getElementById('storage-content');
    document.getElementById('storage-refresh').addEventListener('click', collect);
    collect();
  }

  return { init };
})();
