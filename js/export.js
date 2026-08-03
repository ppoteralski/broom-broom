// Section 10 — Export: bundle everything collected into a downloadable JSON file.
'use strict';

const ExportModule = (function () {
  function buildExport() {
    return {
      exportedAt: nowIso(),
      environment: AppState.environment,
      discoveries: AppState.discoveries,
      events: AppState.events,
      sensors: AppState.sensors,
      watches: AppState.watches,
      consoleLog: AppState.consoleLog,
      liveMonitor: AppState.liveMonitor,
      perf: AppState.perf,
      storage: AppState.storage
    };
  }

  function init() {
    document.getElementById('export-button').addEventListener('click', () => {
      downloadJson(`tesla-browser-capture-${Date.now()}.json`, buildExport());
    });
  }

  return { init };
})();
