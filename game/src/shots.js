// shots.js — deterministic screenshot poses (?shot=cover&seed=7). Each pose fills a believable
// mid-game state through the same world fields real play uses; nothing is painted over the render.

import { createRandom } from "./random.js";
import { speciesById } from "./species.js";
import { seedAmbientLife } from "./world.js";

function addLedger(world, entries) {
  world.ledger = entries.map(([speciesId, weightKg, value]) => ({
    speciesId,
    name: speciesById(speciesId).name,
    weightKg,
    value,
    hour: world.hour,
    isNewSpecies: false,
  }));
  for (const [speciesId] of entries) world.collection.add(speciesId);
}

function freezeSplashes(world, x, y, count, rng) {
  for (let i = 0; i < count; i += 1) {
    world.particles.push({
      kind: "drop",
      x: x + rng.range(-70, 70),
      y: y - rng.range(0, 46),
      vx: rng.range(-60, 60),
      vy: rng.range(-120, -20),
      life: 1,
      age: rng.range(0.05, 0.4),
      radius: rng.range(2, 4.6),
    });
  }
  world.particles.push({ kind: "ring", x, y: y + 4, vx: 0, vy: 0, life: 1, age: 0.35, radius: 34 });
  world.particles.push({ kind: "ring", x: x - 60, y: y + 6, vx: 0, vy: 0, life: 1, age: 0.55, radius: 22 });
}

export const SHOT_NAMES = ["cover", "title", "shop", "catch"];

export function applyShotPose(world, shotName, seed) {
  const rng = createRandom(`shot-${shotName}-${seed}`);
  world.rng = createRandom(`world-${shotName}-${seed}`);
  world.time = 42.5;
  world.paused = false;
  world.shopOpen = false;
  world.message = "";
  world.messageTimer = 0;
  world.toast = "";
  world.toastTimer = 0;
  world.particles = [];
  seedAmbientLife(world);

  if (shotName === "title") {
    world.mode = "title";
    world.hour = 6.15; // dawn
    world.day = 1;
    world.coins = 40;
    world.caughtToday = 0;
    world.dayValue = 0;
    world.ledger = [];
    world.collection = new Set();
    world.spotId = "dock";
    return true;
  }

  if (shotName === "shop") {
    world.mode = "ready";
    world.shopOpen = true;
    world.hour = 11.35; // late morning
    world.day = 2;
    world.coins = 520;
    world.caughtToday = 9;
    world.dayValue = 542;
    world.rodTier = 1;
    world.hasBraidedLine = true;
    world.unlockedBaits = new Set(["worm", "shrimp"]);
    world.baitId = "shrimp";
    world.unlockedSpots = new Set(["dock", "reef"]);
    world.spotId = "reef";
    addLedger(world, [
      ["sailfish", 7.4, 168],
      ["stonefish", 3.1, 74],
      ["cometfish", 1.8, 71],
      ["ribbonfish", 1.2, 33],
      ["moonfish", 2.2, 88],
      ["coinfish", 0.6, 16],
    ]);
    world.collection.add("glass eel");
    return true;
  }

  if (shotName === "catch") {
    world.mode = "catchcard";
    world.hour = 20.65; // night, stars and lantern light
    world.day = 3;
    world.coins = 880;
    world.caughtToday = 11;
    world.dayValue = 838;
    world.rodTier = 2;
    world.hasBraidedLine = true;
    world.unlockedBaits = new Set(["worm", "shrimp", "glow"]);
    world.baitId = "glow";
    world.unlockedSpots = new Set(["dock", "reef", "abyss"]);
    world.spotId = "abyss";
    addLedger(world, [
      ["lanternfish", 1.6, 186],
      ["moonfish", 2.6, 96],
      ["glass eel", 0.9, 118],
      ["sailfish", 8.2, 184],
      ["cometfish", 2.0, 78],
    ]);
    world.collection.add("coinfish");
    world.collection.add("ribbonfish");
    world.collection.add("stonefish");
    world.lastCatch = {
      species: speciesById("lanternfish"),
      weightKg: 1.6,
      value: 186,
      isNewSpecies: true,
    };
    world.catchCardAt = world.time - 0.55; // mid-leap beside the card
    freezeSplashes(world, 300, 300, 26, rng);
    return true;
  }

  // Default and "cover": a dusk fight with a big sailfish on a taut line.
  world.mode = "fighting";
  world.hour = 18.55; // dusk
  world.day = 2;
  world.coins = 386;
  world.caughtToday = 7;
  world.dayValue = 458;
  world.rodTier = 1;
  world.hasBraidedLine = true;
  world.unlockedBaits = new Set(["worm", "shrimp"]);
  world.baitId = "shrimp";
  world.unlockedSpots = new Set(["dock", "reef"]);
  world.spotId = "reef";
  addLedger(world, [
    ["cometfish", 1.9, 76],
    ["stonefish", 2.8, 66],
    ["moonfish", 2.4, 92],
    ["ribbonfish", 1.4, 38],
    ["coinfish", 0.7, 18],
  ]);
  world.collection.add("sailfish");
  world.holding = true;
  world.lure.x = 716;
  world.lure.depth = 0.2;
  world.fight = {
    species: speciesById("sailfish"),
    weightKg: 8.6,
    value: 196,
    progress: 0.52,
    tension: 0.94, // of 1.35 max with braided line: high but holding
    running: false,
    runTimer: 2,
    runDuration: 0,
    telegraph: 0,
    fishX: 618,
    fishY: 348,
    leap: 0.55,
    splashTimer: 1,
  };
  // Ambient fish placed by hand for the cover: low and to the edges, clear of
  // the hooked sailfish and the taut line, so the fight reads at a glance.
  world.ambientFish = [
    ["cometfish", 862, 432, 0.65, -1],
    ["ribbonfish", 796, 486, 0.8, -1],
    ["coinfish", 448, 500, 0.9, 1],
    ["ribbonfish", 612, 528, 0.7, 1],
    ["stonefish", 700, 592, 0.95, 1],
    ["stonefish", 856, 604, 0.8, -1],
    ["moonfish", 486, 612, 0.75, -1],
  ].map(([speciesId, x, y, scale, direction]) => ({
    species: speciesById(speciesId),
    x,
    depth: (y - 328) / 322, // lureYForDepth inverse, so the fish sits at y
    direction,
    speed: 20,
    wobble: x * 0.01,
    scale,
  }));
  world.message = "Hold to reel — release when it runs!";
  world.messageTimer = 5;
  freezeSplashes(world, 618, 300, 30, rng);
  return true;
}
