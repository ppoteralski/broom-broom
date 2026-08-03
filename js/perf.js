// Section 9 — Performance: live FPS/frame time, memory, navigation timing, perf entries.
'use strict';

const PerfModule = (function () {
  let container;
  let frameCount = 0;
  let lastFpsTime = performance.now();
  let fps = 0;
  let frameTime = 0;

  function rafLoop(t) {
    frameCount++;
    frameTime = t - lastFpsTime > 0 ? (t - lastFpsTime) / frameCount : 0;
    if (t - lastFpsTime >= 1000) {
      fps = Math.round((frameCount * 1000) / (t - lastFpsTime));
      frameCount = 0;
      lastFpsTime = t;
    }
    requestAnimationFrame(rafLoop);
  }

  function collect() {
    const memory = safeGet(() => ({
      usedJSHeapSize: performance.memory.usedJSHeapSize,
      totalJSHeapSize: performance.memory.totalJSHeapSize,
      jsHeapSizeLimit: performance.memory.jsHeapSizeLimit
    }), 'unsupported').value;

    const navTiming = safeGet(() => performance.getEntriesByType('navigation')[0], null).value;
    const entryCounts = {};
    safeGet(() => {
      performance.getEntries().forEach((e) => {
        entryCounts[e.entryType] = (entryCounts[e.entryType] || 0) + 1;
      });
    });

    return { fps, frameTimeMs: frameTime.toFixed(2), memory, navigationTiming: navTiming, entryCounts };
  }

  function render() {
    const data = collect();
    AppState.perf = data;
    clearChildren(container);
    container.appendChild(el('pre', { class: 'sensor-pre', text: formatValue(data) }));
  }

  function init() {
    container = document.getElementById('perf-content');
    requestAnimationFrame(rafLoop);
    setInterval(render, 1000);
    render();
  }

  return { init };
})();
