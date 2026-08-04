# broom-broom

V8 engine sound that revs with your actual driving speed — GPS speed in, engine noise out. Three sound engines:

- **Synth** — dependency-free Web Audio additive synthesis (`js/audio/synth-engine.js`).
- **Sample-based** — the technique racing games actually use: 6 looped V8 recordings (CC0, `assets/audio/engine-loops/`) crossfaded and pitch-bent by RPM (`js/audio/sample-engine.js`).
- **Real V8** — physically-modeled engine sound from the vendored [engine-sound-generator](vendor/engine-sound-generator/README.md) library (MIT), runs on AudioWorklet.

All three expose live tuning sliders (🔧 Tune the sound).

Tap **Test broom broom** for a scripted rev demo without driving.

Findings from probing what's available in Tesla's in-car browser (used to decide the GPS-speed approach): [docs/tesla-capability-findings.md](docs/tesla-capability-findings.md).
