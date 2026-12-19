// Seeded randomness. Every sortie, gate line, gust and bird flock comes out
// of one mulberry32 stream per run, so ?seed= reproduces a flight exactly
// and the screenshot states are honest frames of the real simulation.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rng {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.next = mulberry32(this.seed);
  }

  float(lo = 0, hi = 1) {
    return lo + this.next() * (hi - lo);
  }

  int(lo, hi) {
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  pick(list) {
    return list[Math.floor(this.next() * list.length) % list.length];
  }

  chance(p) {
    return this.next() < p;
  }

  sign() {
    return this.next() < 0.5 ? -1 : 1;
  }

  // A fresh stream derived from this seed plus a tag, used so that scenery,
  // weather and events do not steal numbers from each other.
  fork(tag) {
    let h = this.seed ^ 0x9e3779b9;
    for (let i = 0; i < tag.length; i++) {
      h = Math.imul(h ^ tag.charCodeAt(i), 0x85ebca6b);
      h ^= h >>> 13;
    }
    return new Rng(h >>> 0);
  }
}

export function seedFromQuery(params, fallback = 7) {
  const raw = params.get('seed');
  if (raw === null) return fallback;
  const n = Number(raw);
  if (Number.isFinite(n)) return Math.floor(Math.abs(n)) || fallback;
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
