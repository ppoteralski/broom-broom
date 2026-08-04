// GPS speed input — watches geolocation, smooths noisy/coarse readings.
// Per docs/tesla-capability-findings.md: GPS speed updates are infrequent and
// occasionally null, so raw values are exponential-smoothed before use.
'use strict';

const SpeedSource = (function () {
  const SMOOTHING = 0.3; // 0..1, higher = follows raw speed faster

  let watchId = null;
  let listeners = [];
  let smoothedSpeed = 0;
  let lastTimestamp = null;

  function isSupported() {
    return 'geolocation' in navigator;
  }

  function emit(state) {
    listeners.forEach((fn) => fn(state));
  }

  function handlePosition(pos) {
    const rawSpeed = pos.coords.speed;
    const now = pos.timestamp;
    const dt = lastTimestamp ? (now - lastTimestamp) / 1000 : null;
    lastTimestamp = now;

    if (rawSpeed === null || Number.isNaN(rawSpeed)) {
      emit({ speedMps: smoothedSpeed, accuracy: pos.coords.accuracy, raw: null, dt });
      return;
    }

    smoothedSpeed += SMOOTHING * (rawSpeed - smoothedSpeed);
    emit({ speedMps: smoothedSpeed, accuracy: pos.coords.accuracy, raw: rawSpeed, dt });
  }

  function handleError(err) {
    emit({ error: err.message, code: err.code });
  }

  function start() {
    if (!isSupported()) {
      emit({ error: 'Geolocation unsupported' });
      return false;
    }
    if (watchId !== null) return true;
    watchId = navigator.geolocation.watchPosition(handlePosition, handleError, {
      enableHighAccuracy: true,
      maximumAge: 1000,
      timeout: 10000
    });
    return true;
  }

  function stop() {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
    }
    smoothedSpeed = 0;
    lastTimestamp = null;
  }

  function onUpdate(fn) {
    listeners.push(fn);
    return () => { listeners = listeners.filter((f) => f !== fn); };
  }

  return { isSupported, start, stop, onUpdate };
})();
