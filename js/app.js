// Orchestrator — wires GPS speed -> RPM model -> selected audio engine (Synth, Sample,
// or Physical), the Normal/Sport/Manual driving mode, the Test broom broom demo, and
// the live sound-tuning sliders. Single shared AudioContext, engines are singleton
// modules swapped in/out (SynthEngine/SampleEngine are classic globals, RealEngine is
// a lazy dynamic-imported ES module so Three.js only loads if "Physical" is picked).
'use strict';

(function () {
  const TUNING_SPECS = {
    synth: [
      { key: 'cylinders', label: 'Cylinders', min: 4, max: 12, step: 2, default: 8 },
      { key: 'growl', label: 'Growl', min: 0, max: 20, step: 1, default: 6 },
      { key: 'rumble', label: 'Rumble', min: 0, max: 0.4, step: 0.01, default: 0.15 },
      { key: 'brightness', label: 'Brightness', min: 0.5, max: 2, step: 0.05, default: 1 },
      { key: 'volume', label: 'Volume', min: 0.2, max: 1.5, step: 0.05, default: 1 }
    ],
    real: [
      { key: 'cylinders', label: 'Cylinders', min: 4, max: 12, step: 2, default: 8 },
      { key: 'exhaustLength', label: 'Exhaust length', min: 50, max: 220, step: 5, default: 100 },
      // Capped at 0.85 (not the upstream demo's 0.95) — the waveguide network runs
      // hot with no internal gain normalization; higher values clip harder even
      // through the limiter. See real-engine.js DEFAULT_TUNING comment.
      { key: 'reflection', label: 'Growl sharpness', min: 0.2, max: 0.85, step: 0.05, default: 0.6 },
      { key: 'muffle', label: 'Muffle', min: 0, max: 1, step: 0.05, default: 0.3 },
      { key: 'volume', label: 'Volume', min: 0.05, max: 0.4, step: 0.01, default: 0.15 }
    ],
    sample: [
      { key: 'volume', label: 'Volume', min: 0.2, max: 1.2, step: 0.05, default: 0.8 },
      { key: 'pitchBend', label: 'Pitch bend', min: 0, max: 0.3, step: 0.01, default: 0.08 }
    ]
  };

  const els = {};
  let audioCtx = null;
  let currentEngine = null; // { start(ctx), setRpm(rpm), setParams(p), getParams(), stop() }
  let started = false;
  let realEngineSingleton = null;
  let unsubscribeSpeed = null;
  let currentMode = 'sample';
  let drivingMode = 'normal'; // 'normal' | 'sport' | 'manual'
  // Slider values persist here across stop/start and mode switches, so the panel
  // always shows something and tweaks made while stopped apply on next Start.
  const pendingTuning = { synth: {}, real: {}, sample: {} };
  // Changes made while playing are coalesced into one setParams() per animation
  // frame instead of one per 'input' event — dragging a slider fires that event
  // continuously, and Physical mode's setParams rebuilds the whole cylinder/waveguide
  // array via postMessage to the worklet, which stutters/drops out if flooded.
  let pendingDiff = {};
  let applyScheduled = false;

  function qs(id) { return document.getElementById(id); }

  function cacheEls() {
    els.startBtn = qs('start-btn');
    els.stopBtn = qs('stop-btn');
    els.testBtn = qs('test-btn');
    els.modeToggle = qs('mode-toggle');
    els.modeButtons = Array.from(els.modeToggle.querySelectorAll('.mode-btn'));
    els.drivingToggle = qs('driving-toggle');
    els.drivingButtons = Array.from(els.drivingToggle.querySelectorAll('.mode-btn'));
    els.manualRpmBlock = qs('manual-rpm-block');
    els.manualRpmInput = qs('manual-rpm-input');
    els.manualRpmValue = qs('manual-rpm-value');
    els.rpmValue = qs('rpm-value');
    els.speedValue = qs('speed-value');
    els.gearValue = qs('gear-value');
    els.gpsStatus = qs('gps-status');
    els.realWarning = qs('real-warning');
    els.tuningContent = qs('tuning-content');
  }

  function setMode(mode) {
    currentMode = mode;
    els.modeButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.mode === mode));
  }

  function setDrivingMode(mode) {
    drivingMode = mode;
    els.drivingButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.driving === mode));
    RpmModel.setDrivingMode(mode === 'sport' ? 'sport' : 'normal');
    els.manualRpmBlock.hidden = mode !== 'manual';
    els.manualRpmInput.disabled = !(started && mode === 'manual');
  }

  function setDisplay(rpm, speedMps) {
    els.rpmValue.textContent = String(rpm);
    if (speedMps !== undefined) {
      els.speedValue.textContent = (speedMps * 3.6).toFixed(1);
    }
    els.gearValue.textContent = String(RpmModel.getGear());
  }

  function synthWrapper() {
    return {
      async start(ctx) { SynthEngine.start(ctx); },
      setRpm(rpm) { SynthEngine.setRpm(rpm); },
      setParams(p) { SynthEngine.setParams(p); },
      getParams() { return SynthEngine.getParams(); },
      stop() { SynthEngine.stop(); }
    };
  }

  function sampleWrapper() {
    return {
      async start(ctx) { await SampleEngine.start(ctx); },
      setRpm(rpm) { SampleEngine.setRpm(rpm); },
      setParams(p) { SampleEngine.setParams(p); },
      getParams() { return SampleEngine.getParams(); },
      stop() { SampleEngine.stop(); }
    };
  }

  async function loadRealEngine() {
    if (!realEngineSingleton) {
      const mod = await import('./audio/real-engine.js');
      realEngineSingleton = mod.RealEngine;
    }
    return realEngineSingleton;
  }

  async function makeEngine(mode) {
    if (mode === 'real') {
      const real = await loadRealEngine();
      if (!real.isSupported()) {
        els.realWarning.hidden = false;
        setMode('synth');
        return synthWrapper();
      }
      els.realWarning.hidden = true;
      return real;
    }
    els.realWarning.hidden = true;
    if (mode === 'sample') return sampleWrapper();
    return synthWrapper();
  }

  function scheduleApply() {
    if (!started || applyScheduled) return;
    applyScheduled = true;
    requestAnimationFrame(() => {
      applyScheduled = false;
      const diff = pendingDiff;
      pendingDiff = {};
      if (Object.keys(diff).length) currentEngine.setParams(diff);
    });
  }

  function buildTuningUI(mode) {
    const specs = TUNING_SPECS[mode] || [];
    const overrides = pendingTuning[mode];
    els.tuningContent.textContent = '';

    specs.forEach((spec) => {
      const initial = overrides[spec.key] !== undefined ? overrides[spec.key] : spec.default;

      const row = document.createElement('div');
      row.className = 'tuning-row';

      const header = document.createElement('div');
      header.className = 'tuning-row-header';
      const label = document.createElement('span');
      label.textContent = spec.label;
      const valueEl = document.createElement('span');
      valueEl.className = 'value';
      valueEl.textContent = String(initial);
      header.appendChild(label);
      header.appendChild(valueEl);

      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(spec.min);
      input.max = String(spec.max);
      input.step = String(spec.step);
      input.value = String(initial);
      input.addEventListener('input', () => {
        const value = Number(input.value);
        valueEl.textContent = String(value);
        pendingTuning[mode] = { ...pendingTuning[mode], [spec.key]: value };
        pendingDiff[spec.key] = value;
        scheduleApply();
      });

      row.appendChild(header);
      row.appendChild(input);
      els.tuningContent.appendChild(row);
    });
  }

  function manualRpmChange() {
    if (!started || drivingMode !== 'manual') return;
    const rpm = Number(els.manualRpmInput.value);
    els.manualRpmValue.textContent = String(rpm);
    currentEngine.setRpm(rpm);
    setDisplay(rpm);
  }

  function handleSpeedUpdate(state) {
    if (DemoMode.isRunning() || drivingMode === 'manual') return;
    if (state.error) {
      els.gpsStatus.textContent = `GPS error: ${state.error}`;
      return;
    }
    const rpm = RpmModel.update(state.speedMps);
    currentEngine.setRpm(rpm);
    setDisplay(rpm, state.speedMps);
    els.gpsStatus.textContent = state.raw === null
      ? 'GPS: waiting for speed...'
      : `GPS speed: ${(state.raw * 3.6).toFixed(1)} km/h (accuracy ${Math.round(state.accuracy)}m)`;
  }

  async function start() {
    if (started) return;
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') await audioCtx.resume();

    currentEngine = await makeEngine(currentMode);
    await currentEngine.start(audioCtx);
    started = true;

    els.startBtn.disabled = true;
    els.stopBtn.disabled = false;
    els.testBtn.disabled = false;
    els.manualRpmInput.disabled = drivingMode !== 'manual';

    RpmModel.reset();
    setDisplay(RpmModel.IDLE_RPM, 0);
    els.manualRpmInput.value = String(RpmModel.IDLE_RPM);
    els.manualRpmValue.textContent = String(RpmModel.IDLE_RPM);

    const saved = pendingTuning[currentMode];
    if (Object.keys(saved).length) currentEngine.setParams(saved);

    unsubscribeSpeed = SpeedSource.onUpdate(handleSpeedUpdate);
    if (SpeedSource.isSupported()) {
      SpeedSource.start();
    } else {
      els.gpsStatus.textContent = 'Geolocation not supported — use Test broom broom or Manual.';
    }
  }

  function stop() {
    if (!started) return;
    DemoMode.stop();
    if (unsubscribeSpeed) { unsubscribeSpeed(); unsubscribeSpeed = null; }
    SpeedSource.stop();
    if (currentEngine) currentEngine.stop();
    started = false;
    pendingDiff = {};

    els.startBtn.disabled = false;
    els.stopBtn.disabled = true;
    els.testBtn.disabled = true;
    els.manualRpmInput.disabled = true;
    setDisplay(0, 0);
    els.gpsStatus.textContent = '';
  }

  function testBroomBroom() {
    if (!started || !currentEngine) return;
    DemoMode.run(
      (rpm) => {
        currentEngine.setRpm(rpm);
        setDisplay(rpm);
      },
      () => setDisplay(RpmModel.IDLE_RPM)
    );
  }

  async function onModeChange(mode) {
    setMode(mode);
    buildTuningUI(currentMode);
    if (!started) return;

    const previousEngine = currentEngine;
    currentEngine = await makeEngine(currentMode);
    if (previousEngine) previousEngine.stop();
    await currentEngine.start(audioCtx);
    RpmModel.reset();
    currentEngine.setRpm(RpmModel.IDLE_RPM);
    setDisplay(RpmModel.IDLE_RPM, 0);

    const saved = pendingTuning[currentMode];
    if (Object.keys(saved).length) currentEngine.setParams(saved);
  }

  document.addEventListener('DOMContentLoaded', () => {
    cacheEls();

    els.startBtn.addEventListener('click', () => start().catch((err) => {
      console.error(err);
      els.gpsStatus.textContent = `Audio error: ${err.message}`;
    }));
    els.stopBtn.addEventListener('click', stop);
    els.testBtn.addEventListener('click', testBroomBroom);
    els.modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.mode === currentMode) return;
        onModeChange(btn.dataset.mode).catch((err) => {
          console.error(err);
          els.gpsStatus.textContent = `Audio error: ${err.message}`;
        });
      });
    });
    els.drivingButtons.forEach((btn) => {
      btn.addEventListener('click', () => setDrivingMode(btn.dataset.driving));
    });

    els.manualRpmInput.min = String(RpmModel.IDLE_RPM);
    els.manualRpmInput.max = String(RpmModel.REDLINE_RPM);
    els.manualRpmInput.value = String(RpmModel.IDLE_RPM);
    els.manualRpmInput.addEventListener('input', manualRpmChange);

    els.stopBtn.disabled = true;
    els.testBtn.disabled = true;
    buildTuningUI(currentMode);
  });
})();
