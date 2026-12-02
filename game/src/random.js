// Seeded random numbers (mulberry32): the same seed always deals the same
// trees, the same AI wobble and the same staged screenshot, so a shot is a
// real frame of a deterministic race, not a lucky one.
/** A tiny fast seeded PRNG returning floats in [0, 1). */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max). */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min));
}

/** Float in [min, max). */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one element of an array. */
export function randomPick(random, array) {
  return array[Math.floor(random() * array.length)];
}
