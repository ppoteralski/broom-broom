# Vendored: engine-sound-generator

Source: https://github.com/Antonio-R1/engine-sound-generator (MIT License, see `LICENSE`).

Only the pure-JS AudioWorklet variant is vendored (no WASM build):
- `src/engine_sound_generator/sound_generator_worklet.js` — `SoundGeneratorAudioListener` / `EngineSoundGenerator` classes (extend Three.js `AudioListener`/`PositionalAudio` for the audio graph — no 3D scene/renderer needed).
- `src/engine_sound_generator/engine_sound_generator_worklet.js` — the `AudioWorkletProcessor` (waveguide-based physical model), registered as `"engine-sound-processor"`, exposes an `rpm` AudioParam.
- `src/three_js/build/three.module.js` — Three.js module build (their copy, their `LICENSE`), needed only for the `AudioListener`/`PositionalAudio` base classes used above.

Used by `js/audio/real-engine.js`. Not modified from upstream except removing unused files (`waveguide.js`, `engine.js`, `spline_interpolation.js` — only used by upstream's own non-worklet/demo code, not by the worklet processor we use).
