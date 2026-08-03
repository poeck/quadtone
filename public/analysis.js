// Fixed-length YIN difference function. A constant window keeps long lags
// comparable to short ones. Return null for silence and aperiodic frames.
export const RATE = 12000;
const WINDOW = 360;
const HOP = 120;
const MAX_LAG = 136;
const MIN_LAG = 7;

function pitchAt(signal, offset, threshold, difference) {
  let energy = 0;
  for (let j = 0; j < WINDOW; j++) energy += signal[offset + j] ** 2;
  if (energy / WINDOW < threshold) return null;
  let sum = 0;
  for (let lag = 1; lag <= MAX_LAG; lag++) {
    let squared = 0;
    for (let j = 0; j < WINDOW; j++) {
      const delta = signal[offset + j] - signal[offset + j + lag];
      squared += delta * delta;
    }
    sum += squared;
    difference[lag] = sum ? (squared * lag) / sum : 1;
  }
  let best = MIN_LAG;
  for (let lag = MIN_LAG; lag < MAX_LAG; lag++) {
    if (difference[lag] < difference[best]) best = lag;
    if (difference[lag] < 0.17) {
      while (lag < MAX_LAG && difference[lag + 1] < difference[lag]) lag++;
      best = lag;
      break;
    }
  }
  if (difference[best] > 0.3) return null;
  const left = difference[best - 1],
    center = difference[best],
    right = difference[best + 1];
  const curvature = left + right - 2 * center;
  const refined =
    curvature > 0 ? best + (left - right) / (2 * curvature) : best;
  return Math.round(69 + 12 * Math.log2(RATE / refined / 440));
}

export function detect(signal) {
  let peak = 0;
  for (const value of signal) peak = Math.max(peak, Math.abs(value));
  const threshold = Math.max(1e-10, (peak * 0.012) ** 2);
  const difference = new Float64Array(MAX_LAG + 2);
  const frames = [];
  // Zero padding centres frames on the reported timestamp.
  const padded = new Float32Array(signal.length + WINDOW + MAX_LAG);
  padded.set(signal, Math.floor(WINDOW / 2));
  for (let i = 0; i < signal.length; i += HOP) {
    frames.push(pitchAt(padded, i, threshold, difference));
  }
  const smoothed = frames.map((value, i) =>
    i && i + 1 < frames.length && frames[i - 1] === frames[i + 1]
      ? frames[i - 1]
      : value,
  );
  const runs = [];
  for (const pitch of smoothed) {
    if (runs.length && runs.at(-1).pitch === pitch)
      runs.at(-1).seconds += HOP / RATE;
    else runs.push({ pitch, seconds: HOP / RATE });
  }
  const clean = [];
  for (const run of runs) {
    if (run.seconds < 0.049) {
      if (clean.length) clean.at(-1).seconds += run.seconds;
    } else if (clean.length && clean.at(-1).pitch === run.pitch)
      clean.at(-1).seconds += run.seconds;
    else clean.push({ ...run });
  }
  while (clean.length && clean[0].pitch === null) clean.shift();
  while (clean.length && clean.at(-1).pitch === null) clean.pop();
  return clean;
}
