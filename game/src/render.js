// SIROCCO LINE — the canyon, drawn.
//
// A chase-camera pseudo-3D scene: layered mesas and canyon walls with rock
// strata, a banded sand floor with a winding oasis river and the dotted
// post route, then every object the simulation tracks — pillars, palms,
// adobe houses, windmills, gate rings, bird flocks, dust devils — sorted
// far to near. The aeroplane is drawn last, big and banked, with its
// registration on the wing. All canvas, no images.

import { PAL, LAYOUT, clamp, lerp, hash1, font } from './config.js';

const SX = LAYOUT.sceneX;
const SW = LAYOUT.sceneW;
const SY = LAYOUT.sceneY;
const SH = LAYOUT.sceneH;
export const CX = SX + SW / 2;
export const HORIZON = LAYOUT.horizon;

// Project a world point (lateral units, feet, metres ahead) to the screen.
// The camera rides just behind and above the aeroplane.
export function project(G, x, alt, z) {
  const s = 520 / (Math.max(z, -60) + 185);
  return {
    x: CX + (x - G.plane.lat * 0.82) * 305 * s,
    y: HORIZON + (G.plane.alt - alt) * 0.58 * s + G.plane.pitchVis * 14 * s,
    s,
  };
}

export function drawScene(ctx, G, now) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(SX, SY, SW, SH);
  ctx.clip();
  drawSky(ctx, G, now);
  drawMesas(ctx, G);
  drawFloor(ctx, G);
  drawWalls(ctx, G);
  drawObjects(ctx, G, now);
  if (G.phase === 'final' || G.phase === 'rollout') drawRunway(ctx, G, now);
  drawBirds(ctx, G, now);
  drawDustWall(ctx, G, now);
  drawParticles(ctx, G);
  drawPlane(ctx, G, now);
  drawGrit(ctx, G);
  ctx.restore();
}

function drawSky(ctx, G, now) {
  const grad = ctx.createLinearGradient(0, SY, 0, HORIZON + 60);
  grad.addColorStop(0, PAL.skyTop);
  grad.addColorStop(0.55, PAL.skyMid);
  grad.addColorStop(1, PAL.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(SX, SY, SW, SH);

  // Low sun, hazed by dust, upper right of the route.
  const sunX = CX + 265 - G.plane.lat * 22;
  const sunY = SY + 74;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  halo.addColorStop(0, 'rgba(250,232,190,0.95)');
  halo.addColorStop(0.25, 'rgba(244,214,160,0.55)');
  halo.addColorStop(1, 'rgba(244,214,160,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 27, 0, Math.PI * 2);
  ctx.fillStyle = '#f7e3b2';
  ctx.fill();

  // Drifting cloud banks: flat-bottomed ellipse clusters at three depths.
  for (let i = 0; i < 7; i++) {
    const depth = 0.35 + (i % 3) * 0.3;
    const drift = ((hash1(i * 7.3) * 1400 + now * (2 + depth * 5) - G.dist * 0.012 * depth) % 1500 + 1500) % 1500;
    const x = SX - 160 + drift;
    const y = SY + 34 + hash1(i * 3.1) * 130;
    const w = 90 + hash1(i * 5.7) * 150 * depth;
    drawCloud(ctx, x, y, w, 0.5 + depth * 0.4);
  }
  // Distant birds, always: the canyon is inhabited.
  ctx.strokeStyle = 'rgba(51,70,90,0.75)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 7; i++) {
    const bx = SX + ((hash1(i * 11.1) * SW + now * 9 * (1 + (i % 3) * 0.4)) % (SW + 80)) - 40;
    const by = SY + 60 + hash1(i * 4.7) * 150 + Math.sin(now * 2 + i) * 4;
    const flap = Math.sin(now * 7 + i * 1.7) * 3.2;
    ctx.beginPath();
    ctx.moveTo(bx - 8, by + flap);
    ctx.quadraticCurveTo(bx - 2, by - 3, bx, by);
    ctx.quadraticCurveTo(bx + 2, by - 3, bx + 8, by + flap);
    ctx.stroke();
  }
}

function drawCloud(ctx, x, y, w, alpha) {
  ctx.save();
  ctx.fillStyle = `rgba(248,240,220,${0.5 * alpha})`;
  const puffs = 5;
  for (let i = 0; i < puffs; i++) {
    const px = x + (i / (puffs - 1) - 0.5) * w;
    const pr = w * (0.16 + 0.1 * Math.sin((i / (puffs - 1)) * Math.PI));
    ctx.beginPath();
    ctx.ellipse(px, y - pr * 0.32, pr, pr * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = `rgba(214,196,166,${0.35 * alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y + w * 0.035, w * 0.52, w * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Far mesas: three silhouette ranges with strata ticks, parallaxed by bank.
function drawMesas(ctx, G) {
  const layers = [
    { base: HORIZON + 6, h: 120, color: '#b08a68', seed: 3 },
    { base: HORIZON + 14, h: 88, color: '#9c7350', seed: 7 },
    { base: HORIZON + 24, h: 58, color: '#8a5f40', seed: 13 },
  ];
  for (const layer of layers) {
    const shift = -G.plane.lat * (14 + layer.seed * 2) - (G.dist * 0.004 * layer.seed) % 90;
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(SX - 20, layer.base);
    for (let x = SX - 20; x <= SX + SW + 20; x += 46) {
      const n = hash1(Math.floor((x - shift) / 46) * 1.7 + layer.seed);
      const top = layer.base - layer.h * (0.58 + n * 0.52);
      ctx.lineTo(x + 14, top);
      ctx.lineTo(x + 40, top + 4);
      ctx.lineTo(x + 46, layer.base - layer.h * 0.3);
    }
    ctx.lineTo(SX + SW + 20, layer.base);
    ctx.closePath();
    ctx.fill();
    // Strata lines scratched across the range.
    ctx.strokeStyle = 'rgba(242,231,205,0.18)';
    ctx.lineWidth = 1.4;
    for (let sLine = 1; sLine <= 3; sLine++) {
      ctx.beginPath();
      for (let x = SX - 20; x <= SX + SW + 20; x += 46) {
        const n = hash1(Math.floor((x - shift) / 46) * 1.7 + layer.seed);
        const top = layer.base - layer.h * (0.58 + n * 0.52);
        const y = top + (layer.base - top) * (sLine / 4);
        if (x === SX - 20) ctx.moveTo(x, y);
        else ctx.lineTo(x + 20, y);
      }
      ctx.stroke();
    }
  }
}

// Canyon floor: perspective bands scrolling under the plane, the oasis
// river winding through, and the dotted post route the gates hang over.
function drawFloor(ctx, G) {
  const bands = 26;
  for (let i = bands - 1; i >= 0; i--) {
    const z0 = i * 115 - (G.dist % 115);
    const z1 = z0 + 115;
    const aL = project(G, -2.6, 0, z0);
    const aR = project(G, 2.6, 0, z0);
    const bL = project(G, -2.6, 0, z1);
    const bR = project(G, 2.6, 0, z1);
    const seg = Math.floor((G.dist + z0) / 115);
    ctx.fillStyle = seg % 2 === 0 ? '#dcb57e' : '#d2a96e';
    ctx.beginPath();
    ctx.moveTo(aL.x, aL.y);
    ctx.lineTo(aR.x, aR.y);
    ctx.lineTo(bR.x, bR.y);
    ctx.lineTo(bL.x, bL.y);
    ctx.closePath();
    ctx.fill();
  }
  // River: a sage-teal ribbon that meanders across the floor.
  ctx.lineCap = 'round';
  for (let i = 30; i >= 0; i--) {
    const z = i * 95 - (G.dist % 95);
    const rx = Math.sin((G.dist + z) / 620) * 0.85;
    const p0 = project(G, rx, 0, z);
    const p1 = project(G, Math.sin((G.dist + z + 95) / 620) * 0.85, 0, z + 95);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(127,168,158,0.7)' : 'rgba(95,143,138,0.7)';
    ctx.lineWidth = Math.max(1.5, 30 * p0.s);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  // Post route: cream dashes down the middle, the line the gates mark.
  for (let i = 22; i >= 0; i--) {
    const z = i * 130 - (G.dist % 130);
    const p = project(G, 0, 0, z);
    ctx.fillStyle = 'rgba(242,231,205,0.55)';
    const w = Math.max(2, 26 * p.s);
    const h = Math.max(1.5, 9 * p.s);
    ctx.fillRect(p.x - w / 2, p.y - h / 2, w, h);
  }
  // Scrub speckle so the floor is never a flat wash.
  for (let i = 0; i < 130; i++) {
    const z = ((hash1(i * 3.7) * 2600 - G.dist) % 2600 + 2600) % 2600;
    const x = (hash1(i * 9.1) - 0.5) * 4.6;
    const p = project(G, x, 0, z);
    if (p.y > SY + SH || p.y < HORIZON - 4) continue;
    const r = Math.max(0.8, 7 * p.s);
    ctx.fillStyle = hash1(i) > 0.5 ? 'rgba(125,143,106,0.8)' : 'rgba(169,111,75,0.8)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Canyon walls as perspective strips: ground edge to rim, with strata lines
// and buttress shadows, both sides.
function drawWalls(ctx, G) {
  for (const side of [-1, 1]) {
    const steps = 22;
    const groundPts = [];
    const rimPts = [];
    for (let i = 0; i <= steps; i++) {
      const z = i * 125 - (G.dist % 125);
      const seg = Math.floor((G.dist + z) / 125);
      const inner = side * (1.72 + hash1(seg * 2.3 + side) * 0.34);
      const rimAlt = 520 + hash1(seg * 5.1 + side * 3) * 330;
      groundPts.push(project(G, inner, 0, z));
      rimPts.push(project(G, inner + side * 0.55, rimAlt, z));
    }
    const grad = ctx.createLinearGradient(0, HORIZON - 130, 0, SY + SH);
    grad.addColorStop(0, side < 0 ? '#b57f52' : '#a96f4b');
    grad.addColorStop(1, side < 0 ? '#8a5a3a' : '#7d4f35');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(groundPts[0].x, groundPts[0].y + 60);
    for (const p of groundPts) ctx.lineTo(p.x, p.y);
    for (let i = steps; i >= 0; i--) ctx.lineTo(rimPts[i].x, rimPts[i].y);
    ctx.closePath();
    ctx.fill();
    // Strata: lines interpolated between ground edge and rim.
    for (let f = 0.18; f < 0.95; f += 0.16) {
      ctx.strokeStyle = f % 0.32 < 0.16 ? 'rgba(242,231,205,0.20)' : 'rgba(90,55,32,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const x = lerp(groundPts[i].x, rimPts[i].x, f);
        const y = lerp(groundPts[i].y, rimPts[i].y, f);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Buttress shadows: dark wedges where the wall folds.
    ctx.fillStyle = 'rgba(80,48,28,0.30)';
    for (let i = 1; i < steps; i += 3) {
      ctx.beginPath();
      ctx.moveTo(groundPts[i].x, groundPts[i].y);
      ctx.lineTo(rimPts[i].x, rimPts[i].y);
      ctx.lineTo(groundPts[i + 1].x, groundPts[i + 1].y);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawObjects(ctx, G, now) {
  const items = [];
  for (const obj of G.objects) if (obj.z > -60 && obj.z < 2700) items.push({ z: obj.z, obj });
  for (const gate of G.gates) {
    if (gate.state === 'open' && gate.z > -40 && gate.z < 2700) items.push({ z: gate.z, gate });
  }
  items.sort((a, b) => b.z - a.z);
  for (const item of items) {
    if (item.gate) drawGate(ctx, G, item.gate, now);
    else drawObject(ctx, G, item.obj, now);
  }
}

function shadow(ctx, p, w) {
  ctx.fillStyle = 'rgba(90,58,34,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x + w * 0.18, p.y, w, w * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawObject(ctx, G, obj, now) {
  const p = project(G, obj.x, 0, obj.z);
  if (p.y < HORIZON - 30 || p.y > SY + SH + 90) return;
  const s = p.s * obj.s;
  ctx.save();
  switch (obj.kind) {
    case 'pillar': drawPillar(ctx, p, s, obj); break;
    case 'palm': drawPalm(ctx, p, s, obj, now); break;
    case 'house': drawHouse(ctx, p, s, obj); break;
    case 'oasis': drawOasis(ctx, p, s, obj); break;
    case 'cactus': drawCactus(ctx, p, s, obj); break;
    case 'windmill': drawWindmill(ctx, p, s, obj, now); break;
    case 'tent': drawTent(ctx, p, s, obj); break;
    case 'devil': drawDevil(ctx, p, s, obj, now); break;
    case 'rock': drawRock(ctx, p, s, obj); break;
    default: drawScrub(ctx, p, s, obj);
  }
  ctx.restore();
}

function drawPillar(ctx, p, s, obj) {
  const h = obj.height * 0.58 * s;
  const w = 62 * s;
  shadow(ctx, p, w * 0.85);
  const lean = (hash1(obj.seed) - 0.5) * w * 0.3;
  const grad = ctx.createLinearGradient(p.x - w, 0, p.x + w, 0);
  grad.addColorStop(0, '#8a5a3a');
  grad.addColorStop(0.45, '#c98f5f');
  grad.addColorStop(1, '#7d4f35');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(p.x - w * 0.62, p.y);
  ctx.lineTo(p.x - w * 0.34 + lean, p.y - h * 0.82);
  ctx.lineTo(p.x - w * 0.2 + lean, p.y - h);
  ctx.lineTo(p.x + w * 0.34 + lean, p.y - h * 0.94);
  ctx.lineTo(p.x + w * 0.5, p.y - h * 0.6);
  ctx.lineTo(p.x + w * 0.66, p.y);
  ctx.closePath();
  ctx.fill();
  // Cap rock and strata bands.
  ctx.fillStyle = '#a96f4b';
  ctx.beginPath();
  ctx.ellipse(p.x + lean, p.y - h * 0.97, w * 0.42, h * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,231,205,0.25)';
  ctx.lineWidth = Math.max(1, 3 * s);
  for (let f = 0.22; f < 0.9; f += 0.17) {
    ctx.beginPath();
    ctx.moveTo(p.x - w * (0.58 - f * 0.2), p.y - h * f);
    ctx.lineTo(p.x + w * (0.62 - f * 0.22), p.y - h * f - h * 0.02);
    ctx.stroke();
  }
}

function drawPalm(ctx, p, s, obj, now) {
  const h = 150 * s;
  shadow(ctx, p, 34 * s);
  const sway = Math.sin(now * 1.3 + obj.seed) * 4 * s;
  const bend = (hash1(obj.seed * 1.3) - 0.5) * 36 * s;
  ctx.strokeStyle = '#7a5a3c';
  ctx.lineWidth = Math.max(1.2, 7 * s);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.quadraticCurveTo(p.x + bend * 0.4, p.y - h * 0.6, p.x + bend + sway, p.y - h);
  ctx.stroke();
  // Ring marks up the trunk.
  ctx.strokeStyle = 'rgba(60,40,24,0.5)';
  ctx.lineWidth = Math.max(0.8, 2 * s);
  for (let f = 0.18; f < 0.95; f += 0.16) {
    const tx = p.x + bend * f * f;
    const ty = p.y - h * f;
    ctx.beginPath();
    ctx.moveTo(tx - 4 * s, ty);
    ctx.lineTo(tx + 4 * s, ty - 2 * s);
    ctx.stroke();
  }
  const topX = p.x + bend + sway;
  const topY = p.y - h;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + hash1(obj.seed + i);
    const len = (52 + hash1(obj.seed * 2 + i) * 22) * s;
    const ex = topX + Math.cos(a) * len;
    const ey = topY + Math.sin(a) * len * 0.34 + len * 0.3;
    ctx.strokeStyle = i % 2 ? PAL.palm : PAL.palmDark;
    ctx.lineWidth = Math.max(1, 4.4 * s);
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + Math.cos(a) * len * 0.6, topY - len * 0.24, ex, ey);
    ctx.stroke();
  }
  // Date clusters.
  ctx.fillStyle = '#c47b4a';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(topX + (i - 1) * 9 * s, topY + 10 * s, 5.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHouse(ctx, p, s, obj) {
  const w = 104 * s;
  const h = 62 * s;
  shadow(ctx, p, w * 0.62);
  ctx.fillStyle = hash1(obj.seed) > 0.5 ? '#e3cda3' : '#d9bd8f';
  ctx.fillRect(p.x - w / 2, p.y - h, w, h);
  ctx.fillStyle = '#b98a52';
  ctx.fillRect(p.x - w / 2, p.y - h, w * 0.24, h);
  // Flat roof with beams, a dome on some.
  ctx.fillStyle = '#a96f4b';
  ctx.fillRect(p.x - w * 0.56, p.y - h - 7 * s, w * 1.12, 9 * s);
  ctx.fillStyle = '#7d4f35';
  for (let i = 0; i < 5; i++) ctx.fillRect(p.x - w * 0.5 + i * w * 0.24, p.y - h - 2 * s, 4 * s, 7 * s);
  if (hash1(obj.seed * 3) > 0.55) {
    ctx.fillStyle = '#c98f5f';
    ctx.beginPath();
    ctx.arc(p.x, p.y - h - 6 * s, w * 0.26, Math.PI, 0);
    ctx.fill();
  }
  // Door and lit windows.
  ctx.fillStyle = '#5a3d28';
  ctx.fillRect(p.x - 9 * s, p.y - 34 * s, 18 * s, 34 * s);
  ctx.fillStyle = '#f4d488';
  ctx.fillRect(p.x - w * 0.36, p.y - h * 0.68, 13 * s, 15 * s);
  ctx.fillRect(p.x + w * 0.24, p.y - h * 0.68, 13 * s, 15 * s);
  ctx.strokeStyle = 'rgba(90,58,34,0.6)';
  ctx.lineWidth = Math.max(0.8, 1.6 * s);
  ctx.strokeRect(p.x - w * 0.36, p.y - h * 0.68, 13 * s, 15 * s);
  ctx.strokeRect(p.x + w * 0.24, p.y - h * 0.68, 13 * s, 15 * s);
}

function drawOasis(ctx, p, s, obj) {
  const w = 230 * s;
  ctx.fillStyle = 'rgba(95,143,138,0.9)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w * 0.55, w * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190,220,205,0.75)';
  ctx.beginPath();
  ctx.ellipse(p.x - w * 0.14, p.y - w * 0.03, w * 0.3, w * 0.07, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(93,125,78,0.9)';
  ctx.lineWidth = Math.max(1, 5 * s);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w * 0.58, w * 0.18, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawCactus(ctx, p, s, obj) {
  const h = 86 * s;
  shadow(ctx, p, 20 * s);
  ctx.strokeStyle = '#5d7d4e';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, 15 * s);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x, p.y - h);
  ctx.stroke();
  ctx.lineWidth = Math.max(1.6, 10 * s);
  const side = hash1(obj.seed) > 0.5 ? 1 : -1;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - h * 0.55);
  ctx.lineTo(p.x + side * 26 * s, p.y - h * 0.55);
  ctx.lineTo(p.x + side * 26 * s, p.y - h * 0.82);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - h * 0.4);
  ctx.lineTo(p.x - side * 22 * s, p.y - h * 0.4);
  ctx.lineTo(p.x - side * 22 * s, p.y - h * 0.64);
  ctx.stroke();
  ctx.fillStyle = '#d98a7a';
  ctx.beginPath();
  ctx.arc(p.x, p.y - h - 4 * s, 5 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawWindmill(ctx, p, s, obj, now) {
  const h = 190 * s;
  shadow(ctx, p, 40 * s);
  ctx.strokeStyle = '#6a5138';
  ctx.lineWidth = Math.max(1.2, 5 * s);
  ctx.beginPath();
  ctx.moveTo(p.x - 34 * s, p.y);
  ctx.lineTo(p.x, p.y - h);
  ctx.lineTo(p.x + 34 * s, p.y);
  ctx.moveTo(p.x - 22 * s, p.y - h * 0.45);
  ctx.lineTo(p.x + 22 * s, p.y - h * 0.45);
  ctx.stroke();
  const hubY = p.y - h;
  const rot = now * 1.6 + obj.seed;
  ctx.strokeStyle = 'rgba(90,70,50,0.9)';
  ctx.lineWidth = Math.max(1, 3.4 * s);
  for (let i = 0; i < 8; i++) {
    const a = rot + (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(p.x, hubY);
    ctx.lineTo(p.x + Math.cos(a) * 44 * s, hubY + Math.sin(a) * 44 * s);
    ctx.stroke();
    ctx.fillStyle = 'rgba(227,205,163,0.9)';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * 44 * s, hubY + Math.sin(a) * 44 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7d4f35';
  ctx.beginPath();
  ctx.arc(p.x, hubY, 6 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawTent(ctx, p, s, obj) {
  const w = 92 * s;
  const h = 52 * s;
  shadow(ctx, p, w * 0.55);
  ctx.fillStyle = hash1(obj.seed) > 0.5 ? '#8a4f3d' : '#6a5a44';
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2, p.y);
  ctx.lineTo(p.x, p.y - h);
  ctx.lineTo(p.x + w / 2, p.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(40,28,20,0.85)';
  ctx.beginPath();
  ctx.moveTo(p.x - w * 0.14, p.y);
  ctx.lineTo(p.x, p.y - h * 0.62);
  ctx.lineTo(p.x + w * 0.14, p.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,231,205,0.5)';
  ctx.lineWidth = Math.max(0.8, 2 * s);
  ctx.beginPath();
  ctx.moveTo(p.x - w * 0.3, p.y - h * 0.4);
  ctx.lineTo(p.x + w * 0.3, p.y - h * 0.4);
  ctx.stroke();
}

function drawDevil(ctx, p, s, obj, now) {
  const h = 300 * s;
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const f = i / 6;
    const wob = Math.sin(now * 5 + f * 7 + obj.seed) * 16 * s * f;
    ctx.fillStyle = `rgba(201,158,102,${0.34 - f * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(p.x + wob, p.y - h * f, (16 + f * 52) * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx, p, s, obj) {
  const w = 54 * s;
  shadow(ctx, p, w * 0.7);
  ctx.fillStyle = '#9c7350';
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2, p.y);
  ctx.lineTo(p.x - w * 0.28, p.y - w * 0.5);
  ctx.lineTo(p.x + w * 0.1, p.y - w * 0.68);
  ctx.lineTo(p.x + w * 0.44, p.y - w * 0.34);
  ctx.lineTo(p.x + w / 2, p.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(242,231,205,0.28)';
  ctx.beginPath();
  ctx.moveTo(p.x - w * 0.28, p.y - w * 0.5);
  ctx.lineTo(p.x + w * 0.1, p.y - w * 0.68);
  ctx.lineTo(p.x + w * 0.18, p.y - w * 0.4);
  ctx.closePath();
  ctx.fill();
}

function drawScrub(ctx, p, s, obj) {
  shadow(ctx, p, 26 * s);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    ctx.strokeStyle = i % 2 ? '#7d8f6a' : '#5d7d4e';
    ctx.lineWidth = Math.max(1, 3.4 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(
      p.x + Math.cos(a) * 22 * s, p.y - 20 * s,
      p.x + Math.cos(a) * 34 * s, p.y - (14 + hash1(obj.seed + i) * 18) * s,
    );
    ctx.stroke();
  }
}

// Gate rings: double hoop on slim posts, pennant flags, a number plate.
// The next ring is copper and pulses; queued rings are cream, bonus sage.
function drawGate(ctx, G, gate, now) {
  const p = project(G, gate.x, gate.alt, gate.z);
  const r = gate.r * 305 * p.s;
  if (r < 3) return;
  const isNext = G.gates[G.gateIdx] === gate;
  const ringColor = gate.bonus ? '#7fa05c' : isNext ? PAL.copperBright : 'rgba(242,231,205,0.92)';
  // Posts down to the sand.
  const ground = project(G, gate.x, 0, gate.z);
  ctx.strokeStyle = 'rgba(90,64,42,0.55)';
  ctx.lineWidth = Math.max(1, 3.4 * p.s);
  ctx.beginPath();
  ctx.moveTo(p.x - r * 0.72, p.y + r * 0.7);
  ctx.lineTo(ground.x - r * 0.4, ground.y);
  ctx.moveTo(p.x + r * 0.72, p.y + r * 0.7);
  ctx.lineTo(ground.x + r * 0.4, ground.y);
  ctx.stroke();
  // Soft disc so the hoop reads against bright sand.
  ctx.fillStyle = isNext ? 'rgba(224,154,95,0.13)' : 'rgba(242,231,205,0.07)';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  const pulse = isNext ? 1 + Math.sin(now * 4) * 0.02 : 1;
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = Math.max(2, 11 * p.s);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(51,70,90,0.85)';
  ctx.lineWidth = Math.max(1, 3 * p.s);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.88 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  // Chequer ticks around the hoop.
  ctx.fillStyle = ringColor;
  for (let i = 0; i < 12; i++) {
    if (i % 2) continue;
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
    ctx.rotate(a);
    ctx.fillRect(-2.4 * p.s, -5 * p.s, 4.8 * p.s, 10 * p.s);
    ctx.restore();
  }
  // Pennants on top, snapping in the wind.
  for (const side of [-1, 1]) {
    const fx = p.x + side * r * 0.55;
    const fy = p.y - r * 0.84;
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = Math.max(1, 2.6 * p.s);
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - 30 * p.s);
    ctx.stroke();
    const wave = Math.sin(now * 9 + gate.n) * 4 * p.s;
    ctx.fillStyle = side < 0 ? PAL.copper : PAL.red;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 30 * p.s);
    ctx.lineTo(fx + side * 30 * p.s, fy - 24 * p.s + wave);
    ctx.lineTo(fx, fy - 16 * p.s);
    ctx.closePath();
    ctx.fill();
  }
  // Number plate.
  if (r > 26) {
    ctx.fillStyle = PAL.ink;
    const pw = 34 * p.s + 14;
    const ph = 20 * p.s + 8;
    ctx.beginPath();
    ctx.roundRect(p.x - pw / 2, p.y - r - ph - 4, pw, ph, 4);
    ctx.fill();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = PAL.cream;
    ctx.font = font(Math.max(11, 17 * p.s), 800);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(gate.bonus ? `+${gate.n}` : `${gate.n}`, p.x, p.y - r - ph / 2 - 3);
  }
  if (isNext && gate.z < 1400) {
    ctx.fillStyle = 'rgba(34,48,61,0.85)';
    ctx.font = font(12, 800);
    ctx.textAlign = 'center';
    ctx.fillText(`GATE ${gate.n} · ${Math.round(gate.z)} M`, p.x, p.y + r + 20);
  }
}

function drawRunway(ctx, G, now) {
  const z0 = Math.max(G.landingDist, -40);
  const z1 = z0 + 780;
  const corners = [
    project(G, -0.34, 0, z0), project(G, 0.34, 0, z0),
    project(G, 0.34, 0, z1), project(G, -0.34, 0, z1),
  ];
  ctx.fillStyle = '#8a7a5e';
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (const c of corners.slice(1)) ctx.lineTo(c.x, c.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,231,205,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Threshold bars and centreline dashes.
  for (let i = 0; i < 6; i++) {
    const x = -0.26 + i * 0.104;
    const a = project(G, x, 0, z0 + 18);
    const b = project(G, x, 0, z0 + 78);
    ctx.strokeStyle = 'rgba(248,242,226,0.95)';
    ctx.lineWidth = Math.max(1.5, 9 * a.s);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let d = 130; d < 740; d += 95) {
    const a = project(G, 0, 0, z0 + d);
    const b = project(G, 0, 0, z0 + d + 44);
    ctx.strokeStyle = 'rgba(248,242,226,0.8)';
    ctx.lineWidth = Math.max(1.2, 7 * a.s);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Edge lamps, lit amber.
  for (let d = 0; d <= 780; d += 110) {
    for (const side of [-1, 1]) {
      const p = project(G, side * 0.38, 6, z0 + d);
      ctx.fillStyle = '#f4d488';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.6, 5 * p.s), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // PAPI: four lamps left of threshold, red/white by glide path.
  const glide = G.plane.alt / Math.max(G.landingDist, 1);
  const whites = glide > 0.34 ? 4 : glide > 0.26 ? 3 : glide > 0.19 ? 2 : glide > 0.12 ? 1 : 0;
  for (let i = 0; i < 4; i++) {
    const p = project(G, -0.52 - i * 0.07, 8, z0 + 60);
    ctx.fillStyle = '#33465a';
    ctx.fillRect(p.x - 7 * p.s, p.y - 6 * p.s, 14 * p.s, 12 * p.s);
    ctx.fillStyle = i < whites ? '#f8f2e2' : '#c4503f';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2, 5.4 * p.s), 0, Math.PI * 2);
    ctx.fill();
  }
  // Windsock and the little terminal hut.
  const sock = project(G, 0.62, 0, z0 + 150);
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = Math.max(1.2, 4 * sock.s);
  ctx.beginPath();
  ctx.moveTo(sock.x, sock.y);
  ctx.lineTo(sock.x, sock.y - 92 * sock.s);
  ctx.stroke();
  const flap = Math.sin(now * 6) * 5 * sock.s;
  ctx.fillStyle = PAL.copper;
  ctx.beginPath();
  ctx.moveTo(sock.x, sock.y - 92 * sock.s);
  ctx.lineTo(sock.x + 52 * sock.s, sock.y - 84 * sock.s + flap);
  ctx.lineTo(sock.x, sock.y - 74 * sock.s);
  ctx.closePath();
  ctx.fill();
  const hut = project(G, -0.95, 0, z0 + 320);
  drawHouse(ctx, hut, hut.s * 1.25, { seed: 42 });
  const tower = project(G, 1.05, 0, z0 + 430);
  drawWindmill(ctx, tower, tower.s, { seed: 9 }, now);
}

function drawBirds(ctx, G, now) {
  for (const flock of G.birds) {
    for (let i = 0; i < flock.n; i++) {
      const off = (i - flock.n / 2) * 0.09;
      const p = project(G, flock.x + off, flock.alt + Math.abs(i - flock.n / 2) * 14, flock.z + Math.abs(i - flock.n / 2) * 26);
      const size = clamp(30 * p.s, 3, 30);
      const flap = Math.sin(now * 9 + i * 1.3 + flock.seed) * size * 0.34;
      ctx.strokeStyle = 'rgba(51,60,66,0.92)';
      ctx.lineWidth = Math.max(1.2, size * 0.11);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - size, p.y + flap);
      ctx.quadraticCurveTo(p.x - size * 0.3, p.y - size * 0.3, p.x, p.y);
      ctx.quadraticCurveTo(p.x + size * 0.3, p.y - size * 0.3, p.x + size, p.y + flap);
      ctx.stroke();
      ctx.fillStyle = 'rgba(51,60,66,0.92)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, size * 0.3, size * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// The dust wall itself: rolling amber cloud eating the frame edges, worse
// on the left where the front rides, plus a brown haze over everything.
function drawDustWall(ctx, G, now) {
  const closeness = clamp(1 - G.frontEta / G.frontEta0, 0, 1);
  const grit = G.front.grit * (0.25 + closeness * 0.75);
  if (G.result?.outcome === 'loss' && G.result.headline.includes('WALL')) {
    // Swallowed: the whole scene is inside the wall.
    ctx.fillStyle = 'rgba(168,124,72,0.55)';
    ctx.fillRect(SX, SY, SW, SH);
  }
  const leftW = 64 + closeness * 190;
  const grad = ctx.createLinearGradient(SX, 0, SX + leftW + 120, 0);
  grad.addColorStop(0, `rgba(150,104,58,${0.32 + grit * 0.5})`);
  grad.addColorStop(1, 'rgba(150,104,58,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(SX, SY, leftW + 120, SH);
  const rightGrad = ctx.createLinearGradient(SX + SW, 0, SX + SW - 90 - closeness * 90, 0);
  rightGrad.addColorStop(0, `rgba(150,104,58,${0.18 + grit * 0.34})`);
  rightGrad.addColorStop(1, 'rgba(150,104,58,0)');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(SX + SW - 200, SY, 200, SH);
  // Rolling puffs along the wall face.
  for (let i = 0; i < 16; i++) {
    const y = SY + (i / 15) * SH + Math.sin(now * 0.9 + i * 2.1) * 12;
    const x = SX + leftW * (0.25 + hash1(i * 6.3) * 0.75) + Math.sin(now * 1.4 + i) * 9;
    const r = 34 + hash1(i * 4.1) * 52 + closeness * 30;
    const puff = ctx.createRadialGradient(x, y, 2, x, y, r);
    puff.addColorStop(0, `rgba(196,150,94,${0.34 + grit * 0.3})`);
    puff.addColorStop(1, 'rgba(196,150,94,0)');
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = `rgba(190,150,96,${grit * 0.1})`;
  ctx.fillRect(SX, SY, SW, SH);
}

function drawParticles(ctx, G) {
  for (const pt of G.particles) {
    const p = project(G, pt.x, pt.alt, Math.max(pt.z, 4));
    const fade = clamp(pt.life / pt.maxLife, 0, 1);
    if (pt.kind === 'spark') {
      ctx.fillStyle = `rgba(240,196,120,${fade})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.4, 5 * p.s), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(216,186,140,${0.5 * fade})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, Math.max(1, 9 * p.s), Math.max(0.7, 3.4 * p.s), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGrit(ctx, G) {
  const closeness = clamp(1 - G.frontEta / G.frontEta0, 0, 1);
  const n = Math.floor(24 + closeness * 90);
  ctx.fillStyle = 'rgba(226,198,150,0.55)';
  for (let i = 0; i < n; i++) {
    const speed = 160 + hash1(i * 2.9) * 260;
    const x = SX + ((hash1(i * 7.7) * SW + performance.now() / 1000 * speed) % SW);
    const y = SY + hash1(i * 4.3) * SH + Math.sin(performance.now() / 300 + i) * 6;
    ctx.fillRect(x, y, 5 + hash1(i) * 9, 1.4);
  }
}

// The aeroplane, chase view: high wing with struts, striped tail, mail
// sacks visible in the open rear cockpit, gear legs, prop blur ahead.
export function drawPlane(ctx, G, now) {
  const p = G.plane;
  const shakeX = p.shake ? (hash1(Math.floor(now * 47)) - 0.5) * 9 * p.shake : 0;
  const shakeY = p.shake ? (hash1(Math.floor(now * 53) + 9) - 0.5) * 8 * p.shake : 0;
  const buffet = p.buffet ? Math.sin(now * 31) * 5 * p.buffet : 0;
  const px = CX + p.lat * 62 + shakeX;
  const py = SY + SH - 118 - p.pitchVis * 16 + shakeY + buffet;
  const paint = G.spec.paint;
  const trim = G.spec.trim;

  // Ground shadow, shrinking with height.
  const ground = project(G, p.lat, 0, 60);
  const shadowScale = clamp(1 - p.alt / 1100, 0.25, 0.95);
  ctx.fillStyle = 'rgba(90,58,34,0.32)';
  ctx.beginPath();
  ctx.ellipse(px + 26, Math.min(ground.y, SY + SH - 8), 150 * shadowScale, 20 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate((p.bank * Math.PI) / 180 * 0.82);
  const squash = 1 - Math.abs(p.pitchVis) * 0.06;
  ctx.scale(1, squash);

  // Propeller blur disc ahead of the nose.
  ctx.save();
  ctx.translate(0, -66);
  ctx.fillStyle = 'rgba(240,232,214,0.20)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 86, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 86, 15, 0, 0, Math.PI * 2);
  ctx.stroke();
  const bladeA = p.propPhase;
  ctx.strokeStyle = 'rgba(70,52,36,0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeA) * -80, Math.sin(bladeA) * -13);
  ctx.lineTo(Math.cos(bladeA) * 80, Math.sin(bladeA) * 13);
  ctx.stroke();
  ctx.restore();

  // Main wing: long, slightly swept, with tip bows and aileron lines.
  const wingGrad = ctx.createLinearGradient(-205, 0, 205, 0);
  wingGrad.addColorStop(0, shade(paint, -28));
  wingGrad.addColorStop(0.5, shade(paint, 14));
  wingGrad.addColorStop(1, shade(paint, -28));
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-208, -18);
  ctx.quadraticCurveTo(-120, -34, -34, -30);
  ctx.lineTo(34, -30);
  ctx.quadraticCurveTo(120, -34, 208, -18);
  ctx.quadraticCurveTo(214, -2, 196, 4);
  ctx.lineTo(40, 8);
  ctx.lineTo(-40, 8);
  ctx.lineTo(-196, 4);
  ctx.quadraticCurveTo(-214, -2, -208, -18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,22,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Wing stripes and registration.
  ctx.fillStyle = trim;
  ctx.fillRect(-196, -16, 26, 17);
  ctx.fillRect(170, -16, 26, 17);
  ctx.fillStyle = 'rgba(34,48,61,0.88)';
  ctx.font = font(19, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(G.spec.reg, -118, -11);
  ctx.fillText('POST', 118, -11);
  // Aileron hinge lines; flap droop shows when flaps are out.
  ctx.strokeStyle = 'rgba(40,30,22,0.4)';
  ctx.lineWidth = 1.4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 92, -24);
    ctx.lineTo(side * 92, 5);
    ctx.moveTo(side * 158, -20);
    ctx.lineTo(side * 158, 4);
    ctx.stroke();
    if (p.flaps > 0) {
      ctx.fillStyle = shade(paint, -18);
      ctx.beginPath();
      ctx.moveTo(side * 44, 8);
      ctx.lineTo(side * 90, 6);
      ctx.lineTo(side * 90, 6 + p.flaps * 7);
      ctx.lineTo(side * 44, 8 + p.flaps * 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  // Struts down to the fuselage.
  ctx.strokeStyle = 'rgba(70,52,36,0.85)';
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 108, -4);
    ctx.lineTo(side * 20, 44);
    ctx.moveTo(side * 66, -2);
    ctx.lineTo(side * 18, 44);
    ctx.stroke();
  }

  // Fuselage: tapered body from nose (far) to tail (near, lower).
  const bodyGrad = ctx.createLinearGradient(-34, 0, 34, 0);
  bodyGrad.addColorStop(0, shade(paint, -34));
  bodyGrad.addColorStop(0.42, shade(paint, 20));
  bodyGrad.addColorStop(1, shade(paint, -30));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.quadraticCurveTo(30, -70, 32, -34);
  ctx.quadraticCurveTo(30, 18, 17, 62);
  ctx.quadraticCurveTo(9, 88, 0, 92);
  ctx.quadraticCurveTo(-9, 88, -17, 62);
  ctx.quadraticCurveTo(-30, 18, -32, -34);
  ctx.quadraticCurveTo(-30, -70, 0, -78);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,22,0.5)';
  ctx.stroke();
  // Cheatline.
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(-30, -6);
  ctx.quadraticCurveTo(0, 2, 30, -6);
  ctx.lineTo(27, 6);
  ctx.quadraticCurveTo(0, 13, -27, 6);
  ctx.closePath();
  ctx.fill();
  // Engine cowling and exhaust stubs.
  ctx.fillStyle = shade(paint, -16);
  ctx.beginPath();
  ctx.ellipse(0, -64, 27, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3a2c';
  ctx.beginPath();
  ctx.arc(0, -66, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,44,32,0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-26, -52);
  ctx.lineTo(-38, -38);
  ctx.moveTo(26, -52);
  ctx.lineTo(38, -38);
  ctx.stroke();
  // Windscreen and cockpit with the pilot's cap and mail sacks.
  ctx.fillStyle = 'rgba(168,198,205,0.9)';
  ctx.beginPath();
  ctx.ellipse(0, -38, 19, 12, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,22,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#33465a';
  ctx.beginPath();
  ctx.ellipse(0, -22, 21, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9b078';
  ctx.beginPath();
  ctx.arc(0, -25, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7d4f35';
  ctx.beginPath();
  ctx.arc(0, -28, 9.5, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-11, -29, 22, 3.4);
  // Mail sacks behind the cockpit, stencilled.
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? '#cbbd9d' : '#bfae8c';
    ctx.beginPath();
    ctx.ellipse(side * 13, 8, 13, 17, side * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,50,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(125,79,53,0.9)';
    ctx.font = font(8.5, 800);
    ctx.fillText('MAIL', side * 13, 9);
  }

  // Tailplane and fin, striped, with the rudder hinge.
  ctx.fillStyle = shade(paint, -6);
  ctx.beginPath();
  ctx.moveTo(-86, 66);
  ctx.quadraticCurveTo(0, 54, 86, 66);
  ctx.quadraticCurveTo(90, 80, 74, 84);
  ctx.lineTo(-74, 84);
  ctx.quadraticCurveTo(-90, 80, -86, 66);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,22,0.45)';
  ctx.stroke();
  ctx.fillStyle = trim;
  ctx.fillRect(-84, 68, 20, 13);
  ctx.fillRect(64, 68, 20, 13);
  ctx.fillStyle = shade(paint, 6);
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.quadraticCurveTo(7, 58, 6, 88);
  ctx.lineTo(-6, 88);
  ctx.quadraticCurveTo(-7, 58, 0, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.quadraticCurveTo(5, 58, 4.6, 76);
  ctx.lineTo(-4.6, 76);
  ctx.quadraticCurveTo(-5, 58, 0, 40);
  ctx.closePath();
  ctx.fill();

  // Gear legs and spatted wheels when down; a hint of them when up.
  if (p.gear) {
    ctx.strokeStyle = 'rgba(60,44,32,0.9)';
    ctx.lineWidth = 5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 16, 34);
      ctx.lineTo(side * 52, 78);
      ctx.moveTo(side * 8, 52);
      ctx.lineTo(side * 52, 78);
      ctx.stroke();
      ctx.fillStyle = shade(paint, -12);
      ctx.beginPath();
      ctx.ellipse(side * 54, 84, 11, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,30,22,0.6)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#2e2a26';
      ctx.beginPath();
      ctx.ellipse(side * 54, 94, 8, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tail wheel.
    ctx.fillStyle = '#2e2a26';
    ctx.beginPath();
    ctx.arc(0, 96, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Navigation lamps.
  if (p.lamps) {
    const blink = Math.sin(now * 5) > 0.55;
    ctx.fillStyle = '#c4503f';
    ctx.beginPath();
    ctx.arc(-206, -8, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fa05c';
    ctx.beginPath();
    ctx.arc(206, -8, 4.6, 0, Math.PI * 2);
    ctx.fill();
    if (blink) {
      ctx.fillStyle = 'rgba(248,242,226,0.95)';
      ctx.beginPath();
      ctx.arc(0, 90, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Damage smoke when the engine is hurt.
  if (G.damage.engine < 62) {
    for (let i = 0; i < 5; i++) {
      const f = ((now * 0.9 + i / 5) % 1);
      ctx.fillStyle = `rgba(80,76,72,${0.4 * (1 - f)})`;
      ctx.beginPath();
      ctx.arc(14 + f * 26, -50 + f * 66, 6 + f * 17, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Lighten/darken a hex colour by a flat amount.
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amt, 0, 255);
  const b = clamp((n & 0xff) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}
