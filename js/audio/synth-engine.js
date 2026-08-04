// Mode A: dependency-free V8 engine sound.
// Additive synthesis of firing-frequency harmonics (firingHz = rpm/60 * cylinders/2
// for a 4-stroke engine) through a lowpass filter, layered with filtered noise for
// exhaust rumble. No AudioWorklet — plain OscillatorNode/GainNode/BiquadFilterNode,
// so it works even where AudioWorklet support is uncertain (e.g. Tesla's browser).
'use strict';

const SynthEngine = (function () {
  const HARMONICS = 6;
  const DEFAULT_PARAMS = { cylinders: 8, growl: 6, rumble: 0.15, brightness: 1, volume: 1 };

  let ctx = null;
  let masterGain = null;
  let shaper = null;
  let lowpass = null;
  let noiseGain = null;
  let oscillators = [];
  let noiseSource = null;
  let noiseFilter = null;
  let running = false;
  let params = { ...DEFAULT_PARAMS };
  let lastRpm = 800;

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function makeDistortionCurve(amount) {
    const n = 44100;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  function makeNoiseBuffer(audioCtx) {
    const length = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function start(audioCtx) {
    if (running) return;
    ctx = audioCtx;
    running = true;
    params = { ...DEFAULT_PARAMS };
    lastRpm = RpmModel.IDLE_RPM;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.35;

    shaper = ctx.createWaveShaper();
    shaper.curve = makeDistortionCurve(params.growl);
    shaper.oversample = '2x';

    lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 800;
    lowpass.Q.value = 0.7;

    oscillators = [];
    for (let h = 1; h <= HARMONICS; h++) {
      const osc = ctx.createOscillator();
      osc.type = h === 1 ? 'sawtooth' : 'sine';
      const gain = ctx.createGain();
      gain.gain.value = 1 / (h * h);
      osc.connect(gain);
      gain.connect(lowpass);
      osc.start();
      oscillators.push(osc);
    }

    noiseSource = ctx.createBufferSource();
    noiseSource.buffer = makeNoiseBuffer(ctx);
    noiseSource.loop = true;
    noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 150;
    noiseFilter.Q.value = 0.9;
    noiseGain = ctx.createGain();
    noiseGain.gain.value = params.rumble;
    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(lowpass);
    noiseSource.start();

    lowpass.connect(shaper);
    shaper.connect(masterGain);
    masterGain.connect(ctx.destination);

    setRpm(lastRpm);
  }

  function setRpm(rpm) {
    if (!running) return;
    lastRpm = rpm;
    const firingFreq = (rpm / 60) * (params.cylinders / 2);
    const now = ctx.currentTime;
    oscillators.forEach((osc, idx) => {
      const harmonic = idx + 1;
      osc.frequency.setTargetAtTime(firingFreq * harmonic, now, 0.05);
    });
    const rpmFrac = clamp((rpm - RpmModel.IDLE_RPM) / (RpmModel.REDLINE_RPM - RpmModel.IDLE_RPM), 0, 1);
    lowpass.frequency.setTargetAtTime((600 + rpmFrac * 4000) * params.brightness, now, 0.08);
    noiseFilter.frequency.setTargetAtTime(100 + rpmFrac * 600, now, 0.08);
    masterGain.gain.setTargetAtTime((0.3 + rpmFrac * 0.35) * params.volume, now, 0.08);
  }

  // Live-tunable knobs: cylinders (firing pattern), growl (distortion amount),
  // rumble (exhaust noise mix), brightness (harmonic filter headroom), volume.
  function setParams(newParams) {
    params = { ...params, ...newParams };
    if (!running) return;
    if (newParams.growl !== undefined) {
      shaper.curve = makeDistortionCurve(params.growl);
    }
    if (newParams.rumble !== undefined) {
      noiseGain.gain.setTargetAtTime(params.rumble, ctx.currentTime, 0.05);
    }
    setRpm(lastRpm);
  }

  function getParams() {
    return { ...params };
  }

  function stop() {
    if (!running) return;
    oscillators.forEach((osc) => osc.stop());
    if (noiseSource) noiseSource.stop();
    masterGain.disconnect();
    oscillators = [];
    noiseSource = null;
    running = false;
  }

  return { start, stop, setRpm, setParams, getParams, DEFAULT_PARAMS };
})();
