// "Test broom broom" button — scripted rev animation (idle -> rev -> drop, two
// throttle blips) instead of a manual slider, so it's a single tap and always
// looks/sounds right regardless of whether the car is actually moving.
'use strict';

const DemoMode = (function () {
  let rafId = null;
  let running = false;

  // [time in ms, rpm] keyframes describing two throttle blips then settle to idle.
  // Each peak holds briefly (a plateau, not a single instantaneous point) so the
  // high rpm is actually visible/audible rather than flashing by in one frame.
  function buildKeyframes() {
    const idle = RpmModel.IDLE_RPM;
    const redline = RpmModel.REDLINE_RPM;
    const peak1 = idle + (redline - idle) * 0.85;
    const peak2 = redline;
    return [
      [0, idle],
      [500, peak1],
      [650, peak1],
      [1050, idle + (redline - idle) * 0.35],
      [1450, peak2],
      [1650, peak2],
      [2050, idle + (redline - idle) * 0.3],
      [2750, idle]
    ];
  }

  function interpolate(keyframes, t) {
    if (t <= keyframes[0][0]) return keyframes[0][1];
    for (let i = 1; i < keyframes.length; i++) {
      const [t0, v0] = keyframes[i - 1];
      const [t1, v1] = keyframes[i];
      if (t <= t1) {
        const frac = (t - t0) / (t1 - t0);
        return v0 + (v1 - v0) * frac;
      }
    }
    return keyframes[keyframes.length - 1][1];
  }

  function run(onRpmUpdate, onDone) {
    if (running) return;
    running = true;
    const keyframes = buildKeyframes();
    const duration = keyframes[keyframes.length - 1][0];
    const start = performance.now();

    function step(now) {
      const t = now - start;
      const rpm = interpolate(keyframes, t);
      onRpmUpdate(Math.round(rpm));

      if (t >= duration) {
        running = false;
        rafId = null;
        if (onDone) onDone();
        return;
      }
      rafId = requestAnimationFrame(step);
    }
    rafId = requestAnimationFrame(step);
  }

  function stop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    running = false;
  }

  function isRunning() {
    return running;
  }

  return { run, stop, isRunning };
})();
