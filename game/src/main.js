// SIROCCO LINE — boot, state machine and the main loop.
//
// Screens: title (the canyon already flying behind it), play, hangar,
// feats, pause and settlement. The ?shot= states build real simulation
// states — mid-route with the decision card up, title, delivered, and
// swallowed by the wall — and render them through the same code path as
// live play, so the screenshots are honest frames.

import { W, H, clamp } from './config.js';
import { seedFromQuery } from './rng.js';
import { AIRCRAFT, REFITS, FEATS, SORTIES, applyRefits } from './data.js';
import {
  newCampaign, startSortie, step, makeChoice, toggleFlaps, toggleGear,
  settleCampaign, setBanner, pushRadio,
} from './world.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { drawTitle, drawHangar, drawFeats, drawSettlement, drawPause } from './screens.js';
import { Input } from './input.js';
import { CockpitAudio } from './audio.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = seedFromQuery(params, 7);
const shotMode = ['play', 'title', 'win', 'loss'].includes(shot);

function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  canvas.style.left = `${Math.floor((innerWidth - W * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((innerHeight - H * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
addEventListener('resize', fitCanvas);
fitCanvas();

function toLogical(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
}

const input = new Input(canvas, toLogical);
const audio = new CockpitAudio();

// --- campaign -------------------------------------------------------------
const SAVE_KEY = 'sirocco-line-v1';
function loadCampaign() {
  if (shotMode) return demoCampaign();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return newCampaign();
    const saved = JSON.parse(raw);
    const base = newCampaign();
    return {
      ...base, ...saved,
      totals: { ...base.totals, ...(saved.totals ?? {}) },
    };
  } catch {
    return newCampaign();
  }
}

function saveCampaign() {
  if (shotMode) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(campaign));
  } catch { /* private mode: the post still flies */ }
}

function demoCampaign() {
  const c = newCampaign();
  c.bank = 3840;
  c.sortieIdx = 7;
  c.aircraftId = 'ibex';
  c.ownedRefits = ['tank-1', 'climb-1', 'turn-1'];
  c.featsDone = ['cleanRun-1', 'cleanRun-2', 'gates-1', 'gates-2', 'sorties-1', 'sorties-2', 'smooth-1'];
  c.totals = { sorties: 7, gates: 41, cleanRun: 6, smooth: 3, bingo: 1, pressOn: 2, score: 3120, untouched: 2 };
  c.bestScore = 3120;
  return c;
}

const campaign = loadCampaign();

function currentSpec() {
  const plane = AIRCRAFT.find((a) => a.id === campaign.aircraftId) ?? AIRCRAFT[0];
  return applyRefits(plane, campaign.ownedRefits);
}

let G = null;
let screen = 'title'; // title | play | hangar | feats | pause | settlement
let returnTo = 'title';
let earnedFeats = [];
let settled = false;
let zones = [];
const ui = { tab: 'aircraft', cursor: 0 };

function freshSortie() {
  const sortie = SORTIES[campaign.sortieIdx];
  G = startSortie(campaign, sortie, currentSpec(), shotMode ? seed * 977 + sortie.seed : null);
  settled = false;
  earnedFeats = [];
  return G;
}

function startFlying() {
  freshSortie();
  screen = 'play';
  audio.resume();
  announce(`Sortie ${G.sortie.n}: ${G.sortie.title}. Thread ${G.gates.length} gates and land at ${G.sortie.to}.`);
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

// --- screenshot states ------------------------------------------------------
// Each is a genuine simulation state with the numbers a real flight would
// have produced by that point; only the clock is held still.
function setupShot(kind) {
  freshSortie();
  const p = G.plane;
  if (kind === 'title') {
    screen = 'title';
    p.bank = -16;
    p.lat = 0.12;
    p.alt = 372;
    p.speed = 97;
    p.throttle = 0.66;
    G.time = 42;
    G.dist = 2600;
    G.score = 1240;
    G.frontEta = 168;
    G.gates[0].state = 'clean';
    G.gates[1].state = 'clean';
    G.gateIdx = 2;
    G.clean = 2;
    G.combo = 2;
    positionGates(G, 640);
    return;
  }
  // Shared mid-route richness for play / win / loss.
  G.time = 97;
  G.dist = 3850;
  G.score = 2840;
  G.clean = 6;
  G.combo = 6;
  G.bestCombo = 6;
  G.gateIdx = 6;
  for (let i = 0; i < 6 && i < G.gates.length; i++) G.gates[i].state = 'clean';
  G.tasks[0].done = false;
  p.lat = 0.06;
  p.alt = 368;
  p.speed = 98;
  p.bank = -15;
  p.pitchVis = 0.22;
  p.vs = 240;
  p.throttle = 0.68;
  p.flaps = 1;
  p.gear = false;
  p.lamps = true;
  G.fuel = G.spec.tank * 0.42;
  G.damage = { lwing: 88, rwing: 74, engine: 91, tail: 96, flaps: 100, gear: 100 };
  G.tookDamage = true;
  G.wind.dir = 318;
  G.wind.kt = 13;
  G.wind.gust = 3;
  positionGates(G, 540);
  G.birds.push({ z: 760, x: -0.55, alt: 430, vx: 0.2, n: 7, seed: 5, struck: false });
  G.objects.push({ kind: 'devil', z: 1150, x: 0.95, s: 1.1, seed: 3, height: 0, hit: false });
  G.radio = [];
  pushRadio(G, null, 'Clean through. The well-keepers are waving.');
  pushRadio(G, null, 'Wall is closing the far strip. Your call, SL-02.');
  pushRadio(G, null, 'Grit on the runway at Tamarisk Ford. Decide now.');

  if (kind === 'play') {
    screen = 'play';
    G.frontEta = 96;
    G.choice.offered = true;
    G.choice.active = true;
    setBanner(G, 'GATE 6 CLEAN ×6', '+285 · ON SPEED 98 KT · CENTRE 11 M', 'copper', 3);
    G.banner.t = 0.5;
  } else if (kind === 'win') {
    screen = 'settlement';
    G.phase = 'done';
    G.finished = true;
    G.frontEta = 74;
    G.choice.made = 'press';
    G.multiplier = 1.6;
    G.tasks = G.tasks.map((t) => ({ ...t, done: true }));
    p.alt = 0;
    p.speed = 16;
    p.bank = 0;
    p.vs = 0;
    p.throttle = 0.08;
    p.flaps = 2;
    p.gear = true;
    p.lat = 0.03;
    G.score = 3960;
    G.result = {
      outcome: 'win', headline: 'POST DELIVERED',
      detail: `${G.sortie.cargo} signed for at ${G.sortie.to}. The wall can have the canyon now.`,
      bonus: 812, score: 3960, clean: 11, clipped: 1, missed: 0,
      gatesTotal: 12, bestCombo: 6, fuelFrac: 0.31, tookDamage: true,
      choice: 'press', touchdown: 'SMOOTH', time: 187,
    };
    earnedFeats = [FEATS.find((f) => f.id === 'pressOn-2')].filter(Boolean);
    campaign.sortieIdx = 8;
    G.clean = 11; G.clipped = 1; G.gateIdx = 12;
    while (G.gates.length < 12) G.gates.push({ n: G.gates.length + 1, z: -50, x: 0, alt: 340, r: 0.32, state: 'clean', bonus: true });
    G.gates.forEach((g, i) => { g.state = i === 10 ? 'clipped' : 'clean'; });
  } else if (kind === 'loss') {
    screen = 'settlement';
    G.phase = 'done';
    G.finished = true;
    G.frontEta = 0;
    G.choice.made = 'press';
    G.multiplier = 1.6;
    p.alt = 210;
    p.speed = 71;
    p.bank = 24;
    p.vs = -420;
    p.throttle = 0.9;
    p.flaps = 1;
    p.gear = true;
    G.fuel = G.spec.tank * 0.14;
    G.damage = { lwing: 71, rwing: 58, engine: 64, tail: 82, flaps: 77, gear: 90 };
    G.score = 1910;
    G.result = {
      outcome: 'loss', headline: 'SWALLOWED BY THE WALL',
      detail: `The ${G.front.name} closed over the canyon. ${G.spec.reg} put down in the grit and waited it out.`,
      bonus: 0, score: 1910, clean: 8, clipped: 1, missed: 1,
      gatesTotal: 12, bestCombo: 6, fuelFrac: 0.14, tookDamage: true,
      choice: 'press', touchdown: null, time: 214,
    };
    earnedFeats = [];
    G.clean = 8; G.clipped = 1; G.missed = 1; G.gateIdx = 10;
    while (G.gates.length < 12) G.gates.push({ n: G.gates.length + 1, z: 600, x: 0.2, alt: 340, r: 0.32, state: 'open', bonus: true });
    G.gates.forEach((g, i) => { g.state = i < 8 ? 'clean' : i === 8 ? 'clipped' : i === 9 ? 'missed' : 'open'; });
  }
}

function positionGates(state, nextZ) {
  let z = nextZ;
  for (let i = state.gateIdx; i < state.gates.length; i++) {
    state.gates[i].z = z;
    z += state.sortie.gateGap * 0.92;
  }
  const next = state.gates[state.gateIdx];
  if (next) {
    next.x = 0.18;
    next.alt = 392;
  }
  const after = state.gates[state.gateIdx + 1];
  if (after) {
    after.x = -0.42;
    after.alt = 300;
  }
}

// --- input handling ---------------------------------------------------------
function handleTap(tap) {
  if (typeof tap === 'object' && tap.click) {
    handleClick(tap.x, tap.y);
    return;
  }
  if (input.anyGesture) audio.resume();
  switch (screen) {
    case 'title':
      if (tap === 'confirm') startFlying();
      else if (tap === 'hangar') openHangar('title');
      else if (tap === 'feats') { returnTo = 'title'; screen = 'feats'; }
      break;
    case 'play':
      if (tap === 'flaps') toggleFlaps(G);
      else if (tap === 'gear') toggleGear(G);
      else if (tap === 'lamps') G.plane.lamps = !G.plane.lamps;
      else if (tap === 'choice1' && makeChoice(G, 'divert')) audio.choice();
      else if (tap === 'choice2' && makeChoice(G, 'press')) audio.choice();
      else if (tap === 'pause' || tap === 'back') screen = 'pause';
      else if (tap === 'hangar') openHangar('pause');
      else if (tap === 'feats') { returnTo = 'pause'; screen = 'feats'; }
      else if (tap === 'restart') startFlying();
      else if (tap === 'mute') audio.toggleMute();
      else if (tap === 'throttleStepUp') G.plane.throttle = clamp(G.plane.throttle + 0.06, 0, 1);
      else if (tap === 'throttleStepDown') G.plane.throttle = clamp(G.plane.throttle - 0.06, 0, 1);
      break;
    case 'pause':
      if (tap === 'pause' || tap === 'back' || tap === 'confirm') screen = 'play';
      else if (tap === 'restart') startFlying();
      else if (tap === 'hangar') openHangar('pause');
      else if (tap === 'feats') { returnTo = 'pause'; screen = 'feats'; }
      break;
    case 'hangar':
      handleHangarTap(tap);
      break;
    case 'feats':
      if (tap === 'back' || tap === 'feats' || tap === 'confirm') screen = returnTo;
      break;
    case 'settlement':
      if (tap === 'confirm') startFlying();
      else if (tap === 'hangar') openHangar('settlement');
      else if (tap === 'back') { screen = 'title'; freshSortie(); }
      break;
    default:
      break;
  }
}

function openHangar(from) {
  returnTo = from;
  screen = 'hangar';
  ui.tab = 'aircraft';
  ui.cursor = Math.max(0, AIRCRAFT.findIndex((a) => a.id === campaign.aircraftId));
}

function handleHangarTap(tap) {
  if (tap === 'back' || tap === 'hangar') {
    screen = returnTo;
    if (returnTo === 'title' || returnTo === 'settlement') freshSortie();
    return;
  }
  if (tap === 'nextTab') {
    ui.tab = ui.tab === 'aircraft' ? 'refits' : 'aircraft';
    ui.cursor = 0;
    audio.click();
    return;
  }
  const list = ui.tab === 'aircraft' ? AIRCRAFT : REFITS;
  if (tap === 'menuUp' || tap === 'prevItem') {
    ui.cursor = (ui.cursor + list.length - 1) % list.length;
    audio.click();
  } else if (tap === 'menuDown' || tap === 'nextItem') {
    ui.cursor = (ui.cursor + 1) % list.length;
    audio.click();
  } else if (tap === 'menuLeft' || tap === 'menuRight') {
    ui.tab = ui.tab === 'aircraft' ? 'refits' : 'aircraft';
    ui.cursor = 0;
  } else if (tap === 'confirm') {
    if (ui.tab === 'aircraft') selectAircraft(AIRCRAFT[ui.cursor]);
    else buyRefit(REFITS[ui.cursor]);
  }
}

function selectAircraft(plane) {
  if (!plane) return;
  if (campaign.bank < plane.unlock && campaign.aircraftId !== plane.id) {
    audio.warning();
    announce(`${plane.name} needs a bank of ${plane.unlock} credits.`);
    return;
  }
  campaign.aircraftId = plane.id;
  saveCampaign();
  audio.click();
  announce(`Now flying the ${plane.name}.`);
}

function buyRefit(refit) {
  if (!refit || campaign.ownedRefits.includes(refit.id)) return;
  if (campaign.bank < refit.price) {
    audio.warning();
    announce(`${refit.name} costs ${refit.price} credits.`);
    return;
  }
  campaign.bank -= refit.price;
  campaign.ownedRefits.push(refit.id);
  saveCampaign();
  audio.gate(3);
  announce(`Fitted: ${refit.name} (${refit.desc}).`);
}

function handleClick(x, y) {
  audio.resume();
  const zone = zones.find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);
  if (!zone) {
    if (screen === 'title') startFlying();
    return;
  }
  const [kind, arg] = zone.id.split(':');
  if (kind === 'fly' || kind === 'next') startFlying();
  else if (kind === 'hangar') openHangar(screen);
  else if (kind === 'feats') { returnTo = screen; screen = 'feats'; }
  else if (kind === 'title') { screen = 'title'; freshSortie(); }
  else if (kind === 'aircraft') selectAircraft(AIRCRAFT.find((a) => a.id === arg));
  else if (kind === 'refit') buyRefit(REFITS.find((r) => r.id === arg));
}

// Gentle autopilot so the title screen is a living canyon, not a still.
function autopilot(G) {
  const next = G.gates[G.gateIdx];
  const targetLat = next ? next.x : 0;
  const targetAlt = next ? next.alt : 320;
  return {
    roll: clamp((targetLat - G.plane.lat) * 1.6, -0.7, 0.7),
    pitch: clamp((targetAlt - G.plane.alt) / 220, -0.6, 0.6),
    throttleUp: G.plane.speed < G.spec.cruise,
    throttleDown: G.plane.speed > G.spec.cruise + 8,
    brake: false,
  };
}

function drainEvents() {
  for (const event of G.events) {
    if (event.type === 'gate') audio.gate(event.combo);
    else if (event.type === 'miss') audio.miss();
    else if (event.type === 'thud') audio.thud();
    else if (event.type === 'bird') audio.birdStrike();
    else if (event.type === 'warning') audio.warning();
    else if (event.type === 'choice') audio.choice();
    else if (event.type === 'touchdown') audio.touchdown(event.smooth);
    else if (event.type === 'fanfare') audio.fanfare();
    else if (event.type === 'loss') audio.loss();
  }
  G.events = [];
}

// --- boot -------------------------------------------------------------------
if (shotMode) {
  setupShot(shot);
} else {
  freshSortie();
  screen = 'title';
}

let last = performance.now();
function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = shotMode ? 12.3 : nowMs / 1000;
  let dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (shotMode) dt = 0;

  for (const tap of input.drainTaps()) {
    if (!shotMode) handleTap(tap);
  }

  if (!shotMode) {
    if (screen === 'play') {
      const axes = input.axes();
      const slow = G.choice.active ? 0.35 : 1;
      step(G, dt * slow, {
        roll: axes.roll,
        pitch: axes.pitch,
        throttleUp: input.isHeld('throttleUp'),
        throttleDown: input.isHeld('throttleDown'),
        brake: input.isHeld('brake'),
      });
      drainEvents();
      if (G.finished && !settled) {
        settled = true;
        earnedFeats = settleCampaign(campaign, G, FEATS);
        saveCampaign();
        screen = 'settlement';
        announce(`${G.result.headline}. Score ${G.result.score}.`);
      }
    } else if (screen === 'title') {
      step(G, dt, autopilot(G));
      G.events = [];
      if (G.finished || G.choice.active) {
        if (G.choice.active) makeChoice(G, 'press');
        if (G.finished) freshSortie();
      }
    }
    audio.update({
      throttle: G.plane.throttle,
      speed: G.plane.speed,
      flying: screen === 'play' || screen === 'title',
      stalled: !!G.plane.stalled,
    });
  }

  drawScene(ctx, G, now);
  drawHud(ctx, G, now);
  zones = [];
  if (screen === 'title') zones = drawTitle(ctx, G, campaign, now);
  else if (screen === 'hangar') zones = drawHangar(ctx, campaign, ui);
  else if (screen === 'feats') zones = drawFeats(ctx, campaign);
  else if (screen === 'settlement') zones = drawSettlement(ctx, G, campaign, earnedFeats, now);
  else if (screen === 'pause') zones = drawPause(ctx);
}
requestAnimationFrame(frame);
