// A small seeded generator (mulberry32): the same seed always gives the same
// stream, so a maze, its keys and its traps are identical on every load with
// that seed. The game never calls Math.random.
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [min, max] from the seeded stream. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** One element of `list`, picked from the seeded stream. */
export function randomPick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** The list shuffled in place by the seeded stream (Fisher-Yates). */
export function shuffleInPlace(random, list) {
  for (let index = list.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    const held = list[index];
    list[index] = list[other];
    list[other] = held;
  }
  return list;
}
