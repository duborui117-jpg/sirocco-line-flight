// SIROCCO LINE — the campaign tables, generated rather than typed out.
//
// The title card promises 24 sorties, 6 aircraft, 36 refits, 48 feats and
// 5 dust fronts, and every one of those numbers is a real table built here:
// sorties carry gate counts, wind and front pressure; aircraft carry flight
// parameters the simulation reads; refits modify those parameters for real;
// feats are predicates checked against each flight; fronts set the wall.

import { Rng } from './rng.js';

const OASES = [
  'Qamar Wells', 'Tamarisk Ford', 'Bitter Spring', 'Halfa Flats',
  'Sirocco Gate', 'Amber Hollow', 'Salt Pan Strip', 'Fig Tree Field',
  'Copper Wash', 'Jebel Mouth', 'Palm Court', 'Dusthaven',
];
const LEGS = [
  'The Long Post', 'Letters for the Well-Keepers', 'Serum Run',
  'Wedding Mail', 'The Surveyor\'s Charts', 'Payroll for the Quarry',
  'Medicine and Magazines', 'The Cartographer\'s Last Leg',
  'Goat Bells and Ledgers', 'A Piano Wire, Carefully',
  'The Imam\'s Books', 'Spare Magneto, Urgent',
  'Birthday Cakes, Two', 'The Geologist\'s Samples',
  'Love Letters, Sealed', 'Radio Valves for Dusthaven',
  'The Schoolteacher\'s Slates', 'Honey, Six Jars',
  'A Bridal Veil in Tissue', 'The Midwife\'s Bag',
  'Chess by Correspondence', 'Seed Grain, Certified',
  'The Photographer\'s Plates', 'Last Mail Before the Wall',
];
const CARGO = [
  'mail sacks', 'serum crate', 'survey charts', 'payroll tin',
  'radio valves', 'magneto', 'seed grain', 'photographic plates',
  'medicine chest', 'ledger bundle', 'honey jars', 'school slates',
];
const CREW = [
  'Marta Voss', 'Yusuf Ade', 'Ines Halden', 'Tomas Reber',
  'Lila Qamar', 'Old Petros', 'Nadia Fenn', 'Emil Strauch',
];

// Five dust fronts, weakest first. A sortie names the front that is chasing
// it; the wall's closing speed and the gust spread come straight from here.
export const FRONTS = [
  { id: 0, name: 'First Breath', eta: 300, gust: 4, wall: 0.55, grit: 0.25 },
  { id: 1, name: 'The Amber Veil', eta: 270, gust: 6, wall: 0.7, grit: 0.4 },
  { id: 2, name: 'Sirocco Proper', eta: 240, gust: 8, wall: 0.85, grit: 0.55 },
  { id: 3, name: 'The Copper Wall', eta: 215, gust: 11, wall: 1.0, grit: 0.72 },
  { id: 4, name: 'Mother of Dust', eta: 190, gust: 14, wall: 1.18, grit: 0.9 },
];

// Six airframes. Every number is read by the flight model: cruise and stall
// set the speed band, climb and turn set responsiveness, tank and burn set
// the fuel game, toughness scales damage, mail is the scoring load.
export const AIRCRAFT = [
  {
    id: 'wren', name: 'Wren Moth', reg: 'SL-01', maker: 'Halden & Co.',
    cruise: 88, stall: 46, vmax: 122, climb: 620, turn: 1.0,
    tank: 74, burn: 0.052, toughness: 0.85, mail: 90, unlock: 0,
    paint: '#c8a24e', trim: '#7d4f35', note: 'The school machine. Forgiving, thirsty for patience.',
  },
  {
    id: 'ibex', name: 'Ibex Courier', reg: 'SL-02', maker: 'Qamar Works',
    cruise: 96, stall: 50, vmax: 134, climb: 720, turn: 1.08,
    tank: 82, burn: 0.058, toughness: 1.0, mail: 120, unlock: 900,
    paint: '#b4503f', trim: '#f2e7cd', note: 'Canyon-bred. Climbs out of trouble it flew into.',
  },
  {
    id: 'tamarisk', name: 'Tamarisk Twin', reg: 'SL-03', maker: 'Strauch',
    cruise: 104, stall: 54, vmax: 146, climb: 810, turn: 0.94,
    tank: 108, burn: 0.074, toughness: 1.15, mail: 170, unlock: 2400,
    paint: '#5f7d6a', trim: '#e8d9ae', note: 'Two engines, one opinion about crosswinds.',
  },
  {
    id: 'saker', name: 'Saker Post', reg: 'SL-04', maker: 'Halden & Co.',
    cruise: 112, stall: 56, vmax: 158, climb: 900, turn: 1.18,
    tank: 88, burn: 0.066, toughness: 0.95, mail: 130, unlock: 4600,
    paint: '#46617a', trim: '#e09a5f', note: 'Built for the gate line. Banks like it means it.',
  },
  {
    id: 'onyx', name: 'Onyx Freighter', reg: 'SL-05', maker: 'Dusthaven Yard',
    cruise: 98, stall: 52, vmax: 138, climb: 680, turn: 0.86,
    tank: 132, burn: 0.07, toughness: 1.45, mail: 240, unlock: 7600,
    paint: '#5a4a3a', trim: '#d9b078', note: 'Carries the whole post office. Shrugs off birds.',
  },
  {
    id: 'sirocco', name: 'Sirocco Special', reg: 'SL-06', maker: 'Voss Atelier',
    cruise: 122, stall: 58, vmax: 172, climb: 1040, turn: 1.3,
    tank: 96, burn: 0.078, toughness: 1.05, mail: 160, unlock: 12000,
    paint: '#e3d3a8', trim: '#b4503f', note: 'Marta Voss\'s own. The wall has not caught it yet.',
  },
];

// 36 refits in six families of six. Each carries a real parameter delta the
// simulation applies (see applyRefits) and a price in credits.
const REFIT_FAMILIES = [
  { key: 'tank', label: 'Long-range tank', unit: 'L', steps: [8, 10, 12, 14, 16, 20], base: 220 },
  { key: 'burn', label: 'Lean mixture kit', unit: '% burn', steps: [4, 5, 6, 7, 8, 10], base: 200 },
  { key: 'climb', label: 'Climb propeller', unit: 'fpm', steps: [40, 50, 60, 70, 85, 100], base: 240 },
  { key: 'turn', label: 'Canyon ailerons', unit: '% turn', steps: [4, 5, 6, 7, 8, 10], base: 210 },
  { key: 'tough', label: 'Spar reinforcement', unit: '% hull', steps: [6, 7, 8, 9, 10, 12], base: 230 },
  { key: 'stall', label: 'Slotted flaps', unit: 'kt stall', steps: [1, 1, 2, 2, 2, 3], base: 190 },
];
const REFIT_MARKS = ['Mk I', 'Mk II', 'Mk III', 'Mk IV', 'Mk V', 'Works Special'];

export const REFITS = REFIT_FAMILIES.flatMap((fam, fi) =>
  fam.steps.map((step, si) => ({
    id: `${fam.key}-${si + 1}`,
    family: fam.key,
    tier: si + 1,
    name: `${fam.label} ${REFIT_MARKS[si]}`,
    desc: fam.key === 'burn' || fam.key === 'stall'
      ? `−${step} ${fam.unit}`
      : `+${step} ${fam.unit}`,
    step,
    price: fam.base + si * 160 + fi * 25,
  })),
);

// Fold owned refits into an airframe's numbers. Returns a fresh spec; the
// base tables are never mutated, so the hangar can preview freely.
export function applyRefits(aircraft, ownedIds) {
  const spec = { ...aircraft };
  for (const refit of REFITS) {
    if (!ownedIds.includes(refit.id)) continue;
    if (refit.family === 'tank') spec.tank += refit.step;
    if (refit.family === 'burn') spec.burn *= 1 - refit.step / 100;
    if (refit.family === 'climb') spec.climb += refit.step;
    if (refit.family === 'turn') spec.turn *= 1 + refit.step / 100;
    if (refit.family === 'tough') spec.toughness *= 1 + refit.step / 100;
    if (refit.family === 'stall') spec.stall -= refit.step;
  }
  return spec;
}

// 48 feats: eight families of six thresholds, each a predicate over the
// flight record the simulation keeps (see world.js `record`).
const FEAT_FAMILIES = [
  { key: 'cleanRun', label: 'Clean Thread', unit: 'clean gates in a row', steps: [2, 3, 4, 5, 6, 8] },
  { key: 'gates', label: 'Gate Keeper', unit: 'gates threaded', steps: [4, 8, 12, 18, 26, 40] },
  { key: 'sorties', label: 'Post Rider', unit: 'sorties delivered', steps: [1, 3, 6, 10, 16, 24] },
  { key: 'smooth', label: 'Feather Touch', unit: 'smooth landings', steps: [1, 2, 4, 6, 9, 12] },
  { key: 'bingo', label: 'On Fumes', unit: 'landings under 15% fuel', steps: [1, 2, 3, 4, 5, 6] },
  { key: 'pressOn', label: 'Wall Runner', unit: 'press-on choices survived', steps: [1, 2, 4, 6, 8, 10] },
  { key: 'score', label: 'Ledger Star', unit: 'points in one sortie', steps: [800, 1400, 2200, 3200, 4500, 6000] },
  { key: 'untouched', label: 'Unmarked', unit: 'sorties without damage', steps: [1, 2, 3, 5, 7, 10] },
];
const FEAT_TIERS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export const FEATS = FEAT_FAMILIES.flatMap((fam) =>
  fam.steps.map((step, si) => ({
    id: `${fam.key}-${si + 1}`,
    family: fam.key,
    tier: si + 1,
    name: `${fam.label} ${FEAT_TIERS[si]}`,
    desc: `${step} ${fam.unit}`,
    threshold: step,
    reward: 60 + si * 70,
  })),
);

// The 24-sortie campaign: four chapters of six, fronts strengthening chapter
// by chapter, gate lines lengthening, wind backing round the compass.
export const SORTIES = (() => {
  const rng = new Rng(20261219);
  const chapters = ['First Post', 'The Long Canyon', 'Copper Weather', 'Mother of Dust'];
  const list = [];
  for (let i = 0; i < 24; i++) {
    const chapter = Math.floor(i / 6);
    const front = Math.min(4, chapter + (i % 6 === 5 ? 1 : 0));
    const from = OASES[i % OASES.length];
    let to = OASES[(i + 5) % OASES.length];
    if (to === from) to = OASES[(i + 6) % OASES.length];
    list.push({
      id: i,
      n: i + 1,
      chapter: chapters[chapter],
      title: LEGS[i],
      from,
      to,
      cargo: CARGO[i % CARGO.length],
      dispatcher: CREW[i % CREW.length],
      gates: 6 + chapter * 2 + (i % 3),
      gateGap: 520 - chapter * 35,
      windDir: (40 + i * 47) % 360,
      windKt: 5 + chapter * 3 + rng.int(0, 4),
      front,
      par: 150 + chapter * 25 + (i % 3) * 12,
      reward: 420 + i * 55,
      seed: 7100 + i * 131,
    });
  }
  return list;
})();

// Radio chatter, drawn by situation. The tower voices are the dispatchers
// named in the sortie table, so the log always knows who is talking.
export const RADIO = {
  start: [
    '{to} tower, wind {wind}. The wall is behind you, {call}.',
    'Post is aboard and sealed. Thread the gates, mind the pillars.',
    'Dust on the horizon, {call}. Do not sightsee.',
  ],
  clean: [
    'Clean through. The well-keepers are waving.',
    'Threaded it. {to} can see your dust trail.',
    'That is the line, {call}. Keep her there.',
  ],
  miss: [
    'Wide of the ring. The mail does not mind, the ledger does.',
    'Missed that one. Next ring, {call}.',
  ],
  bird: [
    'Birds! The canyon keeps its own post, apparently.',
    'Strike reported. Check the wing, {call}.',
  ],
  choice: [
    'Wall is closing the far strip. Your call, {call}: divert or press on.',
    '{to} reports grit on the runway. Decide now, not later.',
  ],
  divert: ['Diverting to the near field. Sensible. Mostly.'],
  press: ['Pressing on. Of course you are. {to} will keep the lamps lit.'],
  bingo: ['Bingo fuel, {call}. The tanks are telling stories now.'],
  final: [
    'Final for {to}. PAPI is lit, wind {wind}.',
    'Strip in sight. Bring the post home, {call}.',
  ],
  landed: ['Down and rolling. The post office owes you tea.'],
  rough: ['Engine sounds rough from here. Nurse her, {call}.'],
};

export function radioLine(rng, kind, vars) {
  const pool = RADIO[kind] || RADIO.clean;
  let line = pool[Math.floor(rng.next() * pool.length) % pool.length];
  for (const [k, v] of Object.entries(vars)) line = line.replaceAll(`{${k}}`, v);
  return line;
}

export const CAMPAIGN = {
  sorties: SORTIES.length,
  aircraft: AIRCRAFT.length,
  refits: REFITS.length,
  feats: FEATS.length,
  fronts: FRONTS.length,
};
