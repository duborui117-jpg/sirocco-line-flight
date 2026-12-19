// SIROCCO LINE — the flight simulation.
//
// One sortie is a run down a canyon mail route: thread the gate rings in
// order while a dust wall closes the strip behind you, take the divert-or-
// press-on decision at mid-route, then land at the oasis field before the
// front ETA runs out. Everything the HUD shows is read from this state, and
// everything in this state is moved by the model below — no decorative
// numbers. Distances are metres, speeds knots, heights feet.

import { clamp, lerp, wrapAngle, angleDelta } from './config.js';
import { Rng } from './rng.js';
import { FRONTS, radioLine } from './data.js';

export const PARTS = [
  { key: 'lwing', label: 'L WING' },
  { key: 'rwing', label: 'R WING' },
  { key: 'engine', label: 'ENGINE' },
  { key: 'tail', label: 'TAIL' },
  { key: 'flaps', label: 'FLAPS' },
  { key: 'gear', label: 'GEAR' },
];

const SCENERY_KINDS = [
  'pillar', 'palm', 'house', 'scrub', 'cactus', 'rock',
  'tent', 'palm', 'pillar', 'scrub', 'windmill', 'house',
];

export function newCampaign() {
  return {
    bank: 650,
    sortieIdx: 0,
    aircraftId: 'wren',
    ownedRefits: [],
    featsDone: [],
    totals: {
      sorties: 0, gates: 0, cleanRun: 0, smooth: 0,
      bingo: 0, pressOn: 0, score: 0, untouched: 0,
    },
    bestScore: 0,
  };
}

export function startSortie(campaign, sortie, spec, seedOverride = null) {
  const seed = seedOverride ?? (sortie.seed + campaign.totals.sorties * 17);
  const rng = new Rng(seed);
  const front = FRONTS[sortie.front];
  const course = wrapAngle(90 + sortie.id * 23);

  const gates = [];
  let gx = 0;
  let galt = 340;
  for (let i = 0; i < sortie.gates; i++) {
    gx = clamp(gx + rng.float(-0.62, 0.62), -0.92, 0.92);
    galt = clamp(galt + rng.float(-150, 150), 170, 560);
    gates.push({
      n: i + 1,
      z: 620 + i * sortie.gateGap,
      x: gx,
      alt: galt,
      r: 0.34,
      state: 'open', // open | clean | clipped | missed
      bonus: false,
    });
  }

  const G = {
    mode: 'play',
    campaign,
    sortie,
    spec,
    front,
    rng,
    sceneryRng: rng.fork('scenery'),
    eventRng: rng.fork('events'),
    time: 0,
    dist: 0,
    phase: 'gates', // gates | final | rollout | done
    course,
    plane: {
      lat: 0, alt: 360, speed: spec.cruise, heading: course,
      bank: 0, pitchVis: 0, vs: 0, throttle: 0.62,
      flaps: 0, gear: false, lamps: true, brake: false,
      shake: 0, buffet: 0, propPhase: 0,
    },
    gates,
    gateIdx: 0,
    objects: [],
    birds: [],
    particles: [],
    score: 0,
    combo: 0,
    bestCombo: 0,
    clean: 0,
    clipped: 0,
    missed: 0,
    multiplier: 1,
    fuel: spec.tank * 0.92,
    bingoWarned: false,
    damage: { lwing: 100, rwing: 100, engine: 100, tail: 100, flaps: 100, gear: 100 },
    tookDamage: false,
    wind: {
      dir: sortie.windDir,
      kt: sortie.windKt,
      gust: 0,
      phase: rng.float(0, 20),
    },
    frontEta: front.eta,
    frontEta0: front.eta,
    choice: { offered: false, active: false, made: null, atGate: Math.ceil(sortie.gates / 2) },
    landingDist: 1500,
    approaches: 0,
    banner: null,
    radio: [],
    events: [],
    tasks: [
      { label: `Thread ${sortie.gates} gates`, done: false },
      { label: 'Decide: divert or press on', done: false },
      { label: `Land at ${sortie.to}`, done: false },
      { label: 'Beat the dust wall', done: false },
      { label: 'Keep the mail dry', done: false },
    ],
    result: null,
    stallWarned: 0,
    devilCooldown: 0,
    birdTimer: rng.float(14, 24),
    finished: false,
  };

  // Pre-fill the canyon so the first frame is already dense.
  for (let z = 90; z < 2800; z += 68) spawnScenery(G, z);
  pushRadio(G, 'start');
  return G;
}

function radioVars(G) {
  return {
    to: G.sortie.to,
    from: G.sortie.from,
    call: G.spec.reg,
    wind: `${String(G.wind.dir).padStart(3, '0')} at ${Math.round(G.wind.kt)}`,
  };
}

export function pushRadio(G, kind, raw = null) {
  const text = raw ?? radioLine(G.eventRng, kind, radioVars(G));
  G.radio.push({ who: `${G.sortie.dispatcher.split(' ')[0].toUpperCase()} · ${G.sortie.to.toUpperCase()}`, text, t: G.time });
  if (G.radio.length > 4) G.radio.shift();
}

export function setBanner(G, text, sub = '', tone = 'copper', hold = 2.6) {
  G.banner = { text, sub, tone, t: 0, hold };
}

function spawnScenery(G, z) {
  const rng = G.sceneryRng;
  const roll = rng.next();
  if (roll < 0.1) {
    // An oasis cluster: pond, palms, a house or two, all one feature.
    const x = rng.sign() * rng.float(1.15, 1.7);
    G.objects.push({ kind: 'oasis', z, x, s: rng.float(0.9, 1.3), seed: rng.int(0, 9999) });
    for (let i = 0; i < 4; i++) {
      G.objects.push({
        kind: 'palm', z: z + rng.float(-40, 60), x: x + rng.float(-0.35, 0.35),
        s: rng.float(0.8, 1.25), seed: rng.int(0, 9999),
      });
    }
    return;
  }
  const kind = SCENERY_KINDS[Math.floor(rng.next() * SCENERY_KINDS.length)];
  // Pillars stand in the route; everything else keeps to the walls and floor.
  const x = kind === 'pillar'
    ? rng.sign() * rng.float(0.45, 1.25)
    : rng.sign() * rng.float(0.85, 2.1);
  G.objects.push({
    kind, z, x,
    s: rng.float(0.75, 1.45),
    seed: rng.int(0, 9999),
    height: kind === 'pillar' ? rng.float(190, 330) : 0,
    hit: false,
  });
  // Scrub and rocks come in drifts, never alone.
  if (kind === 'scrub' || kind === 'rock') {
    for (let i = 0; i < 3; i++) {
      G.objects.push({
        kind, z: z + rng.float(-50, 70), x: x + rng.float(-0.4, 0.4),
        s: rng.float(0.5, 1.0), seed: rng.int(0, 9999), height: 0, hit: false,
      });
    }
  }
}

function spawnBirds(G) {
  const rng = G.eventRng;
  const dir = rng.sign();
  const flock = {
    z: 1500,
    x: -dir * rng.float(0.7, 1.2),
    alt: G.plane.alt + rng.float(-90, 90),
    vx: dir * rng.float(0.16, 0.3),
    n: rng.int(5, 9),
    seed: rng.int(0, 9999),
    struck: false,
  };
  G.birds.push(flock);
}

function damage(G, part, amount, why) {
  const scaled = amount / G.spec.toughness;
  G.damage[part] = clamp(G.damage[part] - scaled, 0, 100);
  G.tookDamage = true;
  G.plane.shake = Math.max(G.plane.shake, 0.7);
  if (why) setBanner(G, why, `${partLabel(part)} ${Math.round(G.damage[part])}%`, 'red', 2.4);
}

export function partLabel(key) {
  return PARTS.find((p) => p.key === key)?.label ?? key.toUpperCase();
}

export function crosswind(G) {
  // Component of the wind across the course, knots, + pushing right.
  const rel = ((G.wind.dir - G.course) * Math.PI) / 180;
  return Math.sin(rel) * (G.wind.kt + G.wind.gust);
}

export function headwind(G) {
  const rel = ((G.wind.dir - G.course) * Math.PI) / 180;
  return Math.cos(rel) * (G.wind.kt + G.wind.gust);
}

function judgeGate(G, gate) {
  const p = G.plane;
  const dx = Math.abs(p.lat - gate.x);
  const dy = Math.abs(p.alt - gate.alt) / 430; // feet into lateral units
  const off = Math.hypot(dx, dy);
  const centreBonus = Math.round(clamp(1 - off / gate.r, 0, 1) * 60);
  if (off <= gate.r * 0.72) {
    gate.state = 'clean';
    G.combo += 1;
    G.bestCombo = Math.max(G.bestCombo, G.combo);
    G.clean += 1;
    const pts = Math.round((150 + centreBonus + G.combo * 25) * G.multiplier);
    G.score += pts;
    setBanner(G, `GATE ${gate.n} CLEAN ×${G.combo}`,
      `+${pts} · ON SPEED ${Math.round(p.speed)} KT · CENTRE ${Math.round(off * 90)} M`, 'copper');
    G.events.push({ type: 'gate', combo: G.combo });
    if (G.combo % 3 === 0) pushRadio(G, 'clean');
    burst(G, gate);
  } else if (off <= gate.r * 1.18) {
    gate.state = 'clipped';
    G.clipped += 1;
    G.combo = 0;
    const pts = Math.round(45 * G.multiplier);
    G.score += pts;
    setBanner(G, `GATE ${gate.n} CLIPPED`, `+${pts} · RING RATTLED, MAIL INTACT`, 'amber', 2.0);
    G.events.push({ type: 'miss' });
    damage(G, p.lat < gate.x ? 'lwing' : 'rwing', 4, null);
  } else {
    gate.state = 'missed';
    G.missed += 1;
    G.combo = 0;
    G.score = Math.max(0, G.score - 60);
    setBanner(G, `GATE ${gate.n} MISSED`, '−60 · THE LEDGER NOTICES', 'red', 2.0);
    G.events.push({ type: 'miss' });
    pushRadio(G, 'miss');
  }
  G.gateIdx += 1;
  maybeOfferChoice(G);
  if (G.gateIdx >= G.gates.length && G.phase === 'gates') beginFinal(G);
}

function burst(G, gate) {
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    G.particles.push({
      kind: 'spark', z: 30, x: gate.x, alt: gate.alt,
      vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 130,
      life: 0.9, maxLife: 0.9,
    });
  }
}

function maybeOfferChoice(G) {
  if (G.choice.offered || G.phase !== 'gates') return;
  if (G.gateIdx < G.choice.atGate) return;
  G.choice.offered = true;
  G.choice.active = true;
  G.events.push({ type: 'choice' });
  pushRadio(G, 'choice');
}

export function makeChoice(G, which) {
  if (!G.choice.active) return false;
  G.choice.active = false;
  G.choice.made = which;
  G.tasks[1].done = true;
  if (which === 'divert') {
    // Keep one last ring, then the near strip: safe points, calmer air,
    // and the wall loses interest in a field it has already passed.
    const keep = G.gates.slice(0, G.gateIdx + 1);
    G.gates = keep;
    G.multiplier = 0.65;
    G.wind.kt *= 0.6;
    G.frontEta += 50;
    G.sortie = { ...G.sortie, to: 'Near Field' };
    setBanner(G, 'DIVERTING — NEAR FIELD', 'ONE RING LEFT · SAFE POINTS · WALL EASES', 'sage', 2.8);
    pushRadio(G, 'divert');
  } else {
    // Three bonus rings threaded into the remaining line, a fatter
    // multiplier, and the wind and wall both lean in.
    const rng = G.eventRng;
    const last = G.gates[G.gates.length - 1];
    let gx = last ? last.x : 0;
    let galt = last ? last.alt : 340;
    for (let i = 0; i < 3; i++) {
      gx = clamp(gx + rng.float(-0.7, 0.7), -0.95, 0.95);
      galt = clamp(galt + rng.float(-170, 170), 160, 580);
      G.gates.push({
        n: G.gates.length + 1,
        z: (last ? last.z : 900) + (i + 1) * G.sortie.gateGap * 0.9,
        x: gx, alt: galt, r: 0.32, state: 'open', bonus: true,
      });
    }
    G.multiplier = 1.6;
    G.wind.kt *= 1.3;
    G.frontEta = Math.max(45, G.frontEta - 18);
    setBanner(G, 'PRESSING ON', '+3 BONUS GATES · ×1.6 POINTS · WIND RISING', 'copper', 2.8);
    pushRadio(G, 'press');
  }
  if (G.gateIdx >= G.gates.length && G.phase === 'gates') beginFinal(G);
  return true;
}

function beginFinal(G) {
  G.phase = 'final';
  G.landingDist = 1500;
  G.tasks[0].done = true;
  setBanner(G, `FINAL — ${G.sortie.to.toUpperCase()}`,
    'GEAR DOWN (G) · FLAPS (F) · PAPI ON THE LEFT', 'sage', 3.0);
  pushRadio(G, 'final');
}

function finishFlight(G, outcome, headline, detail) {
  if (G.finished) return;
  G.finished = true;
  G.phase = 'done';
  const fuelFrac = G.fuel / G.spec.tank;
  let bonus = 0;
  if (outcome === 'win') {
    bonus = Math.round(
      G.sortie.reward * G.multiplier
      + fuelFrac * 220
      + (G.tookDamage ? 0 : 180),
    );
    G.score += bonus;
    G.tasks[2].done = true;
    G.tasks[3].done = true;
    G.tasks[4].done = !G.tookDamage;
  }
  G.result = {
    outcome, headline, detail, bonus,
    score: G.score,
    clean: G.clean, clipped: G.clipped, missed: G.missed,
    gatesTotal: G.gates.length,
    bestCombo: G.bestCombo,
    fuelFrac,
    tookDamage: G.tookDamage,
    choice: G.choice.made,
    touchdown: G.touchdown ?? null,
    time: G.time,
  };
  G.events.push({ type: outcome === 'win' ? 'fanfare' : 'loss' });
}

function judgeTouchdown(G) {
  const p = G.plane;
  const aligned = Math.abs(p.lat) < 0.34;
  const lowEnough = p.alt < 190;
  if (!aligned || !lowEnough) {
    G.approaches += 1;
    if (G.approaches >= 3 || G.fuel <= 2) {
      finishFlight(G, 'loss', 'THE WALL TOOK THE STRIP',
        'Three approaches gone and the grit is on the runway. The mail waits for morning.');
      return;
    }
    G.landingDist = 1350;
    G.score = Math.max(0, G.score - 80);
    setBanner(G, 'GO AROUND', !lowEnough ? 'TOO HIGH OVER THE THRESHOLD · −80' : 'OFF THE CENTRELINE · −80', 'amber', 2.6);
    pushRadio(G, null, `Go around, ${G.spec.reg}. The strip will keep a little longer.`);
    G.events.push({ type: 'warning' });
    return;
  }
  const sink = -p.vs;
  let grade;
  let pts;
  if (!p.gear) {
    grade = 'BELLY LANDING';
    pts = 40;
    damage(G, 'gear', 55, null);
    damage(G, 'engine', 22, null);
  } else if (sink < 320 && p.speed < 86 && Math.abs(p.lat) < 0.18) {
    grade = 'SMOOTH';
    pts = 420;
  } else if (sink < 620 && p.speed < 102) {
    grade = 'FIRM';
    pts = 240;
    damage(G, 'gear', 8, null);
  } else {
    grade = 'HARD';
    pts = 90;
    damage(G, 'gear', 26, null);
    damage(G, 'tail', 10, null);
  }
  G.touchdown = grade;
  G.score += Math.round(pts * G.multiplier);
  p.alt = 0;
  p.vs = 0;
  G.phase = 'rollout';
  G.rolloutT = 0;
  setBanner(G, `TOUCHDOWN — ${grade}`, `+${Math.round(pts * G.multiplier)} · ${G.sortie.to.toUpperCase()}`, 'sage', 3.2);
  pushRadio(G, 'landed');
  G.events.push({ type: 'touchdown', smooth: grade === 'SMOOTH' });
}

// One simulation step. `ctl` carries the pilot's hands; events are queued
// for the audio layer and drained by the main loop.
export function step(G, dt, ctl) {
  if (G.finished) {
    // The world keeps breathing behind the settlement card.
    G.time += dt;
    updateParticles(G, dt);
    if (G.banner) G.banner.t += dt;
    return;
  }
  const p = G.plane;
  const spec = G.spec;
  G.time += dt;

  // --- wind and the wall -------------------------------------------------
  G.wind.phase += dt;
  G.wind.gust = Math.sin(G.wind.phase * 0.7) * G.front.gust * 0.45
    + Math.sin(G.wind.phase * 1.9 + 1.3) * G.front.gust * 0.3;
  G.frontEta -= dt * G.front.wall;
  if (G.frontEta <= 0) {
    finishFlight(G, 'loss', 'SWALLOWED BY THE WALL',
      `The ${G.front.name} closed over the canyon. ${G.spec.reg} put down in the grit and waited it out.`);
    return;
  }

  // --- controls into attitude -------------------------------------------
  const wingBias = (G.damage.rwing - G.damage.lwing) / 100; // + rolls left
  const tailFactor = 0.55 + (G.damage.tail / 100) * 0.45;
  const targetBank = ctl.roll * 42 * spec.turn * tailFactor - wingBias * 9;
  p.bank = lerp(p.bank, targetBank, 1 - Math.exp(-dt * 3.4));
  p.pitchVis = lerp(p.pitchVis, ctl.pitch, 1 - Math.exp(-dt * 3.0));
  p.heading = wrapAngle(p.heading + p.bank * dt * 0.55);
  // The route gently pulls the nose back to course; the canyon is the road.
  p.heading = wrapAngle(p.heading + angleDelta(G.course, p.heading) * dt * 0.22);

  if (ctl.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (ctl.throttleDown) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);
  p.brake = ctl.brake;

  // --- speed, climb, stall ----------------------------------------------
  const engineFactor = 0.45 + (G.damage.engine / 100) * 0.55;
  const flapDrag = p.flaps * 7;
  const gearDrag = p.gear ? 5 : 0;
  const brakeDrag = p.brake ? 16 : 0;
  const targetSpeed = clamp(
    38 + p.throttle * (spec.vmax - 38) * engineFactor - flapDrag - gearDrag - brakeDrag
      - ctl.pitch * 9,
    30, spec.vmax + 14,
  );
  p.speed = lerp(p.speed, targetSpeed, 1 - Math.exp(-dt * 0.55));
  const stallSpeed = spec.stall - p.flaps * 4;
  const stalled = p.speed < stallSpeed;
  p.stalled = stalled;
  const climbAuthority = clamp((p.speed - stallSpeed * 0.7) / 40, 0, 1.15);
  let vs = ctl.pitch * spec.climb * climbAuthority;
  if (stalled) vs -= 780;
  if (p.throttle < 0.25 && p.speed < spec.cruise * 0.8) vs -= 180;
  p.vs = lerp(p.vs, vs, 1 - Math.exp(-dt * 2.2));
  p.alt += (p.vs / 60) * dt;
  if (stalled) {
    p.shake = Math.max(p.shake, 0.45);
    G.stallWarned -= dt;
    if (G.stallWarned <= 0) {
      G.stallWarned = 4;
      G.events.push({ type: 'warning' });
    }
  }
  if (p.alt > 980) { p.alt = 980; p.vs = Math.min(p.vs, 0); }

  // --- lateral motion: bank plus crosswind drift -------------------------
  const drift = crosswind(G) * 0.0038;
  const latVel = (p.bank / 42) * 0.52 * spec.turn + drift;
  p.lat = clamp(p.lat + latVel * dt, -1.55, 1.55);
  if (Math.abs(p.lat) > 1.42 && p.alt < 420) {
    // Scraping the canyon wall is slow, loud and expensive.
    damage(G, p.lat < 0 ? 'lwing' : 'rwing', dt * 9, null);
    p.shake = Math.max(p.shake, 0.5);
    if (!G.wallScrape || G.time - G.wallScrape > 3) {
      G.wallScrape = G.time;
      setBanner(G, 'WALL SCRAPE', 'THE CANYON IS NARROWER THAN IT LOOKS', 'red', 1.8);
      G.events.push({ type: 'thud' });
    }
  }

  // --- ground ------------------------------------------------------------
  if (G.phase !== 'final' && G.phase !== 'rollout' && p.alt <= 26) {
    if (p.vs < -650 || p.speed > 105) {
      finishFlight(G, 'loss', 'DOWN IN THE CANYON',
        'Too fast, too low, too much rock. The mail sacks survived; the schedule did not.');
      return;
    }
    p.alt = 26;
    p.vs = Math.max(p.vs, 0);
    damage(G, 'gear', dt * 14, null);
    p.shake = Math.max(p.shake, 0.6);
  }

  // --- fuel --------------------------------------------------------------
  const burn = spec.burn * (0.35 + p.throttle * 1.25) * (G.damage.engine < 55 ? 1.35 : 1);
  G.fuel = Math.max(0, G.fuel - burn * dt * 10);
  if (!G.bingoWarned && G.fuel / spec.tank < 0.18) {
    G.bingoWarned = true;
    setBanner(G, 'BINGO FUEL', `${Math.round(G.fuel)} L LEFT · LAND SOON`, 'amber', 2.6);
    pushRadio(G, 'bingo');
    G.events.push({ type: 'warning' });
  }
  if (G.fuel <= 0) {
    p.throttle = 0;
    if (p.alt <= 30 || G.phase === 'rollout') {
      finishFlight(G, 'loss', 'TANKS DRY ON THE STRIP',
        'She rolled to a stop with the post aboard and nothing in the tanks. So close.');
    } else if (!G.flameout) {
      G.flameout = true;
      setBanner(G, 'ENGINE OUT — GLIDE', 'NOSE DOWN, KEEP HER ABOVE THE STALL', 'red', 3);
      damage(G, 'engine', 30, null);
      G.events.push({ type: 'warning' });
    }
  }

  // --- forward motion ----------------------------------------------------
  const groundKt = Math.max(28, p.speed - headwind(G) * 0.6);
  const metres = groundKt * 0.514 * dt * 2.1; // route compressed for play
  G.dist += metres;
  p.propPhase += dt * (6 + p.throttle * 30);
  p.shake = Math.max(0, p.shake - dt * 1.6);
  p.buffet = Math.max(0, p.buffet - dt * 1.2);

  for (const gate of G.gates) {
    if (gate.state !== 'open') continue;
    gate.z -= metres;
    if (gate.z <= 0) judgeGate(G, gate);
  }

  for (const obj of G.objects) {
    obj.z -= metres;
    if (!obj.hit && obj.z < 26 && obj.z > -30) {
      if (obj.kind === 'pillar' && Math.abs(obj.x - p.lat) < 0.17 && p.alt < obj.height) {
        obj.hit = true;
        const side = obj.x < p.lat ? 'lwing' : 'rwing';
        damage(G, side, 13, 'ROCK STRIKE');
        p.lat += obj.x < p.lat ? 0.22 : -0.22;
        G.events.push({ type: 'thud' });
        pushRadio(G, null, `Rock strike, ${G.spec.reg}. The pillar sends its regards.`);
      }
      if (obj.kind === 'devil' && Math.abs(obj.x - p.lat) < 0.3 && G.devilCooldown <= 0) {
        obj.hit = true;
        G.devilCooldown = 9;
        p.buffet = 1;
        p.bank += G.eventRng.sign() * 16;
        damage(G, 'tail', 5, 'DUST DEVIL');
        pushRadio(G, null, 'Dust devil off the wash. Hold her steady.');
        G.events.push({ type: 'thud' });
      }
    }
  }
  G.devilCooldown -= dt;
  G.objects = G.objects.filter((o) => o.z > -160);
  let farthest = G.objects.reduce((m, o) => Math.max(m, o.z), 0);
  while (farthest < 2800) {
    farthest += 68;
    spawnScenery(G, farthest);
    if (G.eventRng.chance(0.035)) {
      G.objects.push({
        kind: 'devil', z: farthest + 200, x: G.eventRng.float(-0.9, 0.9),
        s: 1, seed: G.eventRng.int(0, 9999), height: 0, hit: false,
      });
    }
  }

  // --- birds -------------------------------------------------------------
  G.birdTimer -= dt;
  if (G.birdTimer <= 0) {
    G.birdTimer = G.eventRng.float(16, 30);
    spawnBirds(G);
  }
  for (const flock of G.birds) {
    flock.z -= metres * 1.15;
    flock.x += flock.vx * dt;
    if (!flock.struck && flock.z < 30 && flock.z > -40
      && Math.abs(flock.x - p.lat) < 0.3 && Math.abs(flock.alt - p.alt) < 110) {
      flock.struck = true;
      const part = G.eventRng.pick(['lwing', 'rwing', 'engine', 'flaps']);
      damage(G, part, part === 'engine' ? 12 : 9, 'BIRD STRIKE');
      if (part === 'engine') pushRadio(G, 'rough');
      else pushRadio(G, 'bird');
      G.events.push({ type: 'bird' });
    }
  }
  G.birds = G.birds.filter((b) => b.z > -200);

  // --- final approach ----------------------------------------------------
  if (G.phase === 'final') {
    G.landingDist -= metres;
    if (p.alt <= 8 && G.landingDist > 260) {
      finishFlight(G, 'loss', 'SHORT OF THE STRIP',
        'The oasis scrub took the gear. The post is safe; the aeroplane needs a cart.');
      return;
    }
    if (G.landingDist <= 0) judgeTouchdown(G);
  }
  if (G.phase === 'rollout') {
    G.rolloutT += dt;
    p.speed = Math.max(0, p.speed - dt * 26);
    p.throttle = Math.max(0, p.throttle - dt * 0.8);
    if (G.rolloutT > 2.4) {
      finishFlight(G, 'win', 'POST DELIVERED',
        `${G.sortie.cargo} signed for at ${G.sortie.to}. The wall can have the canyon now.`);
    }
  }

  if (G.banner) {
    G.banner.t += dt;
    if (G.banner.t > G.banner.hold) G.banner = null;
  }
  updateParticles(G, dt);

  // Ambient dust streaming past, denser as the wall closes.
  const grit = G.front.grit * (1 - G.frontEta / G.frontEta0);
  if (G.eventRng.next() < 0.25 + grit * 0.6) {
    G.particles.push({
      kind: 'dust', z: 900, x: G.eventRng.float(-1.8, 1.8),
      alt: p.alt + G.eventRng.float(-160, 200),
      vx: 0, vy: 0, life: 2.4, maxLife: 2.4,
    });
  }
}

function updateParticles(G, dt) {
  const speed = G.plane.speed * 0.514 * 2.1;
  for (const pt of G.particles) {
    pt.life -= dt;
    pt.z -= speed * dt;
    pt.x += (pt.vx ?? 0) * dt;
    pt.alt += (pt.vy ?? 0) * dt;
  }
  G.particles = G.particles.filter((pt) => pt.life > 0 && pt.z > -60);
}

// Pilot toggles, kept here so the rules (flap damage, gear damage) live
// with the model rather than the key handler.
export function toggleFlaps(G) {
  const p = G.plane;
  if (G.damage.flaps < 35) {
    setBanner(G, 'FLAPS JAMMED', `FLAP DRIVE ${Math.round(G.damage.flaps)}%`, 'amber', 1.8);
    return;
  }
  p.flaps = (p.flaps + 1) % 3;
}

export function toggleGear(G) {
  const p = G.plane;
  if (G.damage.gear < 25 && !p.gear) {
    setBanner(G, 'GEAR WON\'T COME DOWN', `GEAR ${Math.round(G.damage.gear)}% · BELLY IT IN GENTLY`, 'red', 2.2);
    return;
  }
  p.gear = !p.gear;
}

// Fold a finished flight into the campaign: bank, unlocks, feats. Returns
// the feats newly earned so the settlement card can celebrate them.
export function settleCampaign(campaign, G, featsTable) {
  const r = G.result;
  const earned = [];
  if (!r) return earned;
  campaign.bank += r.score;
  campaign.bestScore = Math.max(campaign.bestScore, r.score);
  const t = campaign.totals;
  t.gates += r.clean + r.clipped;
  t.cleanRun = Math.max(t.cleanRun, r.bestCombo);
  t.score = Math.max(t.score, r.score);
  if (r.outcome === 'win') {
    t.sorties += 1;
    if (r.touchdown === 'SMOOTH') t.smooth += 1;
    if (r.fuelFrac < 0.15) t.bingo += 1;
    if (r.choice === 'press') t.pressOn += 1;
    if (!r.tookDamage) t.untouched += 1;
    if (campaign.sortieIdx < 23) campaign.sortieIdx += 1;
  }
  for (const feat of featsTable) {
    if (campaign.featsDone.includes(feat.id)) continue;
    if ((t[feat.family] ?? 0) >= feat.threshold) {
      campaign.featsDone.push(feat.id);
      campaign.bank += feat.reward;
      earned.push(feat);
    }
  }
  return earned;
}
