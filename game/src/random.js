// random.js — small seeded generator so screenshot poses and ambient life are deterministic.

export function hashSeed(text) {
  let hash = 2166136261;
  const value = String(text ?? "tide-ledger");
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createRandom(seed) {
  let state = (typeof seed === "number" ? seed >>> 0 : hashSeed(seed)) || 1;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    pick(items) {
      return items[Math.floor(next() * items.length)];
    },
    chance(probability) {
      return next() < probability;
    },
    // Weighted choice over [{ weight, ... }] entries; returns the chosen entry.
    weighted(entries) {
      let total = 0;
      for (const entry of entries) total += Math.max(0, entry.weight);
      if (total <= 0) return entries[0] ?? null;
      let roll = next() * total;
      for (const entry of entries) {
        roll -= Math.max(0, entry.weight);
        if (roll <= 0) return entry;
      }
      return entries[entries.length - 1];
    },
  };
}
