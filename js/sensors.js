// Section 5 — Sensor Dashboard: probe every sensor/API, report status + live values.
'use strict';

const SensorsModule = (function () {
  let container;
  const cards = {}; // name -> { render(state) }

  function makeCard(name) {
    const card = el('div', { class: 'sensor-card' });
    const header = el('div', { class: 'sensor-header' }, [
      statusDot('red'),
      el('span', { class: 'sensor-title', text: name })
    ]);
    const body = el('div', { class: 'sensor-body', text: 'checking...' });
    card.appendChild(header);
    card.appendChild(body);
    container.appendChild(card);
    return {
      setStatus(status) {
        const dot = header.querySelector('.dot');
        dot.className = `dot dot-${status}`;
        AppState.sensorStatus[name] = status;
      },
      setBody(text) {
        clearChildren(body);
        body.appendChild(el('pre', { class: 'sensor-pre', text }));
      }
    };
  }

  function record(name, data) {
    AppState.sensors[name] = data;
  }

  function initDeviceMotion() {
    const card = makeCard('DeviceMotion');
    if (!('DeviceMotionEvent' in window)) {
      card.setStatus('red'); card.setBody('Unsupported'); return;
    }
    card.setStatus('yellow'); card.setBody('Supported, waiting for events / permission');
    const handler = (evt) => {
      const data = safeGet(() => ({
        acceleration: evt.acceleration, accelerationIncludingGravity: evt.accelerationIncludingGravity,
        rotationRate: evt.rotationRate, interval: evt.interval
      })).value;
      record('deviceMotion', data);
      card.setStatus('green');
      card.setBody(formatValue(data));
    };
    safeGet(() => window.addEventListener('devicemotion', handler));
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      safeGet(() => DeviceMotionEvent.requestPermission().catch(() => {}));
    }
  }

  function initDeviceOrientation() {
    const card = makeCard('DeviceOrientation');
    if (!('DeviceOrientationEvent' in window)) {
      card.setStatus('red'); card.setBody('Unsupported'); return;
    }
    card.setStatus('yellow'); card.setBody('Supported, waiting for events / permission');
    const handler = (evt) => {
      const data = { alpha: evt.alpha, beta: evt.beta, gamma: evt.gamma, absolute: evt.absolute };
      record('deviceOrientation', data);
      card.setStatus('green');
      card.setBody(formatValue(data));
    };
    safeGet(() => window.addEventListener('deviceorientation', handler));
  }

  function initGeolocation() {
    const card = makeCard('Geolocation');
    if (!('geolocation' in navigator)) {
      card.setStatus('red'); card.setBody('Unsupported'); return;
    }
    card.setStatus('yellow'); card.setBody('Requesting position...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const data = {
          latitude: pos.coords.latitude, longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy, speed: pos.coords.speed, heading: pos.coords.heading
        };
        record('geolocation', data);
        card.setStatus('green');
        card.setBody(formatValue(data));
      },
      (err) => {
        record('geolocation', { error: err.message });
        card.setStatus(err.code === 1 ? 'red' : 'yellow');
        card.setBody(`Error: ${err.message}`);
      },
      { enableHighAccuracy: false, timeout: 5000 }
    );
  }

  function initBattery() {
    const card = makeCard('Battery API');
    if (!('getBattery' in navigator)) {
      card.setStatus('red'); card.setBody('Unsupported'); return;
    }
    navigator.getBattery().then((batt) => {
      const render = () => {
        const data = { charging: batt.charging, level: batt.level, chargingTime: batt.chargingTime, dischargingTime: batt.dischargingTime };
        record('battery', data);
        card.setStatus('green');
        card.setBody(formatValue(data));
      };
      render();
      ['chargingchange', 'levelchange', 'chargingtimechange', 'dischargingtimechange'].forEach((evt) =>
        batt.addEventListener(evt, render)
      );
    }).catch((err) => {
      card.setStatus('yellow'); card.setBody(`Error: ${err.message}`);
    });
  }

  function initGamepad() {
    const card = makeCard('Gamepad API');
    if (!('getGamepads' in navigator)) {
      card.setStatus('red'); card.setBody('Unsupported'); return;
    }
    card.setStatus('yellow'); card.setBody('Supported, no gamepad connected');
    window.addEventListener('gamepadconnected', () => card.setStatus('green'));
    setInterval(() => {
      const pads = safeGet(() => navigator.getGamepads()).value || [];
      const connected = Array.from(pads).filter(Boolean);
      if (connected.length) {
        const data = connected.map((p) => ({ id: p.id, buttons: p.buttons.length, axes: p.axes }));
        record('gamepad', data);
        card.setStatus('green');
        card.setBody(formatValue(data));
      }
    }, 1000);
  }

  function initClipboard() {
    const card = makeCard('Clipboard API');
    if (!('clipboard' in navigator)) {
      card.setStatus('red'); card.setBody('Unsupported'); return;
    }
    card.setStatus('yellow');
    card.setBody('Supported (read/write require user gesture + permission)');
    record('clipboard', { supported: true });
  }

  function initPermissions() {
    const card = makeCard('Permissions API');
    if (!('permissions' in navigator)) {
      card.setStatus('red'); card.setBody('Unsupported'); return;
    }
    const names = ['geolocation', 'notifications', 'camera', 'microphone', 'accelerometer', 'gyroscope', 'magnetometer'];
    const results = {};
    Promise.all(names.map((name) =>
      navigator.permissions.query({ name }).then((res) => { results[name] = res.state; })
        .catch((err) => { results[name] = `unsupported (${err.message})`; })
    )).then(() => {
      record('permissions', results);
      card.setStatus('green');
      card.setBody(formatValue(results));
    });
  }

  function initNetworkInfo() {
    const card = makeCard('Network Information API');
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!conn) {
      card.setStatus('red'); card.setBody('Unsupported'); return;
    }
    const render = () => {
      const data = { effectiveType: conn.effectiveType, downlink: conn.downlink, rtt: conn.rtt, saveData: conn.saveData };
      record('networkInfo', data);
      card.setStatus('green');
      card.setBody(formatValue(data));
    };
    render();
    safeGet(() => conn.addEventListener('change', render));
  }

  function initWakeLock() {
    const card = makeCard('Wake Lock API');
    if (!('wakeLock' in navigator)) {
      card.setStatus('red'); card.setBody('Unsupported'); return;
    }
    card.setStatus('yellow');
    card.setBody('Supported (not requested by default)');
    record('wakeLock', { supported: true });
  }

  function initMediaDevices() {
    const card = makeCard('Media Devices');
    if (!('mediaDevices' in navigator) || !navigator.mediaDevices.enumerateDevices) {
      card.setStatus('red'); card.setBody('Unsupported'); return;
    }
    navigator.mediaDevices.enumerateDevices().then((devices) => {
      const data = devices.map((d) => ({ kind: d.kind, label: d.label || '(no permission for label)' }));
      record('mediaDevices', data);
      card.setStatus(data.length ? 'green' : 'yellow');
      card.setBody(formatValue(data));
    }).catch((err) => {
      card.setStatus('yellow'); card.setBody(`Error: ${err.message}`);
    });
  }

  function initStorageEstimate() {
    const card = makeCard('Storage Estimate');
    if (!('storage' in navigator) || !navigator.storage.estimate) {
      card.setStatus('red'); card.setBody('Unsupported'); return;
    }
    navigator.storage.estimate().then((est) => {
      record('storageEstimate', est);
      card.setStatus('green');
      card.setBody(formatValue(est));
    }).catch((err) => {
      card.setStatus('yellow'); card.setBody(`Error: ${err.message}`);
    });
  }

  function init() {
    container = document.getElementById('sensors-content');
    initDeviceMotion();
    initDeviceOrientation();
    initGeolocation();
    initBattery();
    initGamepad();
    initClipboard();
    initPermissions();
    initNetworkInfo();
    initWakeLock();
    initMediaDevices();
    initStorageEstimate();
  }

  return { init };
})();
