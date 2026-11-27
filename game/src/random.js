// A small seeded random number generator (mulberry32) plus the handful of helpers the rest
// of the game draws from it. The same seed always makes the same run, which is what makes
// the screenshot scenes repeatable and a loss fairly replayable.

export function createRandom(seed) {
  let a = seed | 0;
  function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    /** The next float in [0, 1). */
    next: random,
    /** A float in [min, max). */
    range(min, max) {
      return min + random() * (max - min);
    },
    /** An integer in [min, max], both ends included. */
    int(min, max) {
      return min + Math.floor(random() * (max - min + 1));
    },
    /** True with probability p. */
    chance(p) {
      return random() < p;
    },
    /** One element of a non-empty array. */
    pick(list) {
      return list[Math.floor(random() * list.length)];
    },
    /** A float in [-spread, spread], for jitter. */
    jitter(spread) {
      return (random() * 2 - 1) * spread;
    },
  };
}
