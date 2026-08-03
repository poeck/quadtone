import test from "node:test";
import assert from "node:assert/strict";
import { detect, RATE } from "../public/analysis.js";
import { quantize, encode, lengths } from "../public/melody.js";
import Rtttl from "../public/vendor/bluejay-rtttl.js";

function signal(phrase) {
  const values = [];
  for (const [pitch, seconds] of phrase) {
    for (let i = 0; i < Math.round(seconds * RATE); i++) {
      const phase = (i * 2 * Math.PI * 440 * 2 ** ((pitch - 69) / 12)) / RATE;
      values.push(
        pitch === null
          ? 0
          : 0.26 * Math.sin(phase) +
              0.35 * Math.sin(2 * phase) +
              0.12 * Math.sin(3 * phase),
      );
    }
  }
  return Float32Array.from(values);
}
test("follows a melody even when its second harmonic is louder, retaining a rest", () => {
  const phrase = [
    [64, 0.25],
    [67, 0.25],
    [null, 0.25],
    [69, 0.5],
    [72, 0.25],
  ];
  const events = detect(signal(phrase));
  assert.deepEqual(
    events.map((e) => e.pitch),
    phrase.map((e) => e[0]),
  );
  const q = quantize(events),
    output = encode("Test", q.notes, q.bpm);
  assert.ok(output.valid);
  assert.ok(Math.abs(output.seconds - 1.5) < 0.1);
  assert.equal(Rtttl.parse(output.rtttl).melody.length, 5);
});
test("rejects silence and aperiodic noise", () => {
  assert.equal(quantize(detect(new Float32Array(RATE))), null);
  let seed = 17;
  const noise = Float32Array.from(
    { length: RATE },
    () =>
      ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5) * 0.8,
  );
  assert.equal(quantize(detect(noise)), null);
});
test("fits a quiet low-register melody into the playable octave range", () => {
  const data = signal([
    [50, 0.5],
    [53, 0.25],
    [55, 0.5],
  ]).map((v) => v * 0.004);
  assert.deepEqual(
    quantize(detect(data)).notes.map((n) => n.pitch),
    [62, 65, 67],
  );
});
test("keeps long sustained notes and sanitizes the RTTTL name", () => {
  const q = quantize([{ pitch: 69, seconds: 10 }]);
  const output = encode("Ö:live,track!", q.notes, q.bpm);
  assert.match(output.rtttl, /^Olivetrack:/);
  assert.ok(Math.abs(output.seconds - 10) < 0.2);
});
test("counts actual ESC bytes, including long notes and rests", () => {
  const notes = [
    { pitch: 93, ...lengths[0] },
    { pitch: null, ...lengths[0] },
  ];
  const result = encode("fit", notes, 125);
  assert.ok(result.valid);
  assert.ok(result.bytes > 8);
  const large = encode("large", Array(40).fill(notes[0]), 125);
  assert.equal(large.valid, false);
});
