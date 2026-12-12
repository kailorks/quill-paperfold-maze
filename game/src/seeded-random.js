// Seeded random numbers, so every floor of a run (and every screenshot scene) is reproducible.

/** A mulberry32 generator: returns a function giving floats in [0, 1). */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [0, n). */
export function pickIndex(random, n) {
  return Math.floor(random() * n);
}

/** Shuffles an array in place and returns it. */
export function shuffle(random, list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = pickIndex(random, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
