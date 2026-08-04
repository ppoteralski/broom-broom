// Mode B: "real V8" — thin wrapper around the vendored, physically-modeled
// engine-sound-generator library (vendor/engine-sound-generator, MIT, see its README).
// Lazy-loaded via dynamic import so Three.js isn't pulled in unless this mode is picked.
// AudioListener/PositionalAudio are used purely for their audio-graph wiring — no
// Three.js Scene/Camera/Renderer needed, we never move the node so it stays centered.
'use strict';

const RealEngine = (function () {
  // reflection default lowered from the upstream demo's 0.95 — measured (via analyser
  // tap) that this waveguide network runs 2-8x over unity gain internally with no
  // built-in normalization, which clipped hard and crashed the tab's audio process.
  const DEFAULT_TUNING = { cylinders: 8, exhaustLength: 100, reflection: 0.6, muffle: 0.3, volume: 0.15 };

  const VENDOR_THREE_URL = new URL('../../vendor/engine-sound-generator/src/three_js/build/three.module.js', import.meta.url).href;
  const VENDOR_SOUND_GENERATOR_URL = new URL('../../vendor/engine-sound-generator/src/engine_sound_generator/sound_generator_worklet.js', import.meta.url).href;
  const VENDOR_ENGINE_DIR = new URL('../../vendor/engine-sound-generator/src/engine_sound_generator', import.meta.url).href;

  let loaded = null;
  let listener = null;
  let soundCarEngine = null;
  let preGain = null;
  let compressor = null;
  let running = false;
  let tuning = { ...DEFAULT_TUNING };

  function isSupported() {
    return typeof AudioContext !== 'undefined' && 'audioWorklet' in AudioContext.prototype;
  }

  async function ensureLoaded() {
    if (loaded) return loaded;
    const [THREE, mod] = await Promise.all([
      import(VENDOR_THREE_URL),
      import(VENDOR_SOUND_GENERATOR_URL)
    ]);
    loaded = { THREE, EngineSoundGenerator: mod.EngineSoundGenerator, SoundGeneratorAudioListener: mod.SoundGeneratorAudioListener };
    return loaded;
  }

  // Maps the compact tuning knobs onto the library's full physical-model parameter set.
  function buildParameters(t) {
    const muffleClamped = Math.min(1, Math.max(0, t.muffle));
    return {
      cylinders: t.cylinders,
      intakeWaveguideLength: 100,
      exhaustWaveguideLength: Math.round(t.exhaustLength),
      extractorWaveguideLength: 100,
      intakeOpenReflectionFactor: 0.01,
      intakeClosedReflectionFactor: t.reflection,
      exhaustOpenReflectionFactor: 0.01,
      exhaustClosedReflectionFactor: t.reflection,
      ignitionTime: 0.016,
      straightPipeWaveguideLength: Math.round(t.exhaustLength * 1.28),
      straightPipeReflectionFactor: 0.01,
      mufflerElementsLength: [10, 15, 20, 25],
      action: 0.02 + muffleClamped * 0.4,
      outletWaveguideLength: 5,
      outletReflectionFactor: 0.01
    };
  }

  async function start(audioCtx) {
    if (running) return;
    const { THREE, EngineSoundGenerator, SoundGeneratorAudioListener } = await ensureLoaded();

    THREE.AudioContext.setContext(audioCtx);
    listener = new SoundGeneratorAudioListener();
    tuning = { ...DEFAULT_TUNING };

    await new Promise((resolve, reject) => {
      EngineSoundGenerator.load(
        { itemStart() {}, itemEnd: resolve },
        listener,
        VENDOR_ENGINE_DIR
      );
      setTimeout(() => reject(new Error('AudioWorklet module load timed out')), 10000);
    });

    soundCarEngine = new EngineSoundGenerator({ listener, parameters: buildParameters(tuning) });

    // The model's raw output isn't gain-staged (runs several times over unity), and the
    // Audio base class hardwires soundCarEngine.gain straight to the listener/destination —
    // reroute through attenuation + a limiter so it can't clip/crash regardless of tuning.
    soundCarEngine.gain.disconnect();
    preGain = audioCtx.createGain();
    preGain.gain.value = tuning.volume;
    compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 12;
    compressor.ratio.value = 16;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;
    soundCarEngine.gain.connect(preGain);
    preGain.connect(compressor);
    compressor.connect(audioCtx.destination);

    soundCarEngine.play();
    running = true;
    setRpm(RpmModel.IDLE_RPM);
  }

  function setRpm(rpm) {
    if (!running || !soundCarEngine || !soundCarEngine.worklet) return;
    soundCarEngine.worklet.parameters.get('rpm').value = rpm;
  }

  // Live-tunable knobs: cylinders, exhaust pipe length (tone), reflection (growl
  // sharpness), muffle (open/loud vs muffled/quiet). Pushed via postMessage —
  // the worklet rebuilds its waveguides in place, no AudioWorkletNode restart needed.
  function setParams(newTuning) {
    tuning = { ...tuning, ...newTuning };
    if (!running || !soundCarEngine) return;
    if (newTuning.volume !== undefined) {
      preGain.gain.setTargetAtTime(tuning.volume, soundCarEngine.context.currentTime, 0.05);
    }
    const physicalKeys = ['cylinders', 'exhaustLength', 'reflection', 'muffle'];
    if (physicalKeys.some((key) => newTuning[key] !== undefined)) {
      soundCarEngine.setParameters(buildParameters(tuning));
    }
  }

  function getParams() {
    return { ...tuning };
  }

  function stop() {
    if (!running) return;
    if (soundCarEngine) soundCarEngine.stop();
    if (preGain) preGain.disconnect();
    if (compressor) compressor.disconnect();
    soundCarEngine = null;
    preGain = null;
    compressor = null;
    running = false;
  }

  return { isSupported, start, stop, setRpm, setParams, getParams, DEFAULT_TUNING };
})();

export { RealEngine };
