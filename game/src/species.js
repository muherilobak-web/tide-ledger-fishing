// species.js — the original fish of the harbor, their habits, and the baits that tempt them.

export const BAITS = [
  {
    id: "worm",
    name: "Garden Worm",
    short: "Worm",
    cost: 0,
    color: "#b56a4a",
    blurb: "Every shallow fish knows this smell.",
  },
  {
    id: "shrimp",
    name: "Glitter Shrimp",
    short: "Shrimp",
    cost: 70,
    color: "#ff9d7a",
    blurb: "Sparkles at dusk. Reef fish cannot resist.",
  },
  {
    id: "glow",
    name: "Glow Lure",
    short: "Glow",
    cost: 190,
    color: "#9df2c8",
    blurb: "A cold green light for the deep dark.",
  },
];

export function baitById(id) {
  return BAITS.find((bait) => bait.id === id) ?? BAITS[0];
}

// depth: 0 = just under the surface, 1 = on the sea floor.
// phases / baits / spots list where the species is happiest; empty means anywhere.
export const SPECIES = [
  {
    id: "coinfish",
    name: "Silver Coinfish",
    depth: 0.12,
    phases: ["dawn", "day"],
    baits: ["worm"],
    spots: ["dock", "reef"],
    weightKg: [0.2, 0.9],
    baseValue: 14,
    rarity: 1,
    strength: 0.25,
    speed: 1.0,
    body: "#dfe9ec",
    belly: "#ffffff",
    fin: "#f2c14e",
    pattern: "coin",
    length: 46,
    height: 30,
    note: "Flashes like a dropped coin at first light.",
  },
  {
    id: "ribbonfish",
    name: "Amber Ribbonfish",
    depth: 0.34,
    phases: ["day", "dusk"],
    baits: ["worm", "shrimp"],
    spots: ["dock", "reef"],
    weightKg: [0.4, 1.6],
    baseValue: 24,
    rarity: 1.4,
    strength: 0.4,
    speed: 1.25,
    body: "#f08a3c",
    belly: "#ffd9a8",
    fin: "#c85a2a",
    pattern: "bands",
    length: 78,
    height: 24,
    note: "Weaves through the eelgrass in orange ribbons.",
  },
  {
    id: "stonefish",
    name: "Violet Stonefish",
    depth: 0.78,
    phases: ["day", "dusk"],
    baits: ["shrimp"],
    spots: ["reef"],
    weightKg: [1.2, 4.2],
    baseValue: 58,
    rarity: 2.2,
    strength: 0.65,
    speed: 0.55,
    body: "#7a5fa8",
    belly: "#b8a3d9",
    fin: "#4c3670",
    pattern: "spots",
    length: 72,
    height: 48,
    note: "A patient purple rock with opinions.",
  },
  {
    id: "cometfish",
    name: "Red Cometfish",
    depth: 0.26,
    phases: ["dawn", "dusk"],
    baits: ["shrimp", "worm"],
    spots: ["dock", "reef", "abyss"],
    weightKg: [0.6, 2.4],
    baseValue: 52,
    rarity: 2.6,
    strength: 0.8,
    speed: 1.9,
    body: "#d63f35",
    belly: "#ffb59a",
    fin: "#8f1f2e",
    pattern: "stripe",
    length: 86,
    height: 30,
    note: "All tail and temper. Runs the moment it feels the hook.",
  },
  {
    id: "moonfish",
    name: "Pale Moonfish",
    depth: 0.45,
    phases: ["dusk", "night"],
    baits: ["worm", "glow"],
    spots: ["dock", "abyss"],
    weightKg: [0.8, 3.0],
    baseValue: 58,
    rarity: 2.8,
    strength: 0.55,
    speed: 0.8,
    body: "#e8e4d2",
    belly: "#ffffff",
    fin: "#a8b8c8",
    pattern: "crescent",
    length: 66,
    height: 54,
    note: "Rises when the harbor lamps come on.",
  },
  {
    id: "sailfish",
    name: "Blue Sailfish",
    depth: 0.2,
    phases: ["day", "dusk"],
    baits: ["shrimp"],
    spots: ["reef", "abyss"],
    weightKg: [4.5, 11.0],
    baseValue: 150,
    rarity: 4.5,
    strength: 1.15,
    speed: 1.6,
    body: "#2a6fc4",
    belly: "#cfe6f7",
    fin: "#173f7d",
    pattern: "sail",
    length: 138,
    height: 46,
    note: "Raises its blue sail and charges the surface.",
  },
  {
    id: "lanternfish",
    name: "Lanternfish",
    depth: 0.86,
    phases: ["night", "dusk"],
    baits: ["glow"],
    spots: ["abyss", "reef"],
    weightKg: [0.5, 1.8],
    baseValue: 120,
    rarity: 4.0,
    strength: 0.6,
    speed: 0.9,
    body: "#23405e",
    belly: "#7fd8c8",
    fin: "#12263c",
    pattern: "lantern",
    length: 74,
    height: 40,
    note: "Carries its own harbor light into the trench.",
  },
  {
    id: "glass eel",
    name: "Glass Eel",
    depth: 0.62,
    phases: ["night", "dawn"],
    baits: ["glow", "worm"],
    spots: ["abyss", "dock"],
    weightKg: [0.3, 1.1],
    baseValue: 82,
    rarity: 3.6,
    strength: 0.7,
    speed: 1.4,
    body: "#bfe8dd",
    belly: "#eafff8",
    fin: "#6fb8a8",
    pattern: "eel",
    length: 104,
    height: 20,
    note: "Nearly invisible until the lantern catches it.",
  },
  {
    id: "abyssking",
    name: "King of the Deep Ledger",
    depth: 0.92,
    phases: ["night", "dusk"],
    baits: ["glow"],
    spots: ["abyss"],
    weightKg: [9.0, 18.0],
    baseValue: 420,
    rarity: 9,
    strength: 1.6,
    speed: 1.1,
    body: "#2c2a4a",
    belly: "#8a7fd0",
    fin: "#d9a441",
    pattern: "royal",
    length: 164,
    height: 62,
    note: "Gold-striped royalty. The ledger's last page.",
  },
];

export function speciesById(id) {
  return SPECIES.find((species) => species.id === id) ?? SPECIES[0];
}

// How strongly a species wants the lure right now. Spot, phase, bait and depth
// are decisive: a species outside its water, hour, bait or depth band barely
// approaches at all, so reading the ledger and matching conditions is the game.
// Cast distance counts too (context.castNorm, 0 = dropped at the dock edge,
// 1 = the farthest water the harbor allows): far casts shift the visitors
// toward bigger, deeper, more valuable species, short casts toward the small
// surface fish. A neutral 0.5 cast changes nothing.
export function attractionWeight(species, context) {
  let weight = 10 / species.rarity;
  if (species.spots.includes(context.spotId)) weight *= 3.0;
  else weight *= 0.02;
  if (species.phases.includes(context.phaseId)) weight *= 2.6;
  else weight *= 0.06;
  if (species.baits.includes(context.baitId)) weight *= 3.0;
  else weight *= 0.05;
  const depthGap = Math.abs(species.depth - context.lureDepth);
  weight *= 0.015 + 1.25 * Math.exp(-(depthGap * depthGap) / (2 * 0.17 * 0.17));
  const castNorm = context.castNorm ?? 0.5;
  const grandeur = Math.min(1, species.length / 170) * 0.55 + species.depth * 0.45;
  weight *= Math.exp((castNorm - 0.5) * (grandeur - 0.3) * 4.2);
  return weight;
}
