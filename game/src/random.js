// A tiny seeded random generator (mulberry32) plus a couple of helpers, so a
// given seed always builds the same star system: same belt, same starfield,
// same comet drift. The game picks a random seed per run; screenshots pass one
// in with ?seed=N.

/** Create a generator from a 32-bit seed. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max). */
export function range(rand, min, max) {
  return min + rand() * (max - min);
}

/** An integer in [min, max]. */
export function int(rand, min, max) {
  return Math.floor(range(rand, min, max + 1));
}

/** Pick one element of an array. */
export function pick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}

// Shuffle an array in place with the seeded generator (Fisher–Yates).
export function shuffle(rand, list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}
