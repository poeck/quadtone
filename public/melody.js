import Rtttl from "./vendor/bluejay-rtttl.js";

export const names = [
  "c",
  "c#",
  "d",
  "d#",
  "e",
  "f",
  "f#",
  "g",
  "g#",
  "a",
  "a#",
  "b",
];
const tempos = [63, 70, 80, 90, 100, 112, 125, 140, 160, 180, 200];
export const lengths = [1, 2, 4, 8, 16, 32].flatMap((d) =>
  [false, true].map((dot) => ({ d, dot, beats: (dot ? 6 : 4) / d })),
);
export function label(pitch) {
  return pitch === null
    ? "Pause"
    : names[pitch % 12].toUpperCase() + (Math.floor(pitch / 12) - 1);
}

function fit(events, bpm) {
  let error = 0;
  const notes = [];
  for (const { pitch, seconds } of events) {
    let remaining = (seconds * bpm) / 60;
    // Preserve sustained notes longer than a dotted whole note.
    while (remaining > 6.06) {
      notes.push({ pitch, ...lengths[1] });
      remaining -= 6;
    }
    const length = lengths.reduce((a, b) =>
      Math.abs(a.beats - remaining) <= Math.abs(b.beats - remaining) ? a : b,
    );
    error += (Math.abs(remaining - length.beats) * 60) / bpm;
    notes.push({ pitch, ...length });
  }
  return { bpm, error, notes };
}

export function quantize(events) {
  if (!events.some((e) => e.pitch !== null)) return null;
  const pitches = events.filter((e) => e.pitch !== null).map((e) => e.pitch);
  // Transpose the whole phrase by octaves first to retain its intervals.
  let shift = 0;
  while (
    Math.min(...pitches) + shift < 60 &&
    Math.max(...pitches) + shift + 12 <= 95
  )
    shift += 12;
  while (
    Math.max(...pitches) + shift > 95 &&
    Math.min(...pitches) + shift - 12 >= 60
  )
    shift -= 12;
  const mapped = events.map((e) => {
    if (e.pitch === null) return e;
    let pitch = e.pitch + shift;
    while (pitch < 60) pitch += 12;
    while (pitch > 95) pitch -= 12;
    return { ...e, pitch };
  });
  return tempos
    .map((b) => fit(mapped, b))
    .sort(
      (a, b) =>
        a.error - b.error || Math.abs(a.bpm - 125) - Math.abs(b.bpm - 125),
    )[0];
}

export function encode(title, notes, bpm) {
  const name =
    title
      .normalize("NFKD")
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 10) || "QuadTone";
  const tokens = notes.map(
    (n) =>
      n.d +
      (n.pitch === null ? "p" : label(n.pitch).toLowerCase()) +
      (n.dot ? "." : ""),
  );
  const rtttl = name + ":d=4,o=5,b=" + bpm + ":" + tokens.join(",");
  const { data, errorCodes } = Rtttl.toBluejayStartupMelody(rtttl);
  let bytes = 4;
  for (let i = 4; i < data.length; i += 2) if (data[i]) bytes = i + 2;
  return {
    rtttl,
    bytes,
    valid: errorCodes.every((code) => code === 0),
    seconds: notes.reduce((s, n) => s + (n.beats * 60) / bpm, 0),
  };
}
