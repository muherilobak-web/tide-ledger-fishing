// world.js — game state and rules: casting, waiting, the bite, the fight, the day, the shop.

import {
  DAY_END_HOUR,
  DAY_LENGTH_SECONDS,
  DAY_START_HOUR,
  DAY_VALUE_GOAL,
  LINE_UPGRADE,
  PANEL_X,
  ROD_TIERS,
  ROD_TIP_X,
  ROD_TIP_Y,
  SEA_FLOOR_Y,
  SPOTS,
  WATER_SURFACE_Y,
  phaseForHour,
} from "./config.js";
import { createRandom } from "./random.js";
import { BAITS, SPECIES, attractionWeight, baitById, speciesById } from "./species.js";

export function lureYForDepth(depth) {
  return WATER_SURFACE_Y + 26 + depth * (SEA_FLOOR_Y - WATER_SURFACE_Y - 64);
}

// Cast distance as a 0..1 reach: 0 is the shortest drop off the dock edge,
// 1 is the farthest water in the harbor. Charge, rod tier and spot bonus all
// move the landing point, so all three move the reach — and the reach shifts
// which species come to look (see attractionWeight).
export const MIN_CAST_X = ROD_TIP_X + 130;
export const MAX_CAST_X = PANEL_X - 70;
export function castNormForX(x) {
  return Math.min(1, Math.max(0, (x - MIN_CAST_X) / (MAX_CAST_X - MIN_CAST_X)));
}
export function castZoneLabel(castNorm) {
  if (castNorm < 0.34) return "Shallows";
  if (castNorm < 0.7) return "Open water";
  return "Far water";
}

export function createWorld(seed, sound) {
  const rng = createRandom(seed ?? "tide-ledger-day");
  const world = {
    rng,
    sound: sound ?? { play() {}, setMuted() {} },
    mode: "title", // title | ready | charging | flying | waiting | bite | fighting | catchcard | dayend
    shopOpen: false,
    paused: false,
    muted: false,
    time: 0,
    day: 1,
    hour: DAY_START_HOUR + 0.4,
    coins: 40,
    caughtToday: 0,
    dayValue: 0,
    ledger: [], // { speciesId, name, weightKg, value, hour }
    collection: new Set(),
    baitId: "worm",
    unlockedBaits: new Set(["worm"]),
    spotId: "dock",
    unlockedSpots: new Set(["dock"]),
    rodTier: 0,
    hasBraidedLine: false,
    charge: 0,
    chargeDirection: 1,
    castPower: 0,
    castNorm: 0.5, // reach of the current cast, 0..1 (see castNormForX)
    lure: { x: 520, y: WATER_SURFACE_Y, depth: 0.35, vx: 0, vy: 0, flying: false },
    bobberBob: 0,
    waitTimer: 0,
    visitor: null, // the fish coming to inspect the lure
    biteTimer: 0,
    fight: null, // { species, weightKg, value, progress, tension, running, runTimer, fishX, fishY, leap }
    lastCatch: null,
    message: "",
    messageTimer: 0,
    toast: "",
    toastTimer: 0,
    particles: [],
    ambientFish: [],
    bubbles: [],
    gulls: [],
    reelClickTimer: 0,
    holding: false,
    catchCardAt: 0,
  };
  seedAmbientLife(world);
  return world;
}

export function currentPhase(world) {
  return phaseForHour(world.hour);
}

export function currentSpot(world) {
  return SPOTS.find((spot) => spot.id === world.spotId) ?? SPOTS[0];
}

export function maxTension(world) {
  return 1 + (world.hasBraidedLine ? LINE_UPGRADE.tensionBonus : 0);
}

function say(world, message, seconds = 2.6) {
  world.message = message;
  world.messageTimer = seconds;
}

function toast(world, message) {
  world.toast = message;
  world.toastTimer = 3.2;
}

export function seedAmbientLife(world) {
  const rng = world.rng;
  world.ambientFish = [];
  for (let i = 0; i < 11; i += 1) {
    const species = SPECIES[rng.int(0, SPECIES.length - 2)]; // the King never idles in view
    world.ambientFish.push({
      species,
      x: rng.range(330, PANEL_X - 60),
      depth: Math.min(0.95, Math.max(0.06, species.depth + rng.range(-0.14, 0.14))),
      direction: rng.chance(0.5) ? 1 : -1,
      speed: rng.range(14, 34) * species.speed,
      wobble: rng.range(0, Math.PI * 2),
      scale: rng.range(0.55, 0.95),
    });
  }
  world.bubbles = [];
  for (let i = 0; i < 26; i += 1) {
    world.bubbles.push({
      x: rng.range(320, PANEL_X - 30),
      y: rng.range(WATER_SURFACE_Y + 30, SEA_FLOOR_Y),
      radius: rng.range(1.6, 4.6),
      speed: rng.range(9, 26),
    });
  }
  world.gulls = [];
  for (let i = 0; i < 5; i += 1) {
    world.gulls.push({
      x: rng.range(80, PANEL_X - 80),
      y: rng.range(96, 210),
      speed: rng.range(16, 30),
      flap: rng.range(0, Math.PI * 2),
    });
  }
}

function spawnSplash(world, x, y, count, power = 1) {
  for (let i = 0; i < count; i += 1) {
    world.particles.push({
      kind: "drop",
      x,
      y,
      vx: world.rng.range(-90, 90) * power,
      vy: world.rng.range(-190, -40) * power,
      life: world.rng.range(0.35, 0.8),
      age: 0,
      radius: world.rng.range(1.8, 4.2),
    });
  }
  world.particles.push({ kind: "ring", x, y, vx: 0, vy: 0, life: 0.9, age: 0, radius: 6 });
}

function spawnSparkles(world, x, y, count, color) {
  for (let i = 0; i < count; i += 1) {
    world.particles.push({
      kind: "spark",
      x: x + world.rng.range(-50, 50),
      y: y + world.rng.range(-40, 40),
      vx: world.rng.range(-24, 24),
      vy: world.rng.range(-46, -12),
      life: world.rng.range(0.5, 1.1),
      age: 0,
      radius: world.rng.range(2, 4),
      color,
    });
  }
}

// ---------- player actions (called from input.js through main.js) ----------

export function pressAction(world) {
  if (world.paused) return;
  world.holding = true;
  if (world.shopOpen) return;
  switch (world.mode) {
    case "title":
      startDay(world);
      break;
    case "ready":
      world.mode = "charging";
      world.charge = 0;
      world.chargeDirection = 1;
      break;
    case "waiting":
      if (world.visitor && world.visitor.stage === "sniff") {
        scareVisitor(world, "Too soon! It felt the tug and bolted.");
      }
      break;
    case "bite":
      hookFish(world);
      break;
    case "catchcard":
      if (world.time - world.catchCardAt > 0.45) dismissCatchCard(world);
      break;
    case "dayend":
      nextDay(world);
      break;
    default:
      break;
  }
}

export function releaseAction(world) {
  world.holding = false;
  if (world.paused || world.shopOpen) return;
  if (world.mode === "charging") castLine(world);
}

export function adjustLureDepth(world, delta) {
  if (world.mode !== "waiting" && world.mode !== "bite") return;
  world.lure.depth = Math.min(0.97, Math.max(0.04, world.lure.depth + delta));
}

export function selectBait(world, baitId) {
  if (!world.unlockedBaits.has(baitId)) {
    toast(world, `${baitById(baitId).name} is still locked — open the shop [B].`);
    return;
  }
  world.baitId = baitId;
  toast(world, `Bait: ${baitById(baitId).name}`);
  world.sound.play("click");
}

export function selectSpot(world, spotId) {
  if (!world.unlockedSpots.has(spotId)) {
    const spot = SPOTS.find((entry) => entry.id === spotId);
    toast(world, `${spot.name} is locked — open the shop [B].`);
    return;
  }
  if (world.mode === "fighting" || world.mode === "flying") return;
  world.spotId = spotId;
  world.mode = world.mode === "title" ? "title" : "ready";
  world.visitor = null;
  seedAmbientLife(world);
  toast(world, `Spot: ${currentSpot(world).name} — ${currentSpot(world).depthLabel}`);
  world.sound.play("click");
}

export function cycleSpot(world, direction) {
  const unlocked = SPOTS.filter((spot) => world.unlockedSpots.has(spot.id));
  if (unlocked.length < 2) {
    toast(world, "Only the dock is open. Earn coins to unlock more water [B].");
    return;
  }
  const index = unlocked.findIndex((spot) => spot.id === world.spotId);
  const next = unlocked[(index + direction + unlocked.length) % unlocked.length];
  selectSpot(world, next.id);
}

export function toggleShop(world) {
  if (world.mode === "fighting" || world.mode === "flying" || world.mode === "bite") {
    toast(world, "Not while a fish is on the line!");
    return;
  }
  if (world.mode === "charging" && !world.shopOpen) {
    toast(world, "Finish the cast first!");
    return;
  }
  world.shopOpen = !world.shopOpen;
  world.sound.play("click");
}

export function buyUpgrade(world, kind, id) {
  if (kind === "rod") {
    const nextTier = world.rodTier + 1;
    if (nextTier >= ROD_TIERS.length) return toast(world, "Your rod is already the Tidecaller.");
    const rod = ROD_TIERS[nextTier];
    if (world.coins < rod.cost) return toast(world, `Need ${rod.cost} coins for the ${rod.name}.`);
    world.coins -= rod.cost;
    world.rodTier = nextTier;
    toast(world, `Bought the ${rod.name}! Longer casts, stronger reel.`);
  } else if (kind === "line") {
    if (world.hasBraidedLine) return toast(world, "Braided line already fitted.");
    if (world.coins < LINE_UPGRADE.cost) return toast(world, `Need ${LINE_UPGRADE.cost} coins for braided line.`);
    world.coins -= LINE_UPGRADE.cost;
    world.hasBraidedLine = true;
    toast(world, "Braided line fitted. The line forgives harder runs.");
  } else if (kind === "bait") {
    const bait = baitById(id);
    if (world.unlockedBaits.has(id)) return selectBait(world, id);
    if (world.coins < bait.cost) return toast(world, `Need ${bait.cost} coins for ${bait.name}.`);
    world.coins -= bait.cost;
    world.unlockedBaits.add(id);
    world.baitId = id;
    toast(world, `${bait.name} unlocked and tied on.`);
  } else if (kind === "spot") {
    const spot = SPOTS.find((entry) => entry.id === id);
    if (!spot || world.unlockedSpots.has(id)) return;
    if (spot.unlockSpecies > 0 && world.collection.size < spot.unlockSpecies) {
      return toast(world, `${spot.name} opens after ${spot.unlockSpecies} species in your collection.`);
    }
    if (world.coins < spot.unlockCost) return toast(world, `Need ${spot.unlockCost} coins to open ${spot.name}.`);
    world.coins -= spot.unlockCost;
    world.unlockedSpots.add(id);
    toast(world, `${spot.name} is open water now. Press Q/E to sail there.`);
  }
  world.sound.play("coin");
}

export function togglePause(world) {
  world.paused = !world.paused;
  toast(world, world.paused ? "Paused. Press P to keep fishing." : "Back to the water.");
}

export function toggleMute(world) {
  world.muted = !world.muted;
  world.sound.setMuted(world.muted);
  toast(world, world.muted ? "Sound off." : "Sound on.");
}

export function startDay(world) {
  world.mode = "ready";
  say(world, "Hold SPACE to charge, release to cast!", 3.4);
  world.sound.play("click");
}

export function restartDay(world) {
  if (world.mode === "fighting") {
    toast(world, "Not while a fish is on the line!");
    return;
  }
  world.hour = DAY_START_HOUR + 0.4;
  world.caughtToday = 0;
  world.dayValue = 0;
  world.ledger = [];
  world.mode = "ready";
  world.shopOpen = false;
  world.visitor = null;
  world.fight = null;
  say(world, "A fresh morning. The ledger page is blank.", 3);
}

function nextDay(world) {
  world.day += 1;
  restartDay(world);
  say(world, `Day ${world.day}. Upgrades and collection kept.`, 3.4);
}

export function dayRank(world) {
  const speciesCount = world.collection.size;
  if (world.dayValue >= DAY_VALUE_GOAL && speciesCount >= 7) return "Harbor Legend";
  if (world.dayValue >= DAY_VALUE_GOAL) return "Master of the Tide";
  if (world.dayValue >= 460) return "Seasoned Angler";
  if (world.dayValue >= 260) return "Steady Fisher";
  if (world.dayValue >= 110) return "Dock Apprentice";
  return "Patient Dreamer";
}

// ---------- casting, waiting, biting ----------

function castLine(world) {
  const rod = ROD_TIERS[world.rodTier];
  const spot = currentSpot(world);
  world.castPower = world.charge;
  const targetX = Math.min(MAX_CAST_X, MIN_CAST_X + world.charge * (rod.castRange + spot.castBonus));
  world.castNorm = castNormForX(targetX);
  world.lure.x = ROD_TIP_X;
  world.lure.y = ROD_TIP_Y;
  world.lure.targetX = targetX;
  world.lure.flightTime = 0;
  world.lure.flightDuration = 0.55 + world.charge * 0.35;
  world.lure.flying = true;
  world.mode = "flying";
  world.sound.play("cast");
}

function landLure(world) {
  world.lure.flying = false;
  world.lure.y = WATER_SURFACE_Y;
  world.mode = "waiting";
  world.waitTimer = world.rng.range(1.6, 4.2);
  world.visitor = null;
  spawnSplash(world, world.lure.x, WATER_SURFACE_Y + 2, 16, 0.8);
  world.sound.play("plop");
  const zone = castZoneLabel(world.castNorm);
  const hint = world.castNorm >= 0.7 ? "bigger fish cruise here" : world.castNorm < 0.34 ? "small surface fish" : "a fair mix swims here";
  say(world, `${zone} — ${hint}. ↑/↓ sets lure depth.`, 2.6);
}

function inviteVisitor(world) {
  const context = {
    spotId: world.spotId,
    phaseId: currentPhase(world).id,
    baitId: world.baitId,
    lureDepth: world.lure.depth,
    castNorm: world.castNorm,
  };
  const entries = SPECIES.map((species) => ({ species, weight: attractionWeight(species, context) }));
  const chosen = world.rng.weighted(entries);
  if (!chosen) return;
  const species = chosen.species;
  const fromLeft = world.rng.chance(0.5);
  world.visitor = {
    species,
    stage: "approach", // approach -> sniff -> bite
    x: world.lure.x + (fromLeft ? -190 : 190),
    y: lureYForDepth(species.depth),
    sniffTimer: world.rng.range(1.1, 2.2),
    circle: world.rng.range(0, Math.PI * 2),
  };
}

function scareVisitor(world, message) {
  if (world.visitor) spawnSplash(world, world.visitor.x, WATER_SURFACE_Y + 4, 8, 0.6);
  world.visitor = null;
  world.mode = "waiting";
  world.waitTimer = world.rng.range(2.4, 5);
  say(world, message, 2.6);
  world.sound.play("escape");
}

function startBite(world) {
  world.mode = "bite";
  world.biteTimer = 1.05; // a fair hook window
  world.bobberBob = 1;
  spawnSplash(world, world.lure.x, WATER_SURFACE_Y + 2, 10, 0.7);
  world.sound.play("bite");
}

function hookFish(world) {
  const visitor = world.visitor;
  if (!visitor) return;
  const species = visitor.species;
  const sizeRoll = Math.pow(world.rng.next(), 1.6); // big ones are rare
  const weightKg = species.weightKg[0] + sizeRoll * (species.weightKg[1] - species.weightKg[0]);
  const sizeFactor = 0.62 + sizeRoll * 0.95;
  const value = Math.max(4, Math.round(species.baseValue * sizeFactor));
  world.fight = {
    species,
    weightKg,
    value,
    progress: 0.08,
    tension: 0.35,
    running: false,
    runTimer: world.rng.range(1.4, 2.6),
    runDuration: 0,
    telegraph: 0,
    fishX: world.lure.x,
    fishY: lureYForDepth(Math.min(species.depth, 0.5)),
    leap: 0,
    splashTimer: 0,
  };
  world.visitor = null;
  world.mode = "fighting";
  say(world, `Hooked! Hold to reel — release when it runs!`, 2.8);
  world.sound.play("hook");
  spawnSplash(world, world.fight.fishX, WATER_SURFACE_Y + 2, 22, 1.1);
}

// ---------- the fight ----------

function updateFight(world, dt) {
  const fight = world.fight;
  const rod = ROD_TIERS[world.rodTier];
  const strength = fight.species.strength;

  // Run cycle: calm -> telegraph (tail beats, line sings) -> run -> calm.
  fight.runTimer -= dt;
  if (!fight.running && fight.telegraph <= 0 && fight.runTimer <= 0) {
    fight.telegraph = 0.55;
  }
  if (fight.telegraph > 0) {
    fight.telegraph -= dt;
    if (fight.telegraph <= 0) {
      fight.running = true;
      fight.runDuration = world.rng.range(0.9, 1.7) * (0.7 + strength * 0.4);
      world.sound.play("run");
    }
  }
  if (fight.running) {
    fight.runDuration -= dt;
    if (fight.runDuration <= 0) {
      fight.running = false;
      fight.runTimer = world.rng.range(1.6, 3.2) / (0.6 + strength * 0.5);
    }
  }

  if (world.holding) {
    const reelRate = 0.16 * rod.reelPower / (0.55 + strength * 0.75);
    fight.progress += reelRate * dt * (fight.running ? 0.25 : 1);
    fight.tension += dt * (fight.running ? 0.85 * strength + 0.35 : 0.16 + strength * 0.1);
    world.reelClickTimer -= dt;
    if (world.reelClickTimer <= 0) {
      world.reelClickTimer = 0.09;
      world.sound.play("reel");
    }
  } else {
    fight.tension -= dt * 0.85;
    fight.progress -= dt * (fight.running ? 0.055 * strength : 0.008);
  }
  fight.tension = Math.max(0.05, fight.tension);
  fight.progress = Math.min(1, Math.max(0, fight.progress));

  // The fish is dragged toward the dock as progress grows, and thrashes near the surface.
  const farX = Math.min(PANEL_X - 90, world.lure.x);
  const nearX = 372;
  fight.fishX = farX + (nearX - farX) * fight.progress + Math.sin(world.time * 2.2) * 14;
  const baseY = lureYForDepth(Math.min(fight.species.depth, 0.42));
  fight.fishY = baseY + Math.sin(world.time * 3.1) * 16 - fight.progress * 46;
  fight.leap = Math.max(0, fight.leap - dt * 1.6);
  if (world.rng.chance(dt * (fight.running ? 1.4 : 0.5))) fight.leap = 1;
  fight.splashTimer -= dt;
  if (fight.splashTimer <= 0) {
    fight.splashTimer = fight.running ? 0.16 : 0.34;
    spawnSplash(world, fight.fishX, WATER_SURFACE_Y + 3, fight.running ? 9 : 5, 0.8);
  }

  if (fight.tension >= maxTension(world)) {
    world.fight = null;
    world.mode = "ready";
    say(world, "Snap! The line gave way. Release while it runs!", 3.2);
    world.sound.play("snap");
    return;
  }
  if (fight.progress >= 1) landCatch(world);
}

function landCatch(world) {
  const fight = world.fight;
  const isNewSpecies = !world.collection.has(fight.species.id);
  world.collection.add(fight.species.id);
  world.caughtToday += 1;
  world.dayValue += fight.value;
  world.coins += fight.value; // sold at the dock the moment it lands
  world.ledger.unshift({
    speciesId: fight.species.id,
    name: fight.species.name,
    weightKg: fight.weightKg,
    value: fight.value,
    hour: world.hour,
    isNewSpecies,
  });
  world.lastCatch = {
    species: fight.species,
    weightKg: fight.weightKg,
    value: fight.value,
    isNewSpecies,
  };
  world.fight = null;
  world.mode = "catchcard";
  world.catchCardAt = world.time;
  spawnSplash(world, 420, WATER_SURFACE_Y + 2, 30, 1.25);
  spawnSparkles(world, 560, 330, 22, "#ffd98a");
  world.sound.play("catch");
  world.sound.play("coin");
}

function dismissCatchCard(world) {
  world.mode = "ready";
  world.lastCatch = null;
  say(world, "Cast again — the tide is generous.", 2.2);
}

// ---------- per-frame update ----------

export function updateWorld(world, dt) {
  if (world.paused) return;
  world.time += dt;
  if (world.messageTimer > 0) world.messageTimer -= dt;
  if (world.toastTimer > 0) world.toastTimer -= dt;

  // The shop freezes the harbor: the day clock stops and a waiting visitor
  // holds its position, so browsing upgrades never costs fishing time.
  if (world.shopOpen) {
    updateAmbient(world, dt);
    updateParticles(world, dt);
    return;
  }

  // The day clock runs whenever the harbor is open.
  if (world.mode !== "title" && world.mode !== "dayend") {
    world.hour += dt * ((DAY_END_HOUR - DAY_START_HOUR) / DAY_LENGTH_SECONDS);
    if (world.hour >= DAY_END_HOUR && world.mode !== "fighting" && world.mode !== "catchcard") {
      world.hour = DAY_END_HOUR;
      world.mode = "dayend";
      world.shopOpen = false;
      world.sound.play("dayend");
    }
  }

  updateAmbient(world, dt);
  updateParticles(world, dt);

  switch (world.mode) {
    case "charging":
      world.charge += world.chargeDirection * dt * 1.0;
      if (world.charge >= 1) {
        world.charge = 1;
        world.chargeDirection = -1;
      }
      if (world.charge <= 0.04 && world.chargeDirection < 0) world.chargeDirection = 1;
      break;
    case "flying": {
      world.lure.flightTime += dt;
      const t = Math.min(1, world.lure.flightTime / world.lure.flightDuration);
      world.lure.x = ROD_TIP_X + (world.lure.targetX - ROD_TIP_X) * t;
      const arc = Math.sin(t * Math.PI) * (120 + world.castPower * 130);
      world.lure.y = ROD_TIP_Y + (WATER_SURFACE_Y - ROD_TIP_Y) * t - arc;
      if (t >= 1) landLure(world);
      break;
    }
    case "waiting":
      world.bobberBob = Math.max(0, world.bobberBob - dt * 2);
      if (!world.visitor) {
        world.waitTimer -= dt;
        if (world.waitTimer <= 0) inviteVisitor(world);
      } else {
        updateVisitor(world, dt);
      }
      break;
    case "bite":
      world.biteTimer -= dt;
      world.bobberBob = 1;
      if (world.visitor) {
        world.visitor.x = world.lure.x + Math.sin(world.time * 26) * 7;
        world.visitor.y = lureYForDepth(world.lure.depth) + 16;
      }
      if (world.biteTimer <= 0) scareVisitor(world, "It spat the hook and vanished. Watch for the !");
      break;
    case "fighting":
      updateFight(world, dt);
      break;
    default:
      break;
  }
}

function updateVisitor(world, dt) {
  const visitor = world.visitor;
  const lureY = lureYForDepth(world.lure.depth);
  if (visitor.stage === "approach") {
    const targetX = world.lure.x + (visitor.x < world.lure.x ? -64 : 64);
    const dx = targetX - visitor.x;
    const dy = lureY + 22 - visitor.y;
    const step = 95 * visitor.species.speed * dt;
    const distance = Math.hypot(dx, dy) || 1;
    visitor.x += (dx / distance) * Math.min(step, Math.abs(dx));
    visitor.y += (dy / distance) * Math.min(step, Math.abs(dy));
    if (Math.abs(dx) < 8 && Math.abs(dy) < 10) visitor.stage = "sniff";
  } else if (visitor.stage === "sniff") {
    visitor.circle += dt * 2.4;
    visitor.x = world.lure.x + Math.cos(visitor.circle) * 52;
    visitor.y = lureY + 26 + Math.sin(visitor.circle * 1.7) * 12;
    visitor.sniffTimer -= dt;
    if (world.rng.chance(dt * 2.2)) {
      world.particles.push({
        kind: "ring", x: world.lure.x, y: WATER_SURFACE_Y + 2,
        vx: 0, vy: 0, life: 0.8, age: 0, radius: 4,
      });
    }
    if (visitor.sniffTimer <= 0) {
      visitor.stage = "bite";
      startBite(world);
    }
  }
}

function updateAmbient(world, dt) {
  for (const fish of world.ambientFish) {
    fish.x += fish.direction * fish.speed * dt;
    fish.wobble += dt * 3;
    if (fish.x > PANEL_X - 40) fish.direction = -1;
    if (fish.x < 330) fish.direction = 1;
  }
  for (const bubble of world.bubbles) {
    bubble.y -= bubble.speed * dt;
    bubble.x += Math.sin(world.time * 2 + bubble.y * 0.05) * 6 * dt;
    if (bubble.y < WATER_SURFACE_Y + 14) {
      bubble.y = SEA_FLOOR_Y - world.rng.range(0, 40);
      bubble.x = world.rng.range(330, PANEL_X - 40);
    }
  }
  for (const gull of world.gulls) {
    gull.x += gull.speed * dt;
    gull.flap += dt * 7;
    if (gull.x > PANEL_X + 30) gull.x = -30;
  }
}

function updateParticles(world, dt) {
  for (const particle of world.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    if (particle.kind === "drop") particle.vy += 620 * dt;
    if (particle.kind === "ring") particle.radius += 46 * dt;
  }
  world.particles = world.particles.filter((particle) => particle.age < particle.life);
}

export { BAITS, SPOTS, ROD_TIERS, LINE_UPGRADE, DAY_VALUE_GOAL, baitById, speciesById };
