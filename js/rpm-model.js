// Maps speed (m/s) to V8 engine RPM with a simple simulated gearbox,
// so revs rise/fall like a real car instead of scaling linearly with speed forever.
'use strict';

const RpmModel = (function () {
  const IDLE_RPM = 800;
  const REDLINE_RPM = 6000;
  const RPM_SMOOTHING = 0.15;
  // Minimum time between gear changes — without this, a speed that hovers right at
  // a shift boundary flips gear every update (rapid up/down "hunting").
  const SHIFT_COOLDOWN_MS = 800;
  // Nominal top speed (m/s) of each gear at redline — used to derive a continuous
  // rpm-per-speed ratio, not a hard band. GEAR_RATIOS[gear] = rpm gained per m/s.
  const GEAR_TOP_SPEED = [6, 12, 20, 30, 45, 70];
  const GEAR_RATIOS = GEAR_TOP_SPEED.map((topSpeed) => (REDLINE_RPM - IDLE_RPM) / topSpeed);

  // Normal shifts early/softly; Sport holds each gear closer to redline before
  // upshifting and downshifts sooner to keep revs up — same speed, louder/angrier.
  const DRIVING_MODES = {
    normal: { shiftRpm: 5500, downshiftRpm: 1800, ratioBoost: 1 },
    sport: { shiftRpm: 5900, downshiftRpm: 2800, ratioBoost: 1.15 }
  };

  let drivingMode = DRIVING_MODES.normal;
  let currentGear = 0;
  let smoothedRpm = IDLE_RPM;
  let lastShiftTime = 0;

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  // Continuous, not banded: rpm at a given speed scales smoothly with gear ratio,
  // so switching gear changes rpm proportionally (like a real ratio swap) instead
  // of resetting to some artificial per-band zero point.
  function rpmForGear(speedMps, gear) {
    return IDLE_RPM + speedMps * GEAR_RATIOS[gear] * drivingMode.ratioBoost;
  }

  function update(speedMps) {
    const now = Date.now();

    if (speedMps < 0.3) {
      currentGear = 0;
      smoothedRpm += RPM_SMOOTHING * (IDLE_RPM - smoothedRpm);
      return Math.round(smoothedRpm);
    }

    let targetRpm = rpmForGear(speedMps, currentGear);
    const cooledDown = now - lastShiftTime > SHIFT_COOLDOWN_MS;

    if (cooledDown && targetRpm > drivingMode.shiftRpm && currentGear < GEAR_RATIOS.length - 1) {
      currentGear += 1;
      targetRpm = rpmForGear(speedMps, currentGear);
      lastShiftTime = now;
    } else if (cooledDown && targetRpm < drivingMode.downshiftRpm && currentGear > 0) {
      currentGear -= 1;
      targetRpm = rpmForGear(speedMps, currentGear);
      lastShiftTime = now;
    }

    smoothedRpm += RPM_SMOOTHING * (targetRpm - smoothedRpm);
    return Math.round(clamp(smoothedRpm, IDLE_RPM, REDLINE_RPM));
  }

  function reset() {
    currentGear = 0;
    smoothedRpm = IDLE_RPM;
    lastShiftTime = 0;
  }

  function getGear() {
    return currentGear + 1;
  }

  function setDrivingMode(mode) {
    drivingMode = DRIVING_MODES[mode] || DRIVING_MODES.normal;
  }

  function getDrivingMode() {
    return drivingMode === DRIVING_MODES.sport ? 'sport' : 'normal';
  }

  return { update, reset, getGear, setDrivingMode, getDrivingMode, IDLE_RPM, REDLINE_RPM };
})();
