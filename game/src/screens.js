// SIROCCO LINE — title, hangar, feats and settlement screens.
//
// These draw over the live scene (the canyon keeps flying behind them), so
// no screen is ever a blank menu. Each returns its click zones for the
// mouse; the keyboard paths live in main.js.

import {
  PAL, W, H, clamp, font, label, panel, bar, rr, fmtNum, fmtTime, fmtClock, rampColor,
} from './config.js';
import { AIRCRAFT, REFITS, FEATS, SORTIES, FRONTS, CAMPAIGN } from './data.js';

function dim(ctx, alpha = 0.42) {
  ctx.fillStyle = `rgba(24,32,42,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function button(ctx, zones, id, x, y, w, h, text, opts = {}) {
  const { fill = PAL.copper, color = '#2a1e14', size = 15 } = opts;
  ctx.save();
  rr(ctx, x, y, w, h, 7);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,231,205,0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  label(ctx, text, x + w / 2, y + h / 2 + size * 0.36,
    { size, color, align: 'center', weight: 800, spacing: 0.8 });
  ctx.restore();
  zones.push({ id, x, y, w, h });
}

export function drawTitle(ctx, G, campaign, now) {
  const zones = [];
  dim(ctx, 0.3);
  const x = 56;
  const y = 64;
  const w = 560;
  const h = 600;
  panel(ctx, x, y, w, h, 'rgba(27,37,49,0.94)');
  ctx.fillStyle = PAL.copper;
  ctx.fillRect(x, y, w, 5);

  label(ctx, 'THE CANYON MAIL · EST. 1931', x + 30, y + 44, { size: 11, color: PAL.copperBright, spacing: 2.4 });
  ctx.save();
  ctx.font = font(64, 800, '"Georgia", serif');
  ctx.fillStyle = PAL.cream;
  ctx.fillText('SIROCCO', x + 28, y + 108);
  ctx.fillStyle = PAL.copperBright;
  ctx.fillText('LINE', x + 28, y + 168);
  ctx.restore();
  label(ctx, 'Thread the gate rings down the canyon and put the post', x + 30, y + 198, { size: 14.5, color: PAL.cream });
  label(ctx, 'down at the oasis strip — before the dust wall takes it.', x + 30, y + 218, { size: 14.5, color: PAL.cream });

  // The scale of the campaign, straight from the generated tables.
  const stats = [
    [CAMPAIGN.sorties, 'SORTIES'], [CAMPAIGN.aircraft, 'AIRCRAFT'],
    [CAMPAIGN.refits, 'REFITS'], [CAMPAIGN.feats, 'FEATS'], [CAMPAIGN.fronts, 'DUST FRONTS'],
  ];
  const sw = (w - 60) / stats.length;
  stats.forEach(([n, name], i) => {
    const sx = x + 30 + i * sw;
    ctx.fillStyle = 'rgba(242,231,205,0.07)';
    rr(ctx, sx, y + 238, sw - 8, 58, 6);
    ctx.fill();
    label(ctx, `${n}`, sx + (sw - 8) / 2, y + 272, { size: 26, color: PAL.cream, align: 'center', weight: 800 });
    label(ctx, name, sx + (sw - 8) / 2, y + 290, { size: 8.5, color: PAL.sand, align: 'center', weight: 800 });
  });

  // Next sortie card.
  const sortie = SORTIES[campaign.sortieIdx];
  const front = FRONTS[sortie.front];
  const cy = y + 316;
  ctx.fillStyle = 'rgba(242,231,205,0.06)';
  rr(ctx, x + 30, cy, w - 60, 118, 7);
  ctx.fill();
  ctx.strokeStyle = PAL.panelLine;
  ctx.stroke();
  label(ctx, `NEXT · SORTIE ${sortie.n}/24 · ${sortie.chapter.toUpperCase()}`, x + 46, cy + 26,
    { size: 10, color: PAL.copperBright });
  label(ctx, sortie.title, x + 46, cy + 52, { size: 21, color: PAL.cream, weight: 800, family: '"Georgia", serif' });
  label(ctx, `${sortie.from} → ${sortie.to} · ${sortie.cargo}`, x + 46, cy + 74, { size: 12.5, color: PAL.creamDim });
  label(ctx, `${sortie.gates} gates · wind ${String(sortie.windDir).padStart(3, '0')}°/${sortie.windKt} kt · ${front.name} ETA ${fmtTime(front.eta)} · reward ${sortie.reward} cr`,
    x + 46, cy + 94, { size: 12.5, color: PAL.sand });
  label(ctx, `Dispatcher ${sortie.dispatcher} is waiting on the radio.`, x + 46, cy + 112, { size: 11.5, color: PAL.creamDim });

  const aircraft = AIRCRAFT.find((a) => a.id === campaign.aircraftId) ?? AIRCRAFT[0];
  label(ctx, `FLYING: ${aircraft.name.toUpperCase()} ${aircraft.reg}`, x + 30, y + 466,
    { size: 12, color: PAL.cream, weight: 800 });
  label(ctx, `BANK ${fmtNum(campaign.bank)} CR · FEATS ${campaign.featsDone.length}/48 · BEST ${fmtNum(campaign.bestScore)}`,
    x + w - 30, y + 466, { size: 12, color: PAL.sand, align: 'right', weight: 800 });

  const pulse = 0.5 + Math.sin(now * 3.2) * 0.5;
  button(ctx, zones, 'fly', x + 30, y + 484, 240, 52, '▶  FLY THE POST',
    { fill: pulse > 0.5 ? PAL.copperBright : PAL.copper, size: 17 });
  button(ctx, zones, 'hangar', x + 286, y + 484, 128, 52, 'HANGAR (H)',
    { fill: PAL.inkSoft, color: PAL.cream, size: 13 });
  button(ctx, zones, 'feats', x + 426, y + 484, 104, 52, 'FEATS (B)',
    { fill: PAL.inkSoft, color: PAL.cream, size: 13 });
  label(ctx, '←→ bank · ↑↓ climb · Shift/Ctrl throttle · F flaps · G gear · Space brake · drag mouse to steer',
    x + 30, y + 564, { size: 11.5, color: PAL.creamDim });
  label(ctx, 'Mid-route the wall forces a choice: 1 divert safe, 2 press on for ×1.6.',
    x + 30, y + 584, { size: 11.5, color: PAL.creamDim });
  return zones;
}

export function drawHangar(ctx, campaign, ui) {
  const zones = [];
  dim(ctx, 0.55);
  const x = 70;
  const y = 52;
  const w = W - 140;
  const h = H - 104;
  panel(ctx, x, y, w, h, 'rgba(27,37,49,0.97)');
  ctx.fillStyle = PAL.copper;
  ctx.fillRect(x, y, w, 5);
  label(ctx, 'THE HANGAR', x + 28, y + 44, { size: 30, color: PAL.cream, weight: 800, family: '"Georgia", serif' });
  label(ctx, '6 AIRCRAFT · 36 REFITS — EVERY BOLT CHANGES THE FLIGHT MODEL', x + 28, y + 66,
    { size: 11, color: PAL.copperBright, spacing: 1.2 });
  label(ctx, `BANK ${fmtNum(campaign.bank)} CR`, x + w - 28, y + 44,
    { size: 20, color: PAL.sand, align: 'right', weight: 800 });
  label(ctx, 'TAB switch list · ↑↓ choose · ENTER buy / select · ESC back', x + w - 28, y + 66,
    { size: 11, color: PAL.creamDim, align: 'right' });

  // Aircraft column.
  const colX = x + 28;
  const colW = 430;
  label(ctx, ui.tab === 'aircraft' ? '▸ AIRCRAFT' : 'AIRCRAFT', colX, y + 96,
    { size: 12, color: ui.tab === 'aircraft' ? PAL.copperBright : PAL.creamDim, weight: 800 });
  AIRCRAFT.forEach((plane, i) => {
    const ry = y + 108 + i * 84;
    const owned = campaign.bank >= plane.unlock || campaign.aircraftId === plane.id;
    const selected = campaign.aircraftId === plane.id;
    const cursor = ui.tab === 'aircraft' && ui.cursor === i;
    ctx.fillStyle = cursor ? 'rgba(224,154,95,0.18)' : 'rgba(242,231,205,0.05)';
    rr(ctx, colX, ry, colW, 76, 7);
    ctx.fill();
    if (cursor || selected) {
      ctx.strokeStyle = selected ? PAL.green : PAL.copperBright;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    // Paint chip.
    ctx.fillStyle = plane.paint;
    rr(ctx, colX + 12, ry + 12, 52, 30, 5);
    ctx.fill();
    ctx.fillStyle = plane.trim;
    ctx.fillRect(colX + 12, ry + 30, 52, 7);
    label(ctx, plane.reg, colX + 38, ry + 58, { size: 10, color: PAL.creamDim, align: 'center', weight: 800 });
    label(ctx, plane.name, colX + 78, ry + 26, { size: 17, color: PAL.cream, weight: 800 });
    label(ctx, plane.note, colX + 78, ry + 44, { size: 11, color: PAL.creamDim });
    label(ctx, `cruise ${plane.cruise} kt · stall ${plane.stall} · climb ${plane.climb} fpm · tank ${plane.tank} L · mail ${plane.mail} kg`,
      colX + 78, ry + 62, { size: 11, color: PAL.sand });
    label(ctx, selected ? 'FLYING' : owned ? 'READY' : `${fmtNum(plane.unlock)} CR BANK`,
      colX + colW - 14, ry + 26,
      { size: 11, color: selected ? PAL.green : owned ? PAL.cream : PAL.amber, align: 'right', weight: 800 });
    zones.push({ id: `aircraft:${plane.id}`, x: colX, y: ry, w: colW, h: 76 });
  });

  // Refits column: 36 in six families, two sub-columns of three families.
  const refX = x + 486;
  const refW = w - 486 - 28;
  label(ctx, ui.tab === 'refits' ? '▸ REFITS (36)' : 'REFITS (36)', refX, y + 96,
    { size: 12, color: ui.tab === 'refits' ? PAL.copperBright : PAL.creamDim, weight: 800 });
  const families = [...new Set(REFITS.map((r) => r.family))];
  families.forEach((family, fi) => {
    const fx = refX + (fi % 2) * (refW / 2 + 6);
    const fy = y + 108 + Math.floor(fi / 2) * 172;
    const rows = REFITS.filter((r) => r.family === family);
    label(ctx, rows[0].name.replace(/ Mk.*| Works.*/, '').toUpperCase(), fx + 4, fy + 14,
      { size: 10, color: PAL.sand, weight: 800 });
    rows.forEach((refit, ri) => {
      const ry = fy + 22 + ri * 24;
      const owned = campaign.ownedRefits.includes(refit.id);
      const idx = REFITS.indexOf(refit);
      const cursor = ui.tab === 'refits' && ui.cursor === idx;
      ctx.fillStyle = cursor ? 'rgba(224,154,95,0.2)' : owned ? 'rgba(127,160,92,0.14)' : 'rgba(242,231,205,0.04)';
      rr(ctx, fx, ry, refW / 2 - 8, 21, 4);
      ctx.fill();
      if (cursor) {
        ctx.strokeStyle = PAL.copperBright;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      label(ctx, `${refit.name.split(' ').slice(-2).join(' ')}`, fx + 8, ry + 15,
        { size: 10.5, color: PAL.cream, weight: 700 });
      label(ctx, refit.desc, fx + 118, ry + 15, { size: 10.5, color: PAL.sand });
      label(ctx, owned ? 'FITTED' : `${refit.price} cr`, fx + refW / 2 - 16, ry + 15,
        { size: 10.5, color: owned ? PAL.green : campaign.bank >= refit.price ? PAL.cream : PAL.amber, align: 'right', weight: 800 });
      zones.push({ id: `refit:${refit.id}`, x: fx, y: ry, w: refW / 2 - 8, h: 21 });
    });
  });
  label(ctx, 'Refits stack across families and apply to whichever airframe you fly.',
    refX, y + h - 22, { size: 11, color: PAL.creamDim });
  return zones;
}

export function drawFeats(ctx, campaign) {
  const zones = [];
  dim(ctx, 0.55);
  const x = 90;
  const y = 56;
  const w = W - 180;
  const h = H - 112;
  panel(ctx, x, y, w, h, 'rgba(27,37,49,0.97)');
  ctx.fillStyle = PAL.copper;
  ctx.fillRect(x, y, w, 5);
  label(ctx, 'FEATS OF THE POST', x + 28, y + 46, { size: 30, color: PAL.cream, weight: 800, family: '"Georgia", serif' });
  label(ctx, `${campaign.featsDone.length} OF 48 EARNED · EACH PAYS INTO THE BANK`, x + 28, y + 68,
    { size: 11, color: PAL.copperBright, spacing: 1.2 });
  label(ctx, 'ESC / B back', x + w - 28, y + 46, { size: 12, color: PAL.creamDim, align: 'right' });

  const families = [...new Set(FEATS.map((f) => f.family))];
  families.forEach((family, fi) => {
    const fx = x + 28 + (fi % 4) * ((w - 56) / 4);
    const fy = y + 92 + Math.floor(fi / 4) * 268;
    const rows = FEATS.filter((f) => f.family === family);
    label(ctx, rows[0].name.replace(/ [IV]+$/, '').toUpperCase(), fx + 4, fy + 16,
      { size: 11, color: PAL.sand, weight: 800 });
    rows.forEach((feat, ri) => {
      const ry = fy + 26 + ri * 38;
      const done = campaign.featsDone.includes(feat.id);
      const progress = clamp((campaign.totals[feat.family] ?? 0) / feat.threshold, 0, 1);
      ctx.fillStyle = done ? 'rgba(127,160,92,0.16)' : 'rgba(242,231,205,0.04)';
      rr(ctx, fx, ry, (w - 56) / 4 - 12, 33, 5);
      ctx.fill();
      label(ctx, done ? '★' : '☆', fx + 10, ry + 22, { size: 15, color: done ? PAL.amber : PAL.creamDim });
      label(ctx, feat.name, fx + 32, ry + 15, { size: 11.5, color: PAL.cream, weight: 800 });
      label(ctx, `${feat.desc} · ${feat.reward} cr`, fx + 32, ry + 28, { size: 9.5, color: PAL.creamDim });
      if (!done) bar(ctx, fx + (w - 56) / 4 - 62, ry + 20, 42, 5, progress, PAL.copper);
    });
  });
  return zones;
}

export function drawSettlement(ctx, G, campaign, earnedFeats, now) {
  const zones = [];
  const r = G.result;
  if (!r) return zones;
  const win = r.outcome === 'win';
  dim(ctx, win ? 0.34 : 0.5);
  const w = 620;
  const h = 560;
  const x = (W - w) / 2;
  const y = 104;
  panel(ctx, x, y, w, h, 'rgba(27,37,49,0.96)');
  ctx.fillStyle = win ? PAL.green : PAL.red;
  ctx.fillRect(x, y, w, 5);
  label(ctx, win ? `SORTIE ${G.sortie.n} DELIVERED` : `SORTIE ${G.sortie.n} LOST`,
    x + w / 2, y + 40, { size: 12, color: win ? '#a8bf8a' : '#e08a76', align: 'center', spacing: 2.4 });
  label(ctx, r.headline, x + w / 2, y + 84,
    { size: 38, color: PAL.cream, align: 'center', weight: 800, family: '"Georgia", serif' });
  wrapText(ctx, r.detail, x + 60, y + 112, w - 120, 19,
    { size: 13.5, color: PAL.creamDim, align: 'center' });

  const rows = [
    ['Gates clean / clipped / missed', `${r.clean} / ${r.clipped} / ${r.missed} of ${r.gatesTotal}`],
    ['Best clean streak', `×${r.bestCombo}`],
    ['Decision', r.choice === 'press' ? 'Pressed on ×1.6' : r.choice === 'divert' ? 'Diverted safe' : '—'],
    ['Touchdown', r.touchdown ?? '—'],
    ['Fuel remaining', `${Math.round(r.fuelFrac * 100)}%`],
    ['Airframe', r.tookDamage ? 'Damaged — the fitters sigh' : 'Unmarked'],
    ['Time on route', fmtClock(r.time)],
    ['Delivery bonus', r.bonus ? `+${fmtNum(r.bonus)}` : '—'],
  ];
  let cy = y + 168;
  for (const [name, value] of rows) {
    label(ctx, name, x + 60, cy, { size: 13, color: PAL.creamDim });
    label(ctx, value, x + w - 60, cy, { size: 13.5, color: PAL.cream, align: 'right', weight: 800 });
    ctx.strokeStyle = PAL.panelLine;
    ctx.beginPath();
    ctx.moveTo(x + 60, cy + 8);
    ctx.lineTo(x + w - 60, cy + 8);
    ctx.stroke();
    cy += 30;
  }
  label(ctx, 'SCORE TO BANK', x + 60, cy + 16, { size: 12, color: PAL.copperBright, spacing: 1.6 });
  label(ctx, fmtNum(r.score), x + w - 60, cy + 24,
    { size: 34, color: PAL.sand, align: 'right', weight: 800 });

  if (earnedFeats.length) {
    cy += 44;
    label(ctx, `★ FEAT${earnedFeats.length > 1 ? 'S' : ''} EARNED: ${earnedFeats.map((f) => f.name).join(' · ')}`,
      x + w / 2, cy, { size: 13, color: PAL.amber, align: 'center', weight: 800 });
  }
  const next = SORTIES[campaign.sortieIdx];
  label(ctx, win
    ? `Next: Sortie ${next.n} — ${next.title} (${next.from} → ${next.to})`
    : 'The route waits. Refuel, patch the spars, fly it again.',
  x + w / 2, y + h - 92, { size: 12.5, color: PAL.creamDim, align: 'center' });
  button(ctx, zones, 'next', x + 90, y + h - 74, 200, 48,
    win ? 'NEXT SORTIE ▸' : 'FLY AGAIN ▸', { size: 15 });
  button(ctx, zones, 'hangar', x + 310, y + h - 74, 130, 48, 'HANGAR',
    { fill: PAL.inkSoft, color: PAL.cream, size: 13 });
  button(ctx, zones, 'title', x + 456, y + h - 74, 104, 48, 'TITLE',
    { fill: PAL.inkSoft, color: PAL.cream, size: 13 });
  return zones;
}

export function drawPause(ctx) {
  dim(ctx, 0.5);
  const w = 420;
  const h = 240;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(27,37,49,0.96)');
  label(ctx, 'HOLDING PATTERN', x + w / 2, y + 62,
    { size: 30, color: PAL.cream, align: 'center', weight: 800, family: '"Georgia", serif' });
  label(ctx, 'The wall waits too, this once.', x + w / 2, y + 92,
    { size: 13, color: PAL.creamDim, align: 'center' });
  label(ctx, 'P / ESC resume · R restart sortie · H hangar', x + w / 2, y + 138,
    { size: 13, color: PAL.sand, align: 'center', weight: 700 });
  label(ctx, '←→ bank · ↑↓ climb · Shift/Ctrl throttle', x + w / 2, y + 166,
    { size: 12, color: PAL.creamDim, align: 'center' });
  label(ctx, 'F flaps · G gear · Space brake · 1/2 decide', x + w / 2, y + 188,
    { size: 12, color: PAL.creamDim, align: 'center' });
  return [];
}

function wrapText(ctx, text, x, y, maxW, lineH, opts) {
  ctx.save();
  ctx.font = font(opts.size, 600);
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => {
    label(ctx, l, opts.align === 'center' ? x + maxW / 2 : x, y + i * lineH,
      { size: opts.size, color: opts.color, align: opts.align ?? 'left', weight: 600 });
  });
  ctx.restore();
  return lines.length;
}
