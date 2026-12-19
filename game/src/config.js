// SIROCCO LINE — shared constants, palette and small drawing helpers.
//
// The look is deliberately restrained: slate blue-grey panels, cream lettering,
// copper accents and sand. No neon, nothing that glows for its own sake; the
// desert supplies the colour and the cockpit supplies the ink.

export const W = 1280;
export const H = 800;

// Layout bands. The scene lives between the side panels; the instrument
// console owns the bottom strip so the aeroplane never hides behind a gauge.
export const LAYOUT = {
  topBar: 46,
  leftPanel: 212,
  rightPanel: 222,
  console: 126,
  sceneX: 212,
  sceneW: 1280 - 212 - 222,
  sceneY: 46,
  sceneH: 800 - 46 - 126,
  horizon: 318,
};

export const PAL = {
  ink: '#22303d',
  inkSoft: '#33465a',
  panel: 'rgba(29,39,51,0.92)',
  panelEdge: '#4a5d6e',
  panelLine: 'rgba(238,226,199,0.16)',
  cream: '#f2e7cd',
  creamDim: '#cbbd9d',
  copper: '#c47b4a',
  copperBright: '#e09a5f',
  sand: '#d9b078',
  sandDeep: '#b98a52',
  rock: '#a96f4b',
  rockDark: '#7d4f35',
  rockLight: '#c98f5f',
  sage: '#7d8f6a',
  palm: '#5d7d4e',
  palmDark: '#45603a',
  oasis: '#5f8f8a',
  skyTop: '#8fb0bd',
  skyMid: '#cfd3b8',
  skyLow: '#eed9ac',
  dust: '#c99e66',
  dustDeep: '#a87c48',
  red: '#b4503f',
  amber: '#d99a3d',
  green: '#7fa05c',
  gaugeFace: '#24313f',
  gaugeRing: '#8a6b4a',
};

export const FONT = {
  display: '"Georgia", "Times New Roman", serif',
  hud: '"Arial Narrow", "Helvetica Neue", Arial, sans-serif',
  mono: '"SF Mono", "Consolas", "Menlo", monospace',
};

export function font(size, weight = 700, family = FONT.hud) {
  return `${weight} ${size}px ${family}`;
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;

export function wrapAngle(deg) {
  let d = deg % 360;
  if (d < 0) d += 360;
  return d;
}

export function angleDelta(a, b) {
  let d = wrapAngle(a) - wrapAngle(b);
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function fmtClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function fmtNum(n) {
  return Math.round(n).toLocaleString('en-US');
}

export function pad3(n) {
  return String(Math.round(wrapAngle(n))).padStart(3, '0');
}

// Rounded rectangle path; every panel in the cockpit uses the same radius so
// the whole console reads as one stamped-metal instrument board.
export function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill = PAL.panel) {
  ctx.save();
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = PAL.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  // a hairline of cream inside the edge, like a printed placard border
  rr(ctx, x + 3, y + 3, w - 6, h - 6, 6);
  ctx.strokeStyle = PAL.panelLine;
  ctx.stroke();
  ctx.restore();
}

export function label(ctx, text, x, y, opts = {}) {
  const {
    size = 10,
    color = PAL.creamDim,
    weight = 700,
    align = 'left',
    family = FONT.hud,
    spacing = 0,
  } = opts;
  ctx.save();
  ctx.font = font(size, weight, family);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function bar(ctx, x, y, w, h, frac, color, back = 'rgba(242,231,205,0.14)') {
  ctx.save();
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = back;
  ctx.fill();
  const fw = clamp(frac, 0, 1) * w;
  if (fw > 1) {
    rr(ctx, x, y, fw, h, h / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

// Health-style colour ramp shared by fuel and damage readouts.
export function rampColor(frac) {
  if (frac > 0.55) return PAL.green;
  if (frac > 0.3) return PAL.amber;
  return PAL.red;
}

// Deterministic value noise for strata lines and scrub placement. Pure
// function of its inputs, so the canyon looks identical on every frame.
export function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function easeOut(t) {
  return 1 - Math.pow(1 - t, 3);
}
