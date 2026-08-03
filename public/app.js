import { RATE } from "./analysis.js";
import { quantize, encode, label, lengths } from "./melody.js";
import { icon, cover } from "./graphics.js";

const $ = (id) => document.getElementById(id);
for (const el of document.querySelectorAll("[data-icon]"))
  el.innerHTML = icon(el.dataset.icon);
const samples = [
  {
    id: "solar-drift",
    title: "Solar Drift",
    genre: "Synthwave",
    seconds: 7.68,
  },
  {
    id: "violet-orbit",
    title: "Violet Orbit",
    genre: "Space Ambient",
    seconds: 4.8,
  },
  { id: "afterglow", title: "Afterglow", genre: "Chiptune", seconds: 4.71 },
];
const state = {
  buffer: null,
  title: "",
  sample: null,
  start: 0,
  end: 0,
  version: 0,
  notes: [],
  bpm: 125,
  selected: -1,
  output: null,
};
let context,
  worker,
  playback,
  raf,
  peaks = [],
  loading = false,
  busy = false;
const clock = (s) =>
  "0:".replace("0", String(Math.floor(s / 60))) +
  String(Math.floor(s) % 60).padStart(2, "0") +
  "." +
  (Math.floor(s * 10 + 0.000001) % 10);
const message = (value) => {
  $("status").textContent = value;
};
function resetResult() {
  state.version++;
  worker?.terminate();
  worker = null;
  busy = false;
  state.output = null;
  state.notes = [];
  state.selected = -1;
  $("result").hidden = true;
  $("edit").hidden = true;
  $("convert").disabled = !state.buffer || loading;
}
function stop() {
  if (playback) {
    const old = playback;
    playback = null;
    old.nodes.forEach((node) => {
      try {
        node.stop();
      } catch {}
      node.disconnect();
    });
    old.gains?.forEach((g) => g.disconnect());
  }
  cancelAnimationFrame(raf);
  for (const [id, title] of [
    ["original", "Original"],
    ["preview", "Melodie"],
  ]) {
    $(id).innerHTML = icon("play");
    $(id).setAttribute("aria-label", title + " abspielen");
  }
  $("time").textContent = clock(state.start);
  drawWave();
}

function rebuildPeaks() {
  const buffer = state.buffer;
  if (!buffer) {
    peaks = [];
    return;
  }
  const signal = buffer.getChannelData(0),
    bins = 290;
  const a = Math.floor(state.start * buffer.sampleRate),
    count = Math.max(
      1,
      Math.floor((state.end - state.start) * buffer.sampleRate),
    );
  peaks = Array.from({ length: bins }, (_, i) => {
    let sum = 0,
      n = 0;
    const start = a + Math.floor((i * count) / bins),
      end = Math.min(signal.length, a + Math.floor(((i + 1) * count) / bins));
    for (
      let j = start;
      j < end;
      j += Math.max(1, Math.floor((end - start) / 100))
    ) {
      sum += signal[j] * signal[j];
      n++;
    }
    return Math.sqrt(sum / Math.max(1, n));
  });
  const max = Math.max(0.0001, ...peaks);
  peaks = peaks.map((p) => p / max);
  $("ruler").replaceChildren(
    ...Array.from({ length: 5 }, (_, i) => {
      const s = document.createElement("span");
      s.textContent = clock(state.start + ((state.end - state.start) * i) / 4);
      return s;
    }),
  );
}
function drawWave(progress = 0) {
  const el = $("wave"),
    w = el.clientWidth,
    h = el.clientHeight;
  if (!w || !h) return;
  const ratio = window.devicePixelRatio || 1;
  if (
    el.width !== Math.round(w * ratio) ||
    el.height !== Math.round(h * ratio)
  ) {
    el.width = Math.round(w * ratio);
    el.height = Math.round(h * ratio);
  }
  const c = el.getContext("2d");
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, h);
  c.fillStyle = "#8b5843";
  c.fillRect(0, h / 2, w, 1);
  const bars = Math.floor(w / 3.3);
  for (let i = 0; i < bars; i++) {
    const height = Math.max(
      1,
      (peaks[Math.floor((i * peaks.length) / bars)] || 0) * h * 0.86,
    );
    c.fillStyle = i / bars < progress ? "#ffe2c9" : "#ff995f";
    c.fillRect(
      (i * w) / bars,
      (h - height) / 2,
      Math.max(1, w / bars - 1),
      height,
    );
  }
  if (progress > 0) {
    c.fillStyle = "white";
    c.fillRect(w * progress, 0, 1.5, h);
  }
}
new ResizeObserver(() => drawWave()).observe($("scope"));

function updateCards() {
  for (const [i, button] of [...$("cards").children].entries()) {
    const active = state.sample === samples[i].id;
    button.setAttribute("aria-pressed", active);
    button.querySelector(".disc").innerHTML = icon(active ? "check" : "plus");
  }
}
samples.forEach((s, i) => {
  const button = document.createElement("button");
  button.className = "card";
  button.setAttribute("aria-label", s.title + " laden");
  button.innerHTML =
    '<div class="art"><canvas aria-hidden="true"></canvas><span class="disc"></span></div><div class="card-info"><div><strong>' +
    s.title +
    "</strong><small>" +
    s.genre +
    '</small></div><span class="duration">' +
    clock(s.seconds) +
    "</span></div>";
  $("cards").append(button);
  cover(button.querySelector("canvas"), i);
  button.onclick = () => loadAudio({ sample: s });
});
updateCards();

async function loadAudio({ sample, file }) {
  if (file?.size > 40 * 1024 * 1024) {
    message("Bitte wähle eine Audiodatei unter 40 MB.");
    return;
  }
  stop();
  loading = true;
  state.buffer = null;
  resetResult();
  const version = state.version;
  state.start = state.end = 0;
  state.sample = null;
  peaks = [];
  updateCards();
  drawWave();
  $("ruler").replaceChildren();
  $("total").textContent = "";
  $("time").textContent = clock(0);
  $("trim").hidden = true;
  $("trim-toggle").setAttribute("aria-expanded", "false");
  $("original").disabled = $("trim-toggle").disabled = true;
  message("");
  state.title = sample?.title || file.name.replace(/\.[^.]+$/, "") || "Audio";
  $("title").textContent = state.title;
  $("trackmeta").textContent = "Audio wird dekodiert …";
  $("format").textContent = sample
    ? "MP3"
    : file.name.split(".").at(-1).slice(0, 6).toUpperCase() || "AUDIO";
  try {
    let bytes;
    if (file) bytes = await file.arrayBuffer();
    else {
      const response = await fetch("./samples/" + sample.id + ".mp3");
      if (!response.ok) throw Error();
      bytes = await response.arrayBuffer();
    }
    if (version !== state.version) return;
    const decoder = new OfflineAudioContext(1, 1, 32000);
    const buffer = await decoder.decodeAudioData(bytes);
    if (version !== state.version) return;
    if (!buffer.length) throw Error();
    state.buffer = buffer;
    state.end = Math.min(12, buffer.duration);
    state.sample = sample?.id;
    $("trackmeta").textContent =
      (sample ? "QuadTone Original" : "Lokale Datei") +
      " · " +
      clock(buffer.duration) +
      " · " +
      (buffer.numberOfChannels === 1 ? "Mono" : "Stereo");
    $("total").textContent = "/ " + clock(state.end);
    $("start").value = 0;
    $("end").value = state.end.toFixed(3);
    $("original").disabled = $("trim-toggle").disabled = false;
    loading = false;
    $("convert").disabled = false;
    rebuildPeaks();
    drawWave();
    updateCards();
    if (buffer.duration > 12)
      message(
        "Die ersten 12 Sekunden sind ausgewählt. Unter „Ausschnitt“ kannst du eine andere Stelle wählen.",
      );
  } catch {
    if (version !== state.version) return;
    loading = false;
    $("trackmeta").textContent = "Audio konnte nicht geladen werden";
    message("Bitte probiere eine andere MP3- oder WAV-Datei.");
  }
}
$("upload").onclick = () => $("file").click();
$("file").onchange = (e) => {
  const file = e.target.files[0];
  if (file) loadAudio({ file });
  e.target.value = "";
};
document.addEventListener("dragover", (e) => {
  if (e.dataTransfer.types.includes("Files")) {
    e.preventDefault();
    document.body.classList.add("drag");
  }
});
document.addEventListener("dragleave", (e) => {
  if (!e.relatedTarget) document.body.classList.remove("drag");
});
document.addEventListener("drop", (e) => {
  e.preventDefault();
  document.body.classList.remove("drag");
  const file = e.dataTransfer.files[0];
  if (file) loadAudio({ file });
});
$("trim-toggle").onclick = () => {
  $("trim").hidden = !$("trim").hidden;
  $("trim-toggle").setAttribute("aria-expanded", !$("trim").hidden);
};
$("applytrim").onclick = () => {
  const start = $("start").valueAsNumber,
    end = $("end").valueAsNumber;
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    end > state.buffer.duration + 0.001 ||
    end - start < 0.1 ||
    end - start > 12.001
  ) {
    message(
      "Wähle einen gültigen Ausschnitt zwischen 0,1 und 12 Sekunden innerhalb der Datei.",
    );
    return;
  }
  stop();
  state.start = start;
  state.end = Math.min(end, state.buffer.duration);
  resetResult();
  rebuildPeaks();
  drawWave();
  $("time").textContent = clock(start);
  $("total").textContent = "/ " + clock(state.end);
  message("Ausschnitt übernommen.");
  $("trim-toggle").click();
};
async function play(kind) {
  const wasSame = playback?.kind === kind;
  stop();
  if (wasSame) return;
  const version = state.version;
  try {
    context ??= new AudioContext();
    await context.resume();
    if (version !== state.version || playback) return;
    const now = context.currentTime + 0.025,
      nodes = [],
      gains = [];
    let duration;
    if (kind === "original") {
      const source = context.createBufferSource();
      source.buffer = state.buffer;
      source.connect(context.destination);
      duration = state.end - state.start;
      source.start(now, state.start, duration);
      nodes.push(source);
    } else {
      let when = now;
      for (const n of state.notes) {
        const duration = (n.beats * 60) / state.bpm;
        if (n.pitch !== null) {
          const osc = context.createOscillator(),
            gain = context.createGain();
          osc.type = "triangle";
          osc.frequency.value = 440 * 2 ** ((n.pitch - 69) / 12);
          gain.gain.setValueAtTime(0, when);
          gain.gain.linearRampToValueAtTime(
            0.32,
            when + Math.min(0.004, duration / 4),
          );
          gain.gain.setValueAtTime(0.32, when + duration * 0.88);
          gain.gain.linearRampToValueAtTime(0, when + duration);
          osc.connect(gain);
          gain.connect(context.destination);
          osc.start(when);
          osc.stop(when + duration);
          nodes.push(osc);
          gains.push(gain);
        }
        when += duration;
      }
      duration = when - now;
    }
    playback = { kind, nodes, gains };
    $(kind).innerHTML = icon("stop");
    $(kind).setAttribute("aria-label", "Wiedergabe stoppen");
    function tick() {
      const t = Math.max(0, context.currentTime - now);
      if (t >= duration) {
        stop();
        return;
      }
      if (kind === "original") {
        $("time").textContent = clock(state.start + t);
        drawWave(t / duration);
      }
      raf = requestAnimationFrame(tick);
    }
    tick();
  } catch {
    stop();
    message(
      "Audioausgabe fehlgeschlagen. Prüfe den Audiozugriff deines Browsers.",
    );
  }
}
$("original").onclick = () => play("original");
$("preview").onclick = () => play("preview");
async function convert() {
  if (busy || !state.buffer) return;
  stop();
  resetResult();
  const version = state.version;
  busy = true;
  $("convert").disabled = true;
  message("Tonhöhen und Rhythmus werden analysiert …");
  try {
    const offline = new OfflineAudioContext(
      1,
      Math.ceil((state.end - state.start) * RATE),
      RATE,
    );
    const source = offline.createBufferSource();
    source.buffer = state.buffer;
    const filter = offline.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 105;
    filter.Q.value = 0.7;
    source.connect(filter);
    filter.connect(offline.destination);
    source.start(0, state.start, state.end - state.start);
    const buffer = await offline.startRendering();
    if (version !== state.version) return;
    const signal = buffer.getChannelData(0).slice();
    worker = new Worker("./worker.js", { type: "module" });
    worker.onerror = () => {
      if (version !== state.version) return;
      resetResult();
      message("Analyse fehlgeschlagen. Bitte versuche es erneut.");
    };
    worker.onmessage = ({ data }) => {
      if (version !== state.version) return;
      worker.terminate();
      worker = null;
      busy = false;
      $("convert").disabled = false;
      const phrase = quantize(data);
      if (!phrase) {
        message(
          "Keine stabile Melodie erkannt. Probiere einen Ausschnitt mit klarer Einzelstimme.",
        );
        return;
      }
      state.notes = phrase.notes;
      state.bpm = phrase.bpm;
      $("bpm").value = phrase.bpm;
      state.selected = -1;
      $("result").hidden = false;
      message("");
      renderResult();
      $("result").scrollIntoView({ block: "nearest" });
    };
    worker.postMessage(signal, [signal.buffer]);
  } catch {
    if (version === state.version) {
      resetResult();
      message("Analyse fehlgeschlagen. Bitte wähle einen kürzeren Ausschnitt.");
    }
  }
}
$("convert").onclick = convert;
for (const pitch of [null, ...Array.from({ length: 36 }, (_, i) => 60 + i)])
  $("pitch").add(new Option(label(pitch), pitch ?? "rest"));
for (const [i, l] of lengths.entries())
  $("length").add(new Option("1/" + l.d + (l.dot ? " punktiert" : ""), i));
function renderResult() {
  const { notes } = state;
  const validBpm =
    $("bpm").validity.valid && Number.isInteger($("bpm").valueAsNumber);
  state.output =
    notes.length && validBpm ? encode(state.title, notes, state.bpm) : null;
  const valid = state.output?.valid && notes.some((n) => n.pitch !== null);
  $("download").disabled = $("copy").disabled = !valid;
  $("preview").disabled = !validBpm || !notes.length;
  $("summary").textContent =
    notes.filter((n) => n.pitch !== null).length +
    " Noten" +
    (state.output ? " · " + clock(state.output.seconds) : "");
  $("memory").textContent = !state.output
    ? "—"
    : state.output.valid
      ? state.output.bytes + " / 128 B"
      : "Über 128 B";
  $("export-message").textContent = !validBpm
    ? "Tempo zwischen 25 und 900 BPM eingeben."
    : !notes.some((n) => n.pitch !== null)
      ? "Keine spielbaren Noten. Erzeuge eine neue Melodie."
      : !valid
        ? "Die Melodie ist zu lang für Bluejay. Kürze den Ausschnitt, entferne Noten oder erhöhe das Tempo."
        : "RTTTL für Bluejay · Zum Bearbeiten eine Note auswählen.";
  $("code").value = valid ? state.output.rtttl : "";
  $("notes").replaceChildren(
    ...notes.map((n, i) => {
      const b = document.createElement("button");
      b.textContent = label(n.pitch);
      b.title = "Note " + (i + 1) + " · 1/" + n.d + (n.dot ? " punktiert" : "");
      b.setAttribute("aria-label", b.title + " · " + b.textContent);
      b.classList.toggle("selected", state.selected === i);
      b.setAttribute("aria-pressed", state.selected === i);
      b.onclick = () => {
        state.selected = i;
        renderResult();
        $("pitch").focus();
      };
      return b;
    }),
  );
  const n = notes[state.selected];
  $("edit").hidden = !n;
  if (n) {
    $("pitch").value = n.pitch ?? "rest";
    $("length").value = lengths.findIndex(
      (l) => l.d === n.d && l.dot === n.dot,
    );
  }
}
$("pitch").onchange = () => {
  stop();
  state.notes[state.selected].pitch =
    $("pitch").value === "rest" ? null : Number($("pitch").value);
  renderResult();
};
$("length").onchange = () => {
  stop();
  Object.assign(
    state.notes[state.selected],
    lengths[Number($("length").value)],
  );
  renderResult();
};
$("delete").onclick = () => {
  stop();
  state.notes.splice(state.selected, 1);
  state.selected = -1;
  renderResult();
};
$("bpm").oninput = () => {
  stop();
  state.bpm = $("bpm").valueAsNumber;
  renderResult();
};
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(state.output.rtttl);
    message("RTTTL-Code kopiert.");
  } catch {
    $("code").focus();
    $("code").select();
    message("Code ausgewählt. Kopiere ihn mit Strg+C oder ⌘C.");
  }
};
$("download").onclick = () => {
  const a = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob([state.output.rtttl + "\n"], {
        type: "text/plain;charset=utf-8",
      }),
    );
  a.href = url;
  a.download =
    (state.title.replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 64) ||
      "quadtone") + ".rtttl";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
$("guide-top").onclick = $("guide").onclick = () => $("dialog").showModal();
$("close").onclick = () => $("dialog").close();
$("dialog").onclick = (e) => {
  if (e.target === $("dialog") && e.offsetX < 0) $("dialog").close();
};
function navState() {
  document
    .querySelectorAll("nav a")
    .forEach((a) =>
      a.classList.toggle("active", a.hash === (location.hash || "#studio")),
    );
}
window.addEventListener("hashchange", navState);
navState();
loadAudio({ sample: samples[0] });
