// Seeded randomness for Thornbanner: every battle is reproducible from
// its seed string, so hit rolls, crits and AI tie-breaks never depend on
// the clock. No Math.random anywhere in the game.

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  const s = String(text ?? "thornbanner");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seedText) {
  let state = hashSeed(seedText) || 2654435769;
  function next() {
    // mulberry32: small, fast, good enough for hit rolls.
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    chance(percent) {
      return next() * 100 < percent;
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
  };
}

// Deterministic per-tile hash for terrain decoration (grass tufts, stones).
export function tileHash(x, y, salt = 0) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
