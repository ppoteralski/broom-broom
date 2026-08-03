// Orchestrator — initializes every section module and installs a global error guard
// so a single failing probe never takes down the rest of the dashboard.
'use strict';

(function () {
  const modules = [
    EnvironmentModule,
    ExplorerModule,
    DiscoveryModule,
    EventsModule,
    SensorsModule,
    WatcherModule,
    ConsoleMirrorModule,
    StorageModule,
    PerfModule,
    LiveMonitorModule,
    ExportModule,
    HighlightsModule
  ];

  window.addEventListener('error', (e) => {
    console.error('[global error]', e.message, e.filename, e.lineno);
  });
  window.addEventListener('unhandledrejection', (e) => {
    console.error('[unhandled rejection]', e.reason);
  });

  document.addEventListener('DOMContentLoaded', () => {
    modules.forEach((mod) => {
      try {
        mod.init();
      } catch (err) {
        console.error('Module init failed:', err);
      }
    });
  });
})();
