// Maps speed (m/s) to V8 engine RPM with a simple simulated gearbox,
// so revs rise/fall like a real car instead of scaling linearly with speed forever.
'use strict';

const RpmModel = (function () {
  const IDLE_RPM = 800;
  const REDLINE_RPM = 6000;
  const SHIFT_RPM = 5500;
  const DOWNSHIFT_RPM = 1500;
  const RPM_SMOOTHING = 0.15;
  // top speed (m/s) reachable in each gear before hitting SHIFT_RPM
  const GEAR_TOP_SPEED = [6, 12, 20, 30, 45, 70];

  let currentGear = 0;
  let smoothedRpm = IDLE_RPM;

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function rpmForGear(speedMps, gear) {
    const gearMin = gear === 0 ? 0 : GEAR_TOP_SPEED[gear - 1];
    const gearMax = GEAR_TOP_SPEED[gear];
    const span = Math.max(gearMax - gearMin, 0.01);
    const progress = clamp((speedMps - gearMin) / span, 0, 1.3);
    return IDLE_RPM + progress * (REDLINE_RPM - IDLE_RPM);
  }

  function update(speedMps) {
    if (speedMps < 0.3) {
      currentGear = 0;
      smoothedRpm += RPM_SMOOTHING * (IDLE_RPM - smoothedRpm);
      return Math.round(smoothedRpm);
    }

    let targetRpm = rpmForGear(speedMps, currentGear);

    if (targetRpm > SHIFT_RPM && currentGear < GEAR_TOP_SPEED.length - 1) {
      currentGear += 1;
      targetRpm = rpmForGear(speedMps, currentGear);
    } else if (targetRpm < DOWNSHIFT_RPM && currentGear > 0) {
      currentGear -= 1;
      targetRpm = rpmForGear(speedMps, currentGear);
    }

    smoothedRpm += RPM_SMOOTHING * (targetRpm - smoothedRpm);
    return Math.round(clamp(smoothedRpm, IDLE_RPM, REDLINE_RPM));
  }

  function reset() {
    currentGear = 0;
    smoothedRpm = IDLE_RPM;
  }

  function getGear() {
    return currentGear + 1;
  }

  return { update, reset, getGear, IDLE_RPM, REDLINE_RPM };
})();
