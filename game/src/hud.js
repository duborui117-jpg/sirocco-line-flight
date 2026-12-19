// SIROCCO LINE — the cockpit furniture.
//
// Dense on purpose, like the real mail-plane panels it imitates: a heading
// tape and clock across the top, mission and damage down the left, wind and
// the divert decision down the right, six round gauges and the quadrant
// along the bottom, a route chart, and the radio log. Every value is read
// live from the simulation state.

import {
  PAL, LAYOUT, W, H, clamp, font, label, panel, bar, rr,
  fmtTime, fmtClock, fmtNum, pad3, rampColor, wrapAngle, easeOut,
} from './config.js';
import { PARTS, crosswind, headwind } from './world.js';
import { CONTROLS_LINE } from './input.js';

export function drawHud(ctx, G, now) {
  drawTopBar(ctx, G, now);
  drawLeftPanel(ctx, G, now);
  drawRightPanel(ctx, G, now);
  drawConsole(ctx, G, now);
  drawBanner(ctx, G, now);
  drawWarnings(ctx, G, now);
}

function drawTopBar(ctx, G, now) {
  const p = G.plane;
  ctx.save();
  ctx.fillStyle = PAL.panel;
  ctx.fillRect(0, 0, W, LAYOUT.topBar);
  ctx.fillStyle = PAL.copper;
  ctx.fillRect(0, LAYOUT.topBar - 2, W, 2);

  // Left: sortie identity.
  label(ctx, `SORTIE ${G.sortie.n}/24 · ${G.sortie.chapter.toUpperCase()}`, 12, 18, { size: 10, color: PAL.copperBright });
  label(ctx, `${G.sortie.from} → ${G.sortie.to}`, 12, 36, { size: 14, color: PAL.cream, weight: 800, spacing: 0.4 });

  // Centre: heading tape with course bug.
  const tapeX = 470;
  const tapeW = 340;
  panel(ctx, tapeX, 5, tapeW, 36, 'rgba(36,49,63,0.95)');
  ctx.save();
  ctx.beginPath();
  ctx.rect(tapeX + 4, 7, tapeW - 8, 32);
  ctx.clip();
  const pxPerDeg = 3.4;
  for (let hd = Math.ceil((p.heading - 62) / 5) * 5; hd <= p.heading + 62; hd += 5) {
    const heading = wrapAngle(hd);
    const d = hd - p.heading;
    const x = tapeX + tapeW / 2 + d * pxPerDeg;
    const major = ((hd % 30) + 30) % 30 === 0;
    ctx.strokeStyle = major ? PAL.cream : 'rgba(203,189,157,0.6)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, 30);
    ctx.lineTo(x, major ? 18 : 24);
    ctx.stroke();
    if (major) {
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      label(ctx, names[heading] ?? pad3(heading), x, 15,
        { size: 10, color: PAL.cream, align: 'center', weight: 800 });
    }
  }
  // Course bug.
  let bugDelta = wrapAngle(G.course - p.heading);
  if (bugDelta > 180) bugDelta -= 360;
  const bugX = tapeX + tapeW / 2 + clamp(bugDelta, -58, 58) * pxPerDeg;
  ctx.fillStyle = PAL.copperBright;
  ctx.beginPath();
  ctx.moveTo(bugX, 33);
  ctx.lineTo(bugX - 6, 41);
  ctx.lineTo(bugX + 6, 41);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Centre caret and digital heading.
  ctx.fillStyle = PAL.cream;
  ctx.beginPath();
  ctx.moveTo(tapeX + tapeW / 2 - 7, 5);
  ctx.lineTo(tapeX + tapeW / 2 + 7, 5);
  ctx.lineTo(tapeX + tapeW / 2, 14);
  ctx.closePath();
  ctx.fill();
  label(ctx, `${pad3(p.heading)}°`, tapeX + tapeW / 2, 39,
    { size: 13, color: PAL.cream, align: 'center', weight: 800 });

  // Right of tape: clock, front ETA, score.
  const etaDanger = G.frontEta < 60;
  label(ctx, 'ELAPSED', 838, 17, { size: 9, color: PAL.creamDim });
  label(ctx, fmtClock(G.time), 838, 37, { size: 19, color: PAL.cream, weight: 800, family: undefined });
  label(ctx, 'FRONT ETA', 922, 17, { size: 9, color: etaDanger ? '#e08a76' : PAL.creamDim });
  const etaPulse = etaDanger && Math.sin(now * 6) > 0;
  label(ctx, fmtTime(G.frontEta), 922, 37,
    { size: 19, color: etaPulse ? '#e08a76' : PAL.amber, weight: 800 });
  label(ctx, `SCORE ×${G.multiplier.toFixed(2).replace(/0$/, '')}`, 1012, 17, { size: 9, color: PAL.creamDim });
  label(ctx, fmtNum(G.score), 1012, 37, { size: 19, color: PAL.cream, weight: 800 });
  label(ctx, 'BANK', 1130, 17, { size: 9, color: PAL.creamDim });
  label(ctx, `${fmtNum(G.campaign.bank)} CR`, 1130, 37, { size: 15, color: PAL.sand, weight: 800 });
  ctx.restore();
}

function drawLeftPanel(ctx, G, now) {
  const x = 0;
  const y = LAYOUT.topBar;
  const w = LAYOUT.leftPanel;
  const h = H - y - LAYOUT.console;
  ctx.save();
  ctx.fillStyle = PAL.panel;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = PAL.panelEdge;
  ctx.fillRect(x + w - 1, y, 1, h);

  let cy = y + 22;
  label(ctx, 'THE RUN', 12, cy, { size: 10, color: PAL.copperBright });
  label(ctx, G.sortie.title.toUpperCase(), 12, cy + 19, { size: 11.5, color: PAL.cream, weight: 800, spacing: 0.2 });
  label(ctx, `${G.sortie.cargo} · ${G.spec.mail} kg mail`, 12, cy + 36, { size: 11, color: PAL.creamDim });
  label(ctx, `${G.spec.name} ${G.spec.reg} · ${G.front.name}`, 12, cy + 51, { size: 11, color: PAL.creamDim });
  cy += 66;

  // Mission checklist, ticked by the simulation.
  ctx.strokeStyle = PAL.panelLine;
  ctx.beginPath();
  ctx.moveTo(12, cy);
  ctx.lineTo(w - 12, cy);
  ctx.stroke();
  cy += 18;
  for (const task of G.tasks) {
    ctx.strokeStyle = task.done ? PAL.green : PAL.creamDim;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(12, cy - 10, 12, 12);
    if (task.done) {
      ctx.strokeStyle = PAL.green;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(14, cy - 4);
      ctx.lineTo(17.5, cy - 0.5);
      ctx.lineTo(23, cy - 9);
      ctx.stroke();
    }
    label(ctx, task.label, 31, cy + 1,
      { size: 11.5, color: task.done ? PAL.creamDim : PAL.cream, weight: task.done ? 600 : 700, spacing: 0.2 });
    cy += 21;
  }
  cy += 4;

  // Gate tally.
  ctx.strokeStyle = PAL.panelLine;
  ctx.beginPath();
  ctx.moveTo(12, cy);
  ctx.lineTo(w - 12, cy);
  ctx.stroke();
  cy += 19;
  label(ctx, 'GATES', 12, cy, { size: 10, color: PAL.copperBright });
  label(ctx, `${G.clean + G.clipped}/${G.gates.length}`, w - 12, cy,
    { size: 13, color: PAL.cream, align: 'right', weight: 800 });
  cy += 8;
  // One pip per gate, coloured by outcome.
  const pipW = Math.min(15, (w - 24) / Math.max(G.gates.length, 1) - 3);
  G.gates.forEach((gate, i) => {
    const px = 12 + i * (pipW + 3);
    ctx.fillStyle = gate.state === 'clean' ? PAL.green
      : gate.state === 'clipped' ? PAL.amber
        : gate.state === 'missed' ? PAL.red
          : i === G.gateIdx ? PAL.copperBright : 'rgba(242,231,205,0.22)';
    rr(ctx, px, cy, pipW, 9, 3);
    ctx.fill();
  });
  cy += 24;
  label(ctx, `CLEAN ${G.clean} · CLIP ${G.clipped} · MISS ${G.missed}`, 12, cy, { size: 10, color: PAL.creamDim });
  label(ctx, G.combo > 1 ? `×${G.combo}` : '', w - 12, cy,
    { size: 10.5, color: PAL.copperBright, align: 'right', weight: 800 });
  cy += 14;

  // Fuel with bingo marker.
  ctx.strokeStyle = PAL.panelLine;
  ctx.beginPath();
  ctx.moveTo(12, cy);
  ctx.lineTo(w - 12, cy);
  ctx.stroke();
  cy += 19;
  const fuelFrac = G.fuel / G.spec.tank;
  label(ctx, 'FUEL', 12, cy, { size: 10, color: PAL.copperBright });
  label(ctx, `${Math.round(G.fuel)} / ${G.spec.tank} L`, w - 12, cy,
    { size: 12, color: fuelFrac < 0.18 ? '#e08a76' : PAL.cream, align: 'right', weight: 800 });
  cy += 7;
  bar(ctx, 12, cy, w - 24, 11, fuelFrac, rampColor(fuelFrac));
  const bingoX = 12 + (w - 24) * 0.18;
  ctx.fillStyle = PAL.red;
  ctx.fillRect(bingoX, cy - 3, 2, 17);
  label(ctx, 'BINGO', bingoX + 4, cy + 22, { size: 8.5, color: '#e08a76' });
  const burnRate = G.spec.burn * (0.35 + G.plane.throttle * 1.25) * 10;
  const endurance = burnRate > 0 ? G.fuel / burnRate : 0;
  label(ctx, `ENDURANCE ${fmtTime(endurance)}`, w - 12, cy + 22,
    { size: 9.5, color: PAL.creamDim, align: 'right' });
  cy += 34;

  // Damage by part.
  ctx.strokeStyle = PAL.panelLine;
  ctx.beginPath();
  ctx.moveTo(12, cy);
  ctx.lineTo(w - 12, cy);
  ctx.stroke();
  cy += 19;
  label(ctx, 'AIRFRAME', 12, cy, { size: 10, color: PAL.copperBright });
  const worst = Math.min(...PARTS.map((part) => G.damage[part.key]));
  label(ctx, worst > 85 ? 'SOUND' : worst > 55 ? 'HURT' : 'CRITICAL', w - 12, cy,
    { size: 10.5, color: rampColor(worst / 100), align: 'right', weight: 800 });
  cy += 8;
  for (const part of PARTS) {
    const v = G.damage[part.key];
    label(ctx, part.label, 12, cy + 10, { size: 10, color: PAL.creamDim });
    bar(ctx, 74, cy + 2, 92, 8, v / 100, rampColor(v / 100));
    label(ctx, `${Math.round(v)}%`, w - 12, cy + 10,
      { size: 10.5, color: PAL.cream, align: 'right', weight: 700 });
    cy += 17;
  }
  ctx.restore();
}

function drawRightPanel(ctx, G, now) {
  const w = LAYOUT.rightPanel;
  const x = W - w;
  const y = LAYOUT.topBar;
  const h = H - y - LAYOUT.console;
  const p = G.plane;
  ctx.save();
  ctx.fillStyle = PAL.panel;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = PAL.panelEdge;
  ctx.fillRect(x, y, 1, h);

  let cy = y + 22;
  // Wind block with a little compass rose.
  label(ctx, 'WIND', x + 14, cy, { size: 10, color: PAL.copperBright });
  label(ctx, `${pad3(G.wind.dir)}° / ${Math.round(G.wind.kt + G.wind.gust)} KT`, x + w - 14, cy,
    { size: 13, color: PAL.cream, align: 'right', weight: 800 });
  cy += 10;
  drawWindRose(ctx, G, x + 44, cy + 34, 32);
  const xw = crosswind(G);
  const hw = headwind(G);
  label(ctx, `X-WIND ${Math.abs(Math.round(xw))} KT ${xw >= 0 ? '→ R' : '← L'}`, x + 90, cy + 22,
    { size: 11.5, color: Math.abs(xw) > 9 ? PAL.amber : PAL.cream, weight: 800 });
  label(ctx, hw >= 0 ? `HEAD ${Math.round(hw)} KT` : `TAIL ${Math.round(-hw)} KT`, x + 92, cy + 40,
    { size: 11.5, color: PAL.creamDim });
  label(ctx, `GUST ±${Math.round(G.front.gust)} KT`, x + 92, cy + 57, { size: 11.5, color: PAL.creamDim });
  cy += 82;

  // Altitude and speed, big.
  ctx.strokeStyle = PAL.panelLine;
  ctx.beginPath();
  ctx.moveTo(x + 14, cy);
  ctx.lineTo(x + w - 14, cy);
  ctx.stroke();
  cy += 16;
  label(ctx, 'ALTITUDE FT', x + 14, cy, { size: 9.5, color: PAL.creamDim });
  label(ctx, 'AIRSPEED KT', x + w - 14, cy, { size: 9.5, color: PAL.creamDim, align: 'right' });
  cy += 30;
  label(ctx, fmtNum(p.alt), x + 14, cy, { size: 30, color: PAL.cream, weight: 800 });
  const stall = p.speed < G.spec.stall - p.flaps * 4 + 6;
  label(ctx, `${Math.round(p.speed)}`, x + w - 14, cy,
    { size: 30, color: stall ? '#e08a76' : PAL.cream, align: 'right', weight: 800 });
  cy += 18;
  label(ctx, `${p.vs >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(p.vs))} FPM`, x + 14, cy,
    { size: 11.5, color: p.vs < -600 ? PAL.amber : PAL.creamDim, weight: 700 });
  label(ctx, `STALL ${G.spec.stall - p.flaps * 4} KT`, x + w - 14, cy,
    { size: 11.5, color: stall ? '#e08a76' : PAL.creamDim, align: 'right', weight: 700 });
  cy += 12;

  // The divert decision, or the front/airport status when no decision pends.
  if (G.choice.active) {
    drawChoiceCard(ctx, G, x + 10, cy + 6, w - 20, now);
    cy += 196;
  } else {
    cy += 8;
    drawFrontCard(ctx, G, x + 10, cy, w - 20, now);
    cy += 128;
  }

  // Route chart.
  drawChart(ctx, G, x + 10, cy + 4, w - 20, 132, now);
  ctx.restore();
}

function drawWindRose(ctx, G, cx, cy, r) {
  ctx.save();
  ctx.strokeStyle = PAL.panelEdge;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = PAL.panelLine;
  ctx.stroke();
  for (let d = 0; d < 360; d += 45) {
    const a = ((d - 90) * Math.PI) / 180;
    ctx.strokeStyle = 'rgba(203,189,157,0.55)';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
  }
  label(ctx, 'N', cx, cy - r - 3, { size: 9, color: PAL.creamDim, align: 'center', weight: 800 });
  // Course arrow (cream) and wind arrow (copper, pointing where it blows to).
  const courseA = ((G.course - 90) * Math.PI) / 180;
  ctx.strokeStyle = PAL.cream;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(courseA) * (r - 8), cy + Math.sin(courseA) * (r - 8));
  ctx.stroke();
  const windA = ((G.wind.dir + 180 - 90) * Math.PI) / 180;
  ctx.strokeStyle = PAL.copperBright;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(windA) * (r - 4), cy - Math.sin(windA) * (r - 4));
  ctx.lineTo(cx + Math.cos(windA) * (r - 12), cy + Math.sin(windA) * (r - 12));
  ctx.stroke();
  ctx.fillStyle = PAL.copperBright;
  ctx.beginPath();
  const tipX = cx + Math.cos(windA) * (r - 6);
  const tipY = cy + Math.sin(windA) * (r - 6);
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX - Math.cos(windA - 0.42) * 9, tipY - Math.sin(windA - 0.42) * 9);
  ctx.lineTo(tipX - Math.cos(windA + 0.42) * 9, tipY - Math.sin(windA + 0.42) * 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PAL.cream;
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawChoiceCard(ctx, G, x, y, w, now) {
  const pulse = 0.5 + Math.sin(now * 4.4) * 0.5;
  ctx.save();
  panel(ctx, x, y, w, 188, 'rgba(58,42,32,0.96)');
  ctx.strokeStyle = `rgba(224,154,95,${0.55 + pulse * 0.45})`;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, 188, 8);
  ctx.stroke();
  label(ctx, '⚠ THE WALL IS CLOSING', x + 12, y + 22, { size: 12, color: PAL.amber, weight: 800 });
  label(ctx, `${G.front.name} is closing in.`, x + 12, y + 40, { size: 11.5, color: PAL.cream });
  label(ctx, `ETA ${fmtTime(G.frontEta)} · your call, ${G.spec.reg}.`, x + 12, y + 56, { size: 11.5, color: PAL.cream });

  const rows = [
    {
      key: '1', title: 'DIVERT — NEAR FIELD',
      lines: ['One ring left, calm air', '×0.65 pts · ETA +0:50'],
      color: PAL.sage,
    },
    {
      key: '2', title: 'PRESS ON — FULL LINE',
      lines: ['+3 bonus gates, wind up', '×1.6 pts · ETA −0:18'],
      color: PAL.copperBright,
    },
  ];
  rows.forEach((row, i) => {
    const ry = y + 68 + i * 58;
    ctx.fillStyle = 'rgba(242,231,205,0.08)';
    rr(ctx, x + 8, ry, w - 16, 52, 6);
    ctx.fill();
    ctx.fillStyle = row.color;
    rr(ctx, x + 14, ry + 8, 30, 36, 5);
    ctx.fill();
    label(ctx, row.key, x + 29, ry + 34, { size: 20, color: PAL.ink, align: 'center', weight: 800 });
    label(ctx, row.title, x + 54, ry + 21, { size: 12, color: PAL.cream, weight: 800, spacing: 0.2 });
    label(ctx, row.lines[0], x + 54, ry + 36, { size: 10.5, color: PAL.creamDim });
    label(ctx, row.lines[1], x + 54, ry + 48, { size: 10.5, color: row.color });
  });
  ctx.restore();
}

function drawFrontCard(ctx, G, x, y, w, now) {
  ctx.save();
  panel(ctx, x, y, w, 120, 'rgba(36,49,63,0.95)');
  label(ctx, 'DUST FRONT', x + 12, y + 20, { size: 10, color: PAL.copperBright });
  label(ctx, G.front.name.toUpperCase(), x + w - 12, y + 20,
    { size: 10, color: PAL.cream, align: 'right', weight: 800 });
  const closeness = clamp(1 - G.frontEta / G.frontEta0, 0, 1);
  // Wall approach bar: amber fill eating toward the strip marker.
  bar(ctx, x + 12, y + 30, w - 24, 12, closeness, closeness > 0.75 ? PAL.red : PAL.amber);
  ctx.fillStyle = PAL.cream;
  ctx.fillRect(x + w - 14, y + 26, 2, 20);
  label(ctx, 'WALL', x + 12, y + 56, { size: 9, color: PAL.creamDim });
  label(ctx, `${G.sortie.to.toUpperCase()} STRIP`, x + w - 12, y + 56,
    { size: 9, color: PAL.creamDim, align: 'right' });
  label(ctx, G.choice.made === 'divert' ? 'DIVERTED — NEAR FIELD'
    : G.choice.made === 'press' ? 'PRESSING ON ×1.6'
      : G.phase === 'final' ? 'ON FINAL — LAND HER'
        : 'DECISION AT MID-ROUTE', x + 12, y + 76,
  { size: 11.5, color: PAL.cream, weight: 800 });
  const next = G.gates[G.gateIdx];
  label(ctx, G.phase === 'final'
    ? `THRESHOLD ${Math.max(0, Math.round(G.landingDist))} M · PAPI LEFT`
    : next ? `NEXT GATE ${next.n} · ${Math.max(0, Math.round(next.z))} M · ${next.alt} FT`
      : 'GATE LINE COMPLETE', x + 12, y + 94, { size: 11, color: PAL.creamDim });
  label(ctx, `PAR ${fmtTime(G.sortie.par)} · REWARD ${G.sortie.reward} CR`, x + 12, y + 110,
    { size: 10.5, color: PAL.sand });
  ctx.restore();
}

// Route chart: the gate line as a dotted path, the wall as an amber front
// sweeping in from the left, oasis fields as dots, the plane as a dart.
function drawChart(ctx, G, x, y, w, h, now) {
  ctx.save();
  panel(ctx, x, y, w, h, 'rgba(31,44,54,0.96)');
  label(ctx, 'ROUTE CHART', x + 10, y + 17, { size: 9.5, color: PAL.copperBright });
  label(ctx, `ETA ${fmtTime(G.frontEta)}`, x + w - 10, y + 17,
    { size: 9.5, color: PAL.amber, align: 'right', weight: 800 });
  const mapX = x + 12;
  const mapY = y + 26;
  const mapW = w - 24;
  const mapH = h - 40;
  ctx.save();
  ctx.beginPath();
  ctx.rect(mapX, mapY, mapW, mapH);
  ctx.clip();
  ctx.fillStyle = '#c9a86e';
  ctx.fillRect(mapX, mapY, mapW, mapH);
  // Contour-ish canyon shading.
  for (let i = 0; i < 7; i++) {
    ctx.strokeStyle = `rgba(125,79,53,${0.16 + i * 0.03})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let px = 0; px <= mapW; px += 12) {
      const py = mapY + mapH * (0.5 + Math.sin(px / 34 + i * 1.4) * 0.16) + (i - 3) * 13;
      if (px === 0) ctx.moveTo(mapX + px, py);
      else ctx.lineTo(mapX + px, py);
    }
    ctx.stroke();
  }
  // River.
  ctx.strokeStyle = 'rgba(95,143,138,0.9)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  for (let px = 0; px <= mapW; px += 8) {
    const py = mapY + mapH * 0.56 + Math.sin(px / 26) * 11;
    if (px === 0) ctx.moveTo(mapX + px, py);
    else ctx.lineTo(mapX + px, py);
  }
  ctx.stroke();
  // Progress along the route: gates done over gates total, then final.
  const total = Math.max(G.gates.length, 1);
  const progress = G.phase === 'final' || G.phase === 'rollout'
    ? 0.88 + clamp(1 - G.landingDist / 1500, 0, 1) * 0.12
    : clamp(G.gateIdx / total, 0, 1) * 0.86;
  const planeX = mapX + 14 + progress * (mapW - 30);
  const planeY = mapY + mapH * 0.5 + G.plane.lat * 16;
  // Gate dots along the line.
  G.gates.forEach((gate, i) => {
    const gx = mapX + 14 + (i / Math.max(total - 1, 1)) * (mapW - 44) * 0.86 + 8;
    const gy = mapY + mapH * 0.5 + gate.x * 17;
    ctx.fillStyle = gate.state === 'clean' ? PAL.green
      : gate.state === 'missed' ? PAL.red
        : gate.state === 'clipped' ? PAL.amber
          : gate.bonus ? '#7fa05c' : 'rgba(242,231,205,0.9)';
    ctx.beginPath();
    ctx.arc(gx, gy, i === G.gateIdx ? 4.4 : 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(51,70,90,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });
  // Fields.
  for (const [fx, fy, name] of [[0.06, 0.3, ''], [0.5, 0.78, 'NEAR'], [0.95, 0.42, '']]) {
    const px = mapX + fx * mapW;
    const py = mapY + fy * mapH;
    ctx.fillStyle = '#5f8f8a';
    ctx.beginPath();
    ctx.ellipse(px, py, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PAL.cream;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px - 6, py);
    ctx.lineTo(px + 6, py);
    ctx.stroke();
    if (name) label(ctx, name, px, py + 15, { size: 8, color: PAL.ink, align: 'center', weight: 800 });
  }
  // The wall: amber band sweeping from the left toward the plane.
  const closeness = clamp(1 - G.frontEta / G.frontEta0, 0, 1);
  const wallX = mapX + closeness * (planeX - mapX) * 0.92;
  const wallGrad = ctx.createLinearGradient(mapX, 0, wallX + 26, 0);
  wallGrad.addColorStop(0, 'rgba(168,124,72,0.92)');
  wallGrad.addColorStop(1, 'rgba(168,124,72,0)');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(mapX, mapY, wallX - mapX + 26, mapH);
  ctx.strokeStyle = 'rgba(125,79,53,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let py = 0; py <= mapH; py += 8) {
    const px = wallX + Math.sin(py / 9 + now * 2) * 4;
    if (py === 0) ctx.moveTo(px, mapY + py);
    else ctx.lineTo(px, mapY + py);
  }
  ctx.stroke();
  // The plane dart.
  ctx.save();
  ctx.translate(planeX, planeY);
  ctx.rotate((G.plane.bank * Math.PI) / 180 * 0.4);
  ctx.fillStyle = PAL.ink;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-7, -6);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-7, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PAL.cream;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = PAL.panelEdge;
  ctx.strokeRect(mapX, mapY, mapW, mapH);
  ctx.restore();
}

function drawConsole(ctx, G, now) {
  const y = H - LAYOUT.console;
  const p = G.plane;
  ctx.save();
  ctx.fillStyle = PAL.panel;
  ctx.fillRect(0, y, W, LAYOUT.console);
  ctx.fillStyle = PAL.copper;
  ctx.fillRect(0, y, W, 2);

  // Radio log, left of the gauges.
  const radioX = 12;
  const radioW = 336;
  panel(ctx, radioX, y + 10, radioW, 74, 'rgba(36,49,63,0.95)');
  label(ctx, 'RADIO · 122.8', radioX + 10, y + 26, { size: 9, color: PAL.copperBright });
  const lines = G.radio.slice(-3);
  lines.forEach((entry, i) => {
    const ly = y + 42 + i * 15;
    const fresh = i === lines.length - 1;
    label(ctx, entry.who.split(' ·')[0], radioX + 10, ly, { size: 9, color: PAL.sand, weight: 800 });
    label(ctx, truncate(entry.text, 44), radioX + 62, ly,
      { size: 10.5, color: fresh ? PAL.cream : PAL.creamDim, weight: fresh ? 700 : 600, spacing: 0.1 });
  });
  label(ctx, CONTROLS_LINE, 12, y + 106, { size: 10, color: PAL.creamDim, spacing: 0.2 });

  // Six round gauges.
  const gauges = [
    { label: 'AIRSPEED', unit: 'KT', value: p.speed, min: 0, max: 180, fmt: (v) => `${Math.round(v)}` },
    { label: 'ALTITUDE', unit: 'FT', value: p.alt, min: 0, max: 1000, fmt: (v) => `${Math.round(v)}` },
    { label: 'HEADING', unit: 'DEG', value: p.heading, min: 0, max: 360, fmt: (v) => pad3(v) },
    { label: 'VERT SPEED', unit: 'FPM', value: p.vs, min: -1500, max: 1500, fmt: (v) => `${v >= 0 ? '+' : ''}${Math.round(v)}` },
    { label: 'BANK', unit: 'DEG', value: p.bank, min: -50, max: 50, fmt: (v) => `${Math.round(v)}°` },
    { label: 'FUEL', unit: 'LITRES', value: G.fuel, min: 0, max: G.spec.tank, fmt: (v) => `${Math.round(v)}` },
  ];
  const startX = 398;
  const step = 96;
  gauges.forEach((gauge, i) => {
    drawGauge(ctx, startX + i * step, y + 50, 41, gauge, G);
  });

  // Quadrant: throttle, flaps, gear, lamps.
  const qx = startX + 6 * step + 6;
  panel(ctx, qx, y + 10, W - qx - 12, 74, 'rgba(36,49,63,0.95)');
  label(ctx, 'THROTTLE', qx + 12, y + 27, { size: 9, color: PAL.copperBright });
  label(ctx, `${Math.round(p.throttle * 100)}%`, qx + 96, y + 27,
    { size: 12, color: PAL.cream, weight: 800 });
  // Throttle lever track.
  const trackX = qx + 16;
  const trackY = y + 38;
  const trackW = 78;
  ctx.fillStyle = 'rgba(242,231,205,0.14)';
  rr(ctx, trackX, trackY, trackW, 10, 5);
  ctx.fill();
  ctx.fillStyle = PAL.copper;
  rr(ctx, trackX, trackY, trackW * p.throttle, 10, 5);
  ctx.fill();
  ctx.fillStyle = PAL.cream;
  ctx.beginPath();
  ctx.arc(trackX + trackW * p.throttle, trackY + 5, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PAL.inkSoft;
  ctx.stroke();
  label(ctx, 'IDLE', trackX, trackY + 26, { size: 8, color: PAL.creamDim });
  label(ctx, 'FULL', trackX + trackW, trackY + 26, { size: 8, color: PAL.creamDim, align: 'right' });

  const lamps = [
    { label: 'FLAPS', value: ['UP', 'T/O', 'LAND'][p.flaps], on: p.flaps > 0, color: PAL.amber },
    { label: 'GEAR', value: p.gear ? 'DOWN' : 'UP', on: p.gear, color: PAL.green },
    { label: 'LAMPS', value: p.lamps ? 'ON' : 'OFF', on: p.lamps, color: PAL.sand },
    { label: 'BRAKE', value: p.brake ? 'ON' : '—', on: p.brake, color: PAL.red },
  ];
  lamps.forEach((lamp, i) => {
    const lx = qx + 100 + i * 47;
    ctx.fillStyle = lamp.on ? lamp.color : 'rgba(242,231,205,0.12)';
    ctx.beginPath();
    ctx.arc(lx + 14, y + 30, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PAL.panelEdge;
    ctx.stroke();
    label(ctx, lamp.label, lx + 14, y + 54, { size: 8.5, color: PAL.creamDim, align: 'center' });
    label(ctx, lamp.value, lx + 14, y + 68,
      { size: 10.5, color: lamp.on ? PAL.cream : PAL.creamDim, align: 'center', weight: 800 });
  });
  label(ctx, 'H HANGAR · B FEATS · P PAUSE', qx + 12, y + 106, { size: 10, color: PAL.creamDim });
  ctx.restore();
}

function truncate(text, n) {
  return text.length > n ? `${text.slice(0, n - 1)}…` : text;
}

function drawGauge(ctx, cx, cy, r, gauge, G) {
  ctx.save();
  // Brass bezel and slate face.
  const bezel = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.2, cx, cy, r);
  bezel.addColorStop(0, '#a8845c');
  bezel.addColorStop(1, '#6a5138');
  ctx.fillStyle = bezel;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PAL.gaugeFace;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,231,205,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, 0, Math.PI * 2);
  ctx.stroke();

  const frac = clamp((gauge.value - gauge.min) / (gauge.max - gauge.min), 0, 1);
  const startA = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  // Coloured arc for the dangerous end of speed and fuel.
  if (gauge.label === 'AIRSPEED') {
    const stallFrac = (G.spec.stall - G.plane.flaps * 4) / gauge.max;
    ctx.strokeStyle = PAL.red;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 11, startA, startA + sweep * stallFrac);
    ctx.stroke();
    ctx.strokeStyle = PAL.green;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 11, startA + sweep * stallFrac, startA + sweep * (115 / gauge.max));
    ctx.stroke();
  }
  if (gauge.label === 'FUEL') {
    ctx.strokeStyle = PAL.red;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 11, startA, startA + sweep * 0.18);
    ctx.stroke();
  }
  // Ticks.
  for (let i = 0; i <= 10; i++) {
    const a = startA + (i / 10) * sweep;
    const major = i % 5 === 0;
    ctx.strokeStyle = major ? PAL.cream : 'rgba(203,189,157,0.65)';
    ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14));
    ctx.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
    ctx.stroke();
  }
  // Needle.
  const needleA = startA + frac * sweep;
  ctx.strokeStyle = PAL.copperBright;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(needleA) * 8, cy - Math.sin(needleA) * 8);
  ctx.lineTo(cx + Math.cos(needleA) * (r - 15), cy + Math.sin(needleA) * (r - 15));
  ctx.stroke();
  ctx.fillStyle = PAL.cream;
  ctx.beginPath();
  ctx.arc(cx, cy, 4.4, 0, Math.PI * 2);
  ctx.fill();
  // Digital value and caption.
  label(ctx, gauge.fmt(gauge.value), cx, cy + r * 0.46,
    { size: 13, color: PAL.cream, align: 'center', weight: 800 });
  label(ctx, gauge.label, cx, cy + r - 7,
    { size: 8, color: PAL.creamDim, align: 'center', weight: 800 });
  label(ctx, gauge.unit, cx, cy - r * 0.42,
    { size: 7.5, color: 'rgba(203,189,157,0.8)', align: 'center' });
  ctx.restore();
}

const BANNER_TONES = {
  copper: '#e09a5f',
  amber: '#d99a3d',
  red: '#d9765f',
  sage: '#a8bf8a',
};

function drawBanner(ctx, G, now) {
  if (!G.banner) return;
  const b = G.banner;
  const inT = clamp(b.t / 0.28, 0, 1);
  const outT = clamp((b.hold - b.t) / 0.4, 0, 1);
  const alpha = Math.min(inT, outT);
  const scale = 0.92 + easeOut(inT) * 0.08;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(W / 2, 168);
  ctx.scale(scale, scale);
  ctx.font = font(44, 800, '"Georgia", serif');
  const textW = ctx.measureText(b.text).width;
  const w = Math.max(textW + 64, 360);
  panel(ctx, -w / 2, -40, w, b.sub ? 84 : 64, 'rgba(29,39,51,0.88)');
  ctx.fillStyle = BANNER_TONES[b.tone] ?? PAL.copperBright;
  ctx.fillRect(-w / 2, -40, w, 4);
  ctx.fillRect(-w / 2, (b.sub ? 40 : 20), w, 4);
  ctx.fillStyle = PAL.cream;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.text, 0, b.sub ? -12 : -8);
  if (b.sub) {
    label(ctx, b.sub, 0, 26, { size: 13, color: BANNER_TONES[b.tone] ?? PAL.sand, align: 'center', weight: 800, spacing: 1.2 });
  }
  ctx.restore();
}

function drawWarnings(ctx, G, now) {
  const p = G.plane;
  const warnings = [];
  if (p.stalled && !G.finished) warnings.push({ text: '⚠ STALL — NOSE DOWN, POWER UP', color: '#e08a76' });
  else if (G.fuel / G.spec.tank < 0.12 && !G.finished) warnings.push({ text: '⚠ FUEL CRITICAL', color: '#e08a76' });
  else if (G.frontEta < 45 && !G.finished) warnings.push({ text: '⚠ WALL ON THE STRIP — LAND NOW', color: PAL.amber });
  else if (G.phase === 'final' && !p.gear) warnings.push({ text: 'GEAR UP — PRESS G', color: PAL.amber });
  if (!warnings.length) return;
  const w = warnings[0];
  const blink = Math.sin(now * 7) > -0.35;
  if (!blink) return;
  ctx.save();
  ctx.font = font(17, 800);
  const tw = ctx.measureText(w.text).width + 44;
  panel(ctx, W / 2 - tw / 2, 222, tw, 34, 'rgba(74,36,30,0.92)');
  label(ctx, w.text, W / 2, 245, { size: 16, color: w.color, align: 'center', weight: 800, spacing: 0.6 });
  ctx.restore();
}
