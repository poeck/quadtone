const paths = {
  upload: "M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5",
  down: "M12 3v13m-5-5 5 5 5-5M4 16v4h16v-4",
  wave: "M2 12h3l2-7 3 14 4-17 3 18 2-8h3",
  sliders: "M3 6h7m5 0h6M3 17h12m4 0h2M10 3v6m6 5v6",
  music:
    "M9 17V6l11-2v11M9 16c-6-2-8 5-3 5 2 0 3-2 3-5m11-2c-6-2-8 5-3 5 2 0 3-2 3-5",
  play: "M7 4v16l13-8z",
  stop: "M6 6h12v12H6z",
  trim: "M6 3v15h15M3 6h15v15",
  spark: "m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3",
  chip: "M6 6h12v12H6zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4",
  keys: "M2 5h20v14H2zM7 5v9m5-9v9m5-9v9",
  check: "m4 12 5 5L20 6",
  plus: "M12 5v14M5 12h14",
};
export function icon(name) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (["play", "stop"].includes(name) ? "currentColor" : "none") +
    '" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[name] +
    '"/></svg>'
  );
}

// Original procedural sleeve art. Render in fixed design coordinates so the
// artwork crops like an album cover on mobile instead of being stretched.
export function cover(canvas, variant) {
  const w = 680,
    h = 226;
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  let seed = 4182 + variant;
  const random = () =>
    (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const palette = [
    ["#271e38", "#bd684d", "#ffac6e"],
    ["#211634", "#604098", "#d7bbff"],
    ["#102d35", "#397366", "#bee4b0"],
  ][variant];
  const sky = c.createLinearGradient(0, 0, w * 0.35, h);
  sky.addColorStop(0, palette[0]);
  sky.addColorStop(1, palette[1]);
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  c.fillStyle = palette[2];
  for (let i = 0; i < 200; i++) {
    c.globalAlpha = 0.15 + random() * 0.7;
    c.fillRect(random() * w, random() * h, random() * 2 + 1, 1);
  }
  c.globalAlpha = 1;
  if (variant === 0) {
    const glow = c.createRadialGradient(420, 109, 20, 420, 109, 169);
    glow.addColorStop(0, "#ffb573c0");
    glow.addColorStop(1, "#ff9b6100");
    c.fillStyle = glow;
    c.fillRect(230, 0, 390, h);
    c.save();
    c.beginPath();
    c.arc(428, 115, 91, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = "#ffbf86";
    c.fillRect(330, 18, 196, 190);
    c.fillStyle = "#ac6155";
    for (let j = 0; j < 12; j++)
      c.fillRect(330, 103 + j * 9, 196, 1 + j * 0.43);
    c.restore();
    for (let k = 0; k < 4; k++) {
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 2) {
        const ridge =
          Math.abs(Math.sin(x * 0.006 + k * 1.7)) * 29 +
          Math.sin(x * 0.021 + k) * 10 +
          Math.sin(x * 0.055) * 4;
        c.lineTo(x, 139 + 24 * k - ridge + (random() - 0.5) * 3);
      }
      c.lineTo(w, h);
      c.fillStyle = ["#a4605a", "#864c51", "#5a3540", "#352936"][k];
      c.fill();
    }
  } else if (variant === 1) {
    c.save();
    c.translate(352, 134);
    c.rotate(-0.3);
    c.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      c.strokeStyle = "rgba(216,191,255," + (0.22 + i * 0.021) + ")";
      c.beginPath();
      c.ellipse(0, 0, 195 + i * 5, 45 + i * 2, 0, Math.PI, 2 * Math.PI);
      c.stroke();
    }
    const g = c.createRadialGradient(-46, -55, 4, 0, 4, 111);
    g.addColorStop(0, "#e1c5ff");
    g.addColorStop(0.42, "#987bbd");
    g.addColorStop(0.85, "#453859");
    g.addColorStop(1, "#201c2b");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 96, 0, 2 * Math.PI);
    c.fill();
    c.save();
    c.clip();
    for (let i = -100; i < 100; i += 4) {
      c.strokeStyle = "rgba(40,25,60,.19)";
      c.beginPath();
      c.ellipse(0, i, 110, 15, 0, 0, Math.PI);
      c.stroke();
    }
    c.restore();
    for (let i = 0; i < 16; i++) {
      c.strokeStyle = "rgba(218,194,249," + (0.36 + i * 0.022) + ")";
      c.beginPath();
      c.ellipse(0, 0, 195 + i * 5, 45 + i * 2, 0, 0, Math.PI);
      c.stroke();
    }
    c.restore();
  } else {
    for (let k = 0; k < 62; k++) {
      c.beginPath();
      for (let x = -2; x <= w + 2; x += 3) {
        const y =
          25 +
          k * 3.1 +
          Math.sin(x / 79 + k * 0.044) * 23 +
          Math.sin(x / 182 - k * 0.061) * 42 +
          Math.sin(x / 37 + k * 0.027) * 7;
        if (x < 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.strokeStyle =
        "rgba(189,238,206," + (0.21 + 0.5 * Math.sin((k / 62) * Math.PI)) + ")";
      c.lineWidth = 1.5;
      c.stroke();
    }
  }
  for (let i = 0; i < 15000; i++) {
    c.fillStyle = random() > 0.5 ? "#ffffff0d" : "#00000013";
    c.fillRect(random() * w, random() * h, 1.5, 1.5);
  }
}
