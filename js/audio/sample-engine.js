// Mode C: sample-based V8 engine sound — the technique racing games actually use.
// 6 looped recordings (assets/audio/engine-loops, CC0, see ATTRIBUTION.md) spanning
// idle to redline pitch. Two neighboring loops play at once, equal-power crossfaded
// and playbackRate-bent by RPM position, so revving sweeps smoothly between them
// instead of jumping between fixed pitches.
'use strict';

const SampleEngine = (function () {
  const LOOP_COUNT = 6;
  const LOOP_URLS = Array.from({ length: LOOP_COUNT }, (_, i) => `./assets/audio/engine-loops/loop_${i}.wav`);
  const DEFAULT_PARAMS = { volume: 0.8, pitchBend: 0.08 };

  let buffersPromise = null;
  let ctx = null;
  let masterGain = null;
  let layers = [];
  let running = false;
  let params = { ...DEFAULT_PARAMS };
  let lastRpm = 800;

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function loadBuffers(audioCtx) {
    if (!buffersPromise) {
      buffersPromise = Promise.all(LOOP_URLS.map((url) =>
        fetch(url).then((r) => r.arrayBuffer()).then((data) => audioCtx.decodeAudioData(data))
      ));
    }
    return buffersPromise;
  }

  async function start(audioCtx) {
    if (running) return;
    ctx = audioCtx;
    const buffers = await loadBuffers(ctx);
    if (running) return; // guard against overlapping start() calls during the await
    running = true;
    params = { ...DEFAULT_PARAMS };
    lastRpm = RpmModel.IDLE_RPM;

    masterGain = ctx.createGain();
    masterGain.gain.value = params.volume;
    masterGain.connect(ctx.destination);

    layers = buffers.map((buffer) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(masterGain);
      source.start();
      return { source, gain };
    });

    setRpm(lastRpm);
  }

  function setRpm(rpm) {
    if (!running) return;
    lastRpm = rpm;
    const rpmFrac = clamp((rpm - RpmModel.IDLE_RPM) / (RpmModel.REDLINE_RPM - RpmModel.IDLE_RPM), 0, 1);
    const position = rpmFrac * (layers.length - 1);
    const lowerIdx = Math.floor(position);
    const upperIdx = Math.min(lowerIdx + 1, layers.length - 1);
    const frac = position - lowerIdx;
    const now = ctx.currentTime;

    layers.forEach((layer, idx) => {
      let gainVal = 0;
      let rateVal = 1;
      if (idx === lowerIdx) {
        gainVal = Math.cos((frac * Math.PI) / 2);
        rateVal = 1 + params.pitchBend * frac;
      } else if (idx === upperIdx && upperIdx !== lowerIdx) {
        gainVal = Math.sin((frac * Math.PI) / 2);
        rateVal = 1 - params.pitchBend * (1 - frac);
      }
      layer.gain.gain.setTargetAtTime(gainVal, now, 0.08);
      layer.source.playbackRate.setTargetAtTime(rateVal, now, 0.08);
    });
  }

  // Live-tunable knobs: volume, pitchBend (how much each loop sweeps in pitch
  // toward its neighbor before the crossfade hands off, vs. staying static).
  function setParams(newParams) {
    params = { ...params, ...newParams };
    if (!running) return;
    if (newParams.volume !== undefined) {
      masterGain.gain.setTargetAtTime(params.volume, ctx.currentTime, 0.05);
    }
    if (newParams.pitchBend !== undefined) {
      setRpm(lastRpm);
    }
  }

  function getParams() {
    return { ...params };
  }

  function stop() {
    if (!running) return;
    layers.forEach((layer) => layer.source.stop());
    if (masterGain) masterGain.disconnect();
    layers = [];
    running = false;
  }

  return { start, stop, setRpm, setParams, getParams, DEFAULT_PARAMS };
})();
