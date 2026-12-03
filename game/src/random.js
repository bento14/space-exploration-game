// A small seeded random source (mulberry32): the same seed builds the same
// Reach, which is what makes the screenshot scenes repeatable.

export function createRandom(seed) {
  let state = seed | 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number between `low` and `high`, from `random`. */
export function range(random, low, high) {
  return low + random() * (high - low);
}

/** One element of `items`, from `random`. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** True with probability `p`, from `random`. */
export function chance(random, p) {
  return random() < p;
}
