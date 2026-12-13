// config.js — fixed layout, palette, spots, upgrades and day rules for The Tide Ledger.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const TOP_BAR_HEIGHT = 58;
export const PANEL_X = 942; // the ledger panel always lives to the right of this line
export const WATER_SURFACE_Y = 302;
export const SEA_FLOOR_Y = 688;
export const DOCK_Y = 292;
export const FISHER_X = 168;
export const ROD_TIP_X = 292;
export const ROD_TIP_Y = 178;

export const DAY_START_HOUR = 5.5; // 05:30, first light
export const DAY_END_HOUR = 21.25; // 21:15, lantern time
export const DAY_LENGTH_SECONDS = 300; // one full fishing day in real time
export const DAY_VALUE_GOAL = 780; // coins of fish to earn the day's laurel

export const PHASES = [
  { id: "dawn", label: "Dawn", from: 5.5, to: 8.5 },
  { id: "day", label: "Day", from: 8.5, to: 16.5 },
  { id: "dusk", label: "Dusk", from: 16.5, to: 19.25 },
  { id: "night", label: "Night", from: 19.25, to: 21.25 },
];

export function phaseForHour(hour) {
  for (const phase of PHASES) {
    if (hour >= phase.from && hour < phase.to) return phase;
  }
  return PHASES[PHASES.length - 1];
}

export function formatClock(hour) {
  const totalMinutes = Math.floor(hour * 60);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const mm = String(totalMinutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

// Sky and sea keyframes, interpolated by the hour so dawn melts into night.
export const SKY_KEYFRAMES = [
  { hour: 5.5, top: "#2c3e70", mid: "#c96f5a", low: "#f7c873", seaTop: "#2e7d8c", seaDeep: "#0d3a52", sun: "#ffd98a" },
  { hour: 8.5, top: "#4aa3d8", mid: "#9fd4e8", low: "#eaf6ef", seaTop: "#35a7b8", seaDeep: "#11506e", sun: "#fff3b0" },
  { hour: 13, top: "#3d97d6", mid: "#a5dcf0", low: "#f2f7e8", seaTop: "#2fa8b4", seaDeep: "#0f4c6c", sun: "#fff8c8" },
  { hour: 16.5, top: "#5b7fc0", mid: "#e8a56b", low: "#ffd9a0", seaTop: "#2b8296", seaDeep: "#0e4060", sun: "#ffcf7d" },
  { hour: 18.6, top: "#3a3f78", mid: "#d96a5e", low: "#ffb36b", seaTop: "#256d84", seaDeep: "#0b3350", sun: "#ffab5e" },
  { hour: 19.6, top: "#141c44", mid: "#3a4478", low: "#8a5f7d", seaTop: "#174e66", seaDeep: "#07263e", sun: "#f4ead2" },
  { hour: 21.25, top: "#0a1230", mid: "#1d2a58", low: "#3c4a78", seaTop: "#123f57", seaDeep: "#051c30", sun: "#f4ead2" },
];

export const SPOTS = [
  {
    id: "dock",
    name: "Lantern Dock",
    short: "Dock",
    depthLabel: "shallow shelves",
    unlockCost: 0,
    unlockSpecies: 0,
    castBonus: 0,
    blurb: "Coinfish and ribbonfish under the planks.",
  },
  {
    id: "reef",
    name: "Amber Reef",
    short: "Reef",
    depthLabel: "coral gardens",
    unlockCost: 150,
    unlockSpecies: 0,
    castBonus: 40,
    blurb: "Stonefish hide in the coral heads.",
  },
  {
    id: "abyss",
    name: "The Deep Ledger",
    short: "Deep",
    depthLabel: "the dark trench",
    unlockCost: 420,
    unlockSpecies: 5,
    castBonus: 80,
    blurb: "Lanternfish glow. Something royal waits.",
  },
];

export const ROD_TIERS = [
  { name: "Bamboo Rod", cost: 0, castRange: 470, reelPower: 1.0, blurb: "Grandfather's bamboo. Honest and springy." },
  { name: "Harbor Rod", cost: 140, castRange: 560, reelPower: 1.35, blurb: "Longer casts, steadier reel." },
  { name: "Tidecaller Rod", cost: 340, castRange: 650, reelPower: 1.8, blurb: "Sings when a royal fish runs." },
];

export const LINE_UPGRADE = {
  name: "Braided Line",
  cost: 110,
  tensionBonus: 0.35,
  blurb: "Forgives a longer, harder run.",
};

export const PALETTE = {
  ink: "#20303c",
  paper: "#f7ecd2",
  paperDark: "#ecd9ae",
  wood: "#8a5a38",
  woodDark: "#5f3c24",
  woodLight: "#b07c4e",
  brass: "#d9a441",
  red: "#c8433a",
  teal: "#17707e",
  cream: "#fff8e6",
};
