// render.js — draws the harbor: dawn sky, cross-section sea, dock, fisher, fish, line and panels.

import {
  DAY_VALUE_GOAL,
  DOCK_Y,
  FISHER_X,
  LINE_UPGRADE,
  PALETTE,
  PANEL_X,
  ROD_TIERS,
  ROD_TIP_X,
  ROD_TIP_Y,
  SEA_FLOOR_Y,
  SKY_KEYFRAMES,
  SPOTS,
  TOP_BAR_HEIGHT,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  WATER_SURFACE_Y,
  formatClock,
} from "./config.js";
import { BAITS, SPECIES, baitById } from "./species.js";
import { castNormForX, castZoneLabel, currentPhase, currentSpot, lureYForDepth, maxTension } from "./world.js";

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Segoe UI', Verdana, Geneva, sans-serif";

// ---------- small drawing helpers ----------

function roundedRect(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
}

function fillRounded(ctx, x, y, w, h, radius, color) {
  roundedRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

function text(ctx, value, x, y, { font = `700 20px ${SANS}`, color = PALETTE.ink, align = "left", baseline = "middle" } = {}) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(value, x, y);
}

function hexToRgb(color) {
  if (color.startsWith("rgb")) return color.match(/\d+/g).slice(0, 3).map(Number);
  const value = parseInt(color.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function mixColor(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const mixed = ca.map((channel, i) => Math.round(channel + (cb[i] - channel) * t));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

export function skyColorsForHour(hour) {
  const frames = SKY_KEYFRAMES;
  if (hour <= frames[0].hour) return frames[0];
  for (let i = 1; i < frames.length; i += 1) {
    if (hour <= frames[i].hour) {
      const a = frames[i - 1];
      const b = frames[i];
      const t = (hour - a.hour) / (b.hour - a.hour);
      return {
        top: mixColor(a.top, b.top, t),
        mid: mixColor(a.mid, b.mid, t),
        low: mixColor(a.low, b.low, t),
        seaTop: mixColor(a.seaTop, b.seaTop, t),
        seaDeep: mixColor(a.seaDeep, b.seaDeep, t),
        sun: mixColor(a.sun, b.sun, t),
      };
    }
  }
  return frames[frames.length - 1];
}

function darknessForHour(hour) {
  if (hour < 7) return 0.35;
  if (hour < 17.5) return 0;
  if (hour < 19.4) return (hour - 17.5) / 1.9 * 0.55;
  return 0.72;
}

// ---------- clickable buttons (shared by drawing and input) ----------

export function panelButtons(world) {
  const buttons = [];
  BAITS.forEach((bait, index) => {
    buttons.push({
      id: `bait:${bait.id}`, kind: "bait", value: bait.id,
      x: 958 + index * 104, y: 440, w: 98, h: 48,
      label: bait.short,
      active: world.baitId === bait.id,
      locked: !world.unlockedBaits.has(bait.id),
    });
  });
  SPOTS.forEach((spot, index) => {
    buttons.push({
      id: `spot:${spot.id}`, kind: "spot", value: spot.id,
      x: 958 + index * 104, y: 522, w: 98, h: 48,
      label: spot.short,
      active: world.spotId === spot.id,
      locked: !world.unlockedSpots.has(spot.id),
    });
  });
  buttons.push({
    id: "shop", kind: "shop", x: 958, y: 606, w: 306, h: 52,
    label: world.shopOpen ? "Close Shop  [B]" : "Shop & Ledger  [B]",
    active: world.shopOpen, locked: false,
  });
  return buttons;
}

export function shopButtons(world) {
  if (!world.shopOpen) return [];
  const buttons = [];
  const rows = [
    { kind: "rod", value: "", y: 196 },
    { kind: "line", value: "", y: 268 },
    { kind: "bait", value: "shrimp", y: 340 },
    { kind: "bait", value: "glow", y: 412 },
    { kind: "spot", value: "reef", y: 484 },
    { kind: "spot", value: "abyss", y: 556 },
  ];
  for (const row of rows) {
    buttons.push({ id: `buy:${row.kind}:${row.value}`, kind: "buy", buyKind: row.kind, value: row.value, x: 884, y: row.y, w: 118, h: 52 });
  }
  buttons.push({ id: "shop-close", kind: "shop", x: 1176, y: 92, w: 72, h: 40, label: "✕" });
  return buttons;
}

export function overlayButtons(world) {
  if (world.mode === "title") {
    return [{ id: "start", kind: "press", x: 331, y: 468, w: 280, h: 64, label: "▶  Start Fishing" }];
  }
  if (world.mode === "catchcard") {
    return [{ id: "continue", kind: "press", x: 496, y: 566, w: 250, h: 54, label: "Keep Fishing  ↵" }];
  }
  if (world.mode === "dayend") {
    return [{ id: "nextday", kind: "press", x: 331, y: 540, w: 280, h: 60, label: "Next Day  ↵" }];
  }
  return [];
}

export function allButtons(world) {
  return [...overlayButtons(world), ...shopButtons(world), ...panelButtons(world)];
}

function drawButton(ctx, button, { fontSize = 19 } = {}) {
  fillRounded(ctx, button.x, button.y, button.w, button.h, 10, button.active ? PALETTE.teal : button.locked ? "#d8c9a4" : "#fff3d6");
  ctx.strokeStyle = button.active ? "#0d4a54" : PALETTE.wood;
  ctx.lineWidth = 2.5;
  roundedRect(ctx, button.x, button.y, button.w, button.h, 10);
  ctx.stroke();
  text(ctx, button.locked ? `🔒 ${button.label}` : button.label, button.x + button.w / 2, button.y + button.h / 2 + 1, {
    font: `800 ${fontSize}px ${SANS}`,
    color: button.active ? "#ffffff" : button.locked ? "#8a7648" : PALETTE.ink,
    align: "center",
  });
}

// ---------- fish drawing ----------

export function drawFish(ctx, species, x, y, scale, direction, time, { alpha = 1, rotation = 0 } = {}) {
  const length = species.length * scale;
  const height = species.height * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(direction, 1);
  const wag = Math.sin(time * 6 + x * 0.02) * height * 0.16;

  // Tail fin.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-length * 0.38, 0);
  ctx.quadraticCurveTo(-length * 0.62, -height * 0.72 + wag, -length * 0.66, -height * 0.78 + wag);
  ctx.quadraticCurveTo(-length * 0.52, wag * 0.4, -length * 0.66, height * 0.78 + wag);
  ctx.quadraticCurveTo(-length * 0.6, height * 0.6 + wag, -length * 0.38, 0);
  ctx.fill();

  // Sail fin for the sailfish, crown spikes for the King.
  if (species.pattern === "sail") {
    ctx.fillStyle = species.fin;
    ctx.beginPath();
    ctx.moveTo(-length * 0.3, -height * 0.3);
    ctx.quadraticCurveTo(-length * 0.04, -height * 1.18, length * 0.26, -height * 0.38);
    ctx.quadraticCurveTo(0, -height * 0.56, -length * 0.3, -height * 0.3);
    ctx.fill();
    // Ribs fanning through the sail, so it reads as a sail rather than a fin.
    ctx.strokeStyle = "rgba(160,205,245,0.55)";
    ctx.lineWidth = Math.max(1.4, height * 0.035);
    for (let rib = 0; rib < 4; rib += 1) {
      const ribX = -length * 0.2 + rib * length * 0.13;
      ctx.beginPath();
      ctx.moveTo(ribX, -height * 0.38);
      ctx.quadraticCurveTo(ribX + length * 0.03, -height * 0.78, ribX + length * 0.07, -height * (1.02 - rib * 0.13));
      ctx.stroke();
    }
  }
  if (species.pattern === "royal") {
    ctx.fillStyle = "#d9a441";
    for (let i = 0; i < 4; i += 1) {
      const spikeX = -length * 0.1 + i * length * 0.13;
      ctx.beginPath();
      ctx.moveTo(spikeX, -height * 0.42);
      ctx.lineTo(spikeX + length * 0.05, -height * 0.95);
      ctx.lineTo(spikeX + length * 0.1, -height * 0.42);
      ctx.fill();
    }
  }

  // Body.
  const bodyGradient = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
  bodyGradient.addColorStop(0, species.body);
  bodyGradient.addColorStop(0.72, species.body);
  bodyGradient.addColorStop(1, species.belly);
  ctx.fillStyle = bodyGradient;
  ctx.beginPath();
  ctx.moveTo(length * 0.5, 0);
  ctx.quadraticCurveTo(length * 0.28, -height * 0.58, -length * 0.08, -height * 0.5);
  ctx.quadraticCurveTo(-length * 0.42, -height * 0.36, -length * 0.46, 0);
  ctx.quadraticCurveTo(-length * 0.42, height * 0.36, -length * 0.08, height * 0.5);
  ctx.quadraticCurveTo(length * 0.3, height * 0.56, length * 0.5, 0);
  ctx.fill();

  // Patterns, clipped to the body.
  ctx.save();
  ctx.clip();
  if (species.pattern === "bands" || species.pattern === "royal") {
    ctx.fillStyle = species.pattern === "royal" ? "#d9a441" : "rgba(255,240,210,0.75)";
    for (let i = 0; i < 4; i += 1) {
      const bandX = -length * 0.3 + i * length * 0.19;
      ctx.beginPath();
      ctx.ellipse(bandX, 0, length * 0.045, height * 0.62, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === "spots") {
    ctx.fillStyle = "rgba(46,30,80,0.55)";
    const spots = [[-0.25, -0.15], [-0.05, 0.12], [0.14, -0.2], [0.28, 0.08], [-0.14, 0.28]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.arc(sx * length, sy * height, height * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === "stripe" || species.pattern === "sail") {
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.beginPath();
    ctx.ellipse(0, -height * 0.08, length * 0.48, height * 0.13, -0.06, 0, Math.PI * 2);
    ctx.fill();
  } else if (species.pattern === "coin") {
    ctx.strokeStyle = "#f2c14e";
    ctx.lineWidth = Math.max(2, height * 0.09);
    ctx.beginPath();
    ctx.arc(-length * 0.02, 0, height * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  } else if (species.pattern === "crescent") {
    ctx.fillStyle = "#f2c14e";
    ctx.beginPath();
    ctx.arc(0, -height * 0.05, height * 0.34, Math.PI * 0.35, Math.PI * 1.65);
    ctx.arc(length * 0.09, -height * 0.05, height * 0.28, Math.PI * 1.55, Math.PI * 0.45, true);
    ctx.fill();
  } else if (species.pattern === "lantern" || species.pattern === "eel") {
    ctx.fillStyle = "rgba(157,242,200,0.9)";
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(-length * 0.3 + i * length * 0.16, height * 0.16, Math.max(2, height * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Pectoral fin, gill, eye, mouth.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.ellipse(length * 0.08, height * 0.22, length * 0.13, height * 0.2, 0.7 + wag * 0.01, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(20,35,45,0.35)";
  ctx.lineWidth = Math.max(1.6, height * 0.045);
  ctx.beginPath();
  ctx.arc(length * 0.3, 0, height * 0.42, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(length * 0.36, -height * 0.14, Math.max(3, height * 0.13), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#16242e";
  ctx.beginPath();
  ctx.arc(length * 0.39, -height * 0.14, Math.max(1.8, height * 0.075), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(20,35,45,0.55)";
  ctx.beginPath();
  ctx.arc(length * 0.47, height * 0.08, height * 0.11, 0.4, 2.2);
  ctx.stroke();

  // The lanternfish carries its light on a stalk.
  if (species.pattern === "lantern") {
    ctx.strokeStyle = species.fin;
    ctx.lineWidth = Math.max(2, height * 0.06);
    ctx.beginPath();
    ctx.moveTo(length * 0.3, -height * 0.4);
    ctx.quadraticCurveTo(length * 0.52, -height * 0.95, length * 0.68, -height * 0.72);
    ctx.stroke();
    const glow = ctx.createRadialGradient(length * 0.7, -height * 0.7, 1, length * 0.7, -height * 0.7, height * 0.85);
    glow.addColorStop(0, "rgba(190,255,225,0.95)");
    glow.addColorStop(0.35, "rgba(120,240,200,0.55)");
    glow.addColorStop(1, "rgba(120,240,200,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(length * 0.7, -height * 0.7, height * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- scenery ----------

function drawSky(ctx, world, colors) {
  const sky = ctx.createLinearGradient(0, TOP_BAR_HEIGHT, 0, WATER_SURFACE_Y);
  sky.addColorStop(0, colors.top);
  sky.addColorStop(0.55, colors.mid);
  sky.addColorStop(1, colors.low);
  ctx.fillStyle = sky;
  ctx.fillRect(0, TOP_BAR_HEIGHT, PANEL_X, WATER_SURFACE_Y - TOP_BAR_HEIGHT);

  const darkness = darknessForHour(world.hour);
  if (darkness > 0.12) {
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 70; i += 1) {
      const sx = ((i * 137.5) % PANEL_X);
      const sy = TOP_BAR_HEIGHT + 14 + ((i * 89.3) % 170);
      ctx.globalAlpha = darkness * (0.35 + ((i * 7) % 10) / 16);
      ctx.beginPath();
      ctx.arc(sx, sy, i % 9 === 0 ? 2.1 : 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun by day, moon by night, both travelling the same arc.
  const dayT = Math.min(1, Math.max(0, (world.hour - 5.5) / 15.75));
  const orbX = 120 + dayT * 700;
  const orbY = 268 - Math.sin(dayT * Math.PI) * 150;
  const isNight = world.hour >= 19.25;
  const halo = ctx.createRadialGradient(orbX, orbY, 4, orbX, orbY, 92);
  halo.addColorStop(0, isNight ? "rgba(240,240,220,0.5)" : "rgba(255,220,150,0.75)");
  halo.addColorStop(1, "rgba(255,220,150,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(orbX, orbY, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.sun;
  ctx.beginPath();
  ctx.arc(orbX, orbY, isNight ? 25 : 34, 0, Math.PI * 2);
  ctx.fill();
  if (isNight) {
    ctx.fillStyle = "rgba(190,195,210,0.7)";
    ctx.beginPath();
    ctx.arc(orbX - 8, orbY - 5, 5, 0, Math.PI * 2);
    ctx.arc(orbX + 9, orbY + 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clouds drift with the clock.
  ctx.fillStyle = darkness > 0.4 ? "rgba(70,80,120,0.55)" : "rgba(255,248,235,0.8)";
  const cloudSeeds = [[150, 118, 1], [430, 96, 0.75], [660, 140, 1.15], [830, 104, 0.65]];
  for (const [baseX, cloudY, scale] of cloudSeeds) {
    const cx = ((baseX + world.time * 4) % (PANEL_X + 220)) - 110;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 26]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * scale, cloudY + dy * scale, r * scale * 1.5, r * scale * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Distant headland hills.
  ctx.fillStyle = darkness > 0.4 ? "rgba(24,36,66,0.85)" : "rgba(74,110,120,0.55)";
  ctx.beginPath();
  ctx.moveTo(0, WATER_SURFACE_Y);
  ctx.quadraticCurveTo(180, 238, 380, 282);
  ctx.quadraticCurveTo(560, 246, 760, 286);
  ctx.quadraticCurveTo(860, 262, PANEL_X, 292);
  ctx.lineTo(PANEL_X, WATER_SURFACE_Y);
  ctx.fill();

  drawLighthouse(ctx, world, darkness);
  drawGulls(ctx, world, darkness);
}

function drawLighthouse(ctx, world, darkness) {
  const baseX = 878;
  const baseY = WATER_SURFACE_Y + 4;
  // Rocky islet.
  ctx.fillStyle = "#4c4a55";
  ctx.beginPath();
  ctx.ellipse(baseX, baseY + 8, 58, 20, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(baseX - 58, baseY + 10);
  ctx.lineTo(baseX + 58, baseY + 10);
  ctx.lineTo(baseX + 34, baseY + 34);
  ctx.lineTo(baseX - 34, baseY + 34);
  ctx.fill();
  // Striped tower.
  for (let i = 0; i < 4; i += 1) {
    const yTop = baseY - 118 + i * 30;
    const halfTop = 15 + i * 2.4;
    const halfBottom = 15 + (i + 1) * 2.4;
    ctx.fillStyle = i % 2 === 0 ? "#f4ead2" : "#c8433a";
    ctx.beginPath();
    ctx.moveTo(baseX - halfTop, yTop);
    ctx.lineTo(baseX + halfTop, yTop);
    ctx.lineTo(baseX + halfBottom, yTop + 30);
    ctx.lineTo(baseX - halfBottom, yTop + 30);
    ctx.fill();
  }
  ctx.fillStyle = "#2c3440";
  ctx.fillRect(baseX - 19, baseY - 132, 38, 15);
  ctx.beginPath();
  ctx.moveTo(baseX - 23, baseY - 132);
  ctx.lineTo(baseX, baseY - 154);
  ctx.lineTo(baseX + 23, baseY - 132);
  ctx.fill();
  const lampOn = darkness > 0.15;
  ctx.fillStyle = lampOn ? "#ffe9a3" : "#b8c4c8";
  ctx.beginPath();
  ctx.arc(baseX, baseY - 124, 8, 0, Math.PI * 2);
  ctx.fill();
  if (lampOn) {
    const sweep = Math.sin(world.time * 0.55) * 0.5;
    const beam = ctx.createLinearGradient(baseX, baseY - 124, baseX - 330, baseY - 124 + sweep * 160);
    beam.addColorStop(0, "rgba(255,233,163,0.4)");
    beam.addColorStop(1, "rgba(255,233,163,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(baseX - 6, baseY - 128);
    ctx.lineTo(baseX - 340, baseY - 150 + sweep * 170);
    ctx.lineTo(baseX - 340, baseY - 96 + sweep * 170);
    ctx.lineTo(baseX - 6, baseY - 120);
    ctx.fill();
  }
}

function drawGulls(ctx, world, darkness) {
  ctx.strokeStyle = darkness > 0.4 ? "rgba(200,210,235,0.6)" : "rgba(40,60,75,0.75)";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  for (const gull of world.gulls) {
    const flap = Math.sin(gull.flap) * 7;
    ctx.beginPath();
    ctx.moveTo(gull.x - 15, gull.y + flap);
    ctx.quadraticCurveTo(gull.x - 5, gull.y - 6, gull.x, gull.y);
    ctx.quadraticCurveTo(gull.x + 5, gull.y - 6, gull.x + 15, gull.y + flap);
    ctx.stroke();
  }
}

function drawSea(ctx, world, colors) {
  const spot = currentSpot(world);
  let seaTop = colors.seaTop;
  let seaDeep = colors.seaDeep;
  if (spot.id === "reef") {
    seaTop = mixColor(colors.seaTop, "#63dcc8", 0.45);
    seaDeep = mixColor(colors.seaDeep, "#1a7d8c", 0.42);
  } else if (spot.id === "abyss") {
    seaTop = mixColor(colors.seaTop, "#0a2c44", 0.55);
    seaDeep = mixColor(colors.seaDeep, "#020e1c", 0.62);
  }
  const sea = ctx.createLinearGradient(0, WATER_SURFACE_Y, 0, VIEW_HEIGHT);
  sea.addColorStop(0, seaTop);
  sea.addColorStop(0.45, mixColor(seaTop, seaDeep, 0.55));
  sea.addColorStop(1, seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(0, WATER_SURFACE_Y, PANEL_X, VIEW_HEIGHT - WATER_SURFACE_Y);

  // Sunlight rays slanting through the water.
  const darkness = darknessForHour(world.hour);
  ctx.fillStyle = `rgba(255,244,200,${0.1 * (1 - darkness)})`;
  for (let i = 0; i < 5; i += 1) {
    const rayX = 360 + i * 130 + Math.sin(world.time * 0.4 + i) * 12;
    ctx.beginPath();
    ctx.moveTo(rayX, WATER_SURFACE_Y);
    ctx.lineTo(rayX + 52, WATER_SURFACE_Y);
    ctx.lineTo(rayX + 150, SEA_FLOOR_Y);
    ctx.lineTo(rayX + 40, SEA_FLOOR_Y);
    ctx.fill();
  }

  drawSeaFloor(ctx, world);
  drawAmbientFish(ctx, world);
  drawBubbles(ctx, world);

  // Glittering surface line.
  ctx.strokeStyle = "rgba(255,250,230,0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= PANEL_X; x += 14) {
    const y = WATER_SURFACE_Y + Math.sin(x * 0.045 + world.time * 2.6) * 2.6;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(255,250,230,0.75)";
  for (let i = 0; i < 34; i += 1) {
    const sparkX = (i * 89.7 + Math.sin(world.time * 1.7 + i) * 16) % PANEL_X;
    const sparkY = WATER_SURFACE_Y + 7 + ((i * 37) % 26);
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(world.time * 2.2 + i * 1.3));
    ctx.fillRect(sparkX, sparkY, 13, 2.4);
  }
  ctx.globalAlpha = 1;
}

function drawSeaFloor(ctx, world) {
  const spot = currentSpot(world);
  // Sandy floor with soft dunes.
  const sand = ctx.createLinearGradient(0, SEA_FLOOR_Y - 26, 0, VIEW_HEIGHT);
  sand.addColorStop(0, spot.id === "abyss" ? "#5d6a72" : "#d9bd8a");
  sand.addColorStop(1, spot.id === "abyss" ? "#33414c" : "#b08d58");
  ctx.fillStyle = sand;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_HEIGHT);
  ctx.lineTo(0, SEA_FLOOR_Y + 8);
  for (let x = 0; x <= PANEL_X; x += 60) {
    ctx.quadraticCurveTo(x + 30, SEA_FLOOR_Y - 14 - ((x * 7) % 13), x + 60, SEA_FLOOR_Y + 4);
  }
  ctx.lineTo(PANEL_X, VIEW_HEIGHT);
  ctx.fill();

  // Rocks and trench walls.
  ctx.fillStyle = spot.id === "abyss" ? "#26313e" : "#5d6a6e";
  const rocks = spot.id === "abyss"
    ? [[360, 640, 90, 90], [700, 620, 120, 110], [880, 650, 80, 80]]
    : [[420, 664, 56, 40], [760, 670, 70, 44], [880, 660, 48, 52]];
  for (const [rx, ry, rw, rh] of rocks) {
    ctx.beginPath();
    ctx.ellipse(rx, ry + rh * 0.4, rw / 2, rh / 2, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  if (spot.id === "abyss") {
    // Trench walls closing in from both sides, and lanternfish light
    // drifting in the dark between them.
    ctx.fillStyle = "rgba(13,24,36,0.88)";
    ctx.beginPath();
    ctx.moveTo(330, 420);
    ctx.lineTo(404, 512);
    ctx.lineTo(372, 612);
    ctx.lineTo(436, VIEW_HEIGHT);
    ctx.lineTo(330, VIEW_HEIGHT);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(PANEL_X, 392);
    ctx.lineTo(856, 496);
    ctx.lineTo(902, 606);
    ctx.lineTo(838, VIEW_HEIGHT);
    ctx.lineTo(PANEL_X, VIEW_HEIGHT);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 14; i += 1) {
      const glowX = 392 + ((i * 173) % 500);
      const glowY = 468 + ((i * 97) % 196);
      const pulse = 0.55 + 0.3 * Math.sin(world.time * 2 + i * 1.7);
      const glow = ctx.createRadialGradient(glowX, glowY, 1, glowX, glowY, 24);
      glow.addColorStop(0, `rgba(170,255,220,${0.75 * pulse})`);
      glow.addColorStop(1, "rgba(120,240,200,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(glowX, glowY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(220,255,240,${pulse})`;
      ctx.beginPath();
      ctx.arc(glowX, glowY, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Coral heads: a dense garden on the reef, sparse elsewhere.
  if (spot.id === "reef") {
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(214,120,140,0.5)" : "rgba(150,110,190,0.45)";
      ctx.beginPath();
      ctx.ellipse(392 + i * 102, SEA_FLOOR_Y + 8, 58, 26, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }
  const coralCount = spot.id === "reef" ? 13 : spot.id === "dock" ? 2 : 1;
  for (let i = 0; i < coralCount; i += 1) {
    const cx = spot.id === "reef" ? 344 + i * 46 + ((i * 31) % 18) : 400 + i * 78 + ((i * 31) % 26);
    drawCoral(ctx, cx, SEA_FLOOR_Y + 6, (spot.id === "reef" ? 0.95 : 0.8) + (i % 3) * 0.28, i);
  }

  // Eelgrass strands swaying in the current.
  for (let i = 0; i < 16; i += 1) {
    const baseX = 336 + i * 38 + ((i * 17) % 15);
    const height = 52 + ((i * 23) % 58);
    const sway = Math.sin(world.time * 1.3 + i * 0.9) * 13;
    ctx.strokeStyle = i % 3 === 0 ? "#2e8f6e" : "#1f7057";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(baseX, SEA_FLOOR_Y + 12);
    ctx.quadraticCurveTo(baseX + sway * 0.4, SEA_FLOOR_Y + 12 - height * 0.6, baseX + sway, SEA_FLOOR_Y + 12 - height);
    ctx.stroke();
  }

  // Shells and starfish on the sand.
  ctx.fillStyle = "#e88f6a";
  for (const [sx, sy] of [[470, 700], [640, 706], [820, 698]]) {
    ctx.save();
    ctx.translate(sx, sy);
    for (let arm = 0; arm < 5; arm += 1) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.ellipse(0, -8, 4.4, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCoral(ctx, x, baseY, scale, variant) {
  const colors = ["#e86a7a", "#f08a5a", "#c86ab8"];
  ctx.strokeStyle = colors[variant % colors.length];
  ctx.lineCap = "round";
  const branches = [[0, 0, -6, -46], [0, -18, -26, -52], [0, -24, 22, -58], [-4, -34, -34, -66], [4, -40, 30, -74]];
  for (const [x1, y1, x2, y2] of branches) {
    ctx.lineWidth = 8 * scale;
    ctx.beginPath();
    ctx.moveTo(x + x1 * scale, baseY + y1 * scale);
    ctx.quadraticCurveTo(x + x2 * scale * 0.6, baseY + y2 * scale * 0.7, x + x2 * scale, baseY + y2 * scale);
    ctx.stroke();
    ctx.fillStyle = "#ffd9c8";
    ctx.beginPath();
    ctx.arc(x + x2 * scale, baseY + y2 * scale, 5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAmbientFish(ctx, world) {
  for (const fish of world.ambientFish) {
    const y = lureYForDepth(fish.depth) + Math.sin(fish.wobble) * 7;
    drawFish(ctx, fish.species, fish.x, y, fish.scale, fish.direction, world.time, { alpha: 0.92 });
  }
}

function drawBubbles(ctx, world) {
  ctx.strokeStyle = "rgba(220,245,255,0.65)";
  ctx.lineWidth = 1.6;
  for (const bubble of world.bubbles) {
    ctx.beginPath();
    ctx.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.beginPath();
    ctx.arc(bubble.x - bubble.radius * 0.35, bubble.y - bubble.radius * 0.35, bubble.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------- dock and fisher ----------

function rodTipFor(world) {
  if (world.mode === "charging") {
    return { x: ROD_TIP_X - world.charge * 66, y: ROD_TIP_Y - world.charge * 42 };
  }
  if (world.mode === "fighting" && world.fight) {
    const bend = 26 + world.fight.tension * 44;
    return { x: ROD_TIP_X + 34, y: ROD_TIP_Y + bend };
  }
  if (world.mode === "bite") return { x: ROD_TIP_X + 16, y: ROD_TIP_Y + 30 };
  return { x: ROD_TIP_X, y: ROD_TIP_Y + Math.sin(world.time * 1.6) * 3 };
}

function drawDockAndFisher(ctx, world) {
  // Posts down into the water.
  ctx.fillStyle = PALETTE.woodDark;
  for (const postX of [36, 150, 264, 318]) {
    ctx.fillRect(postX, DOCK_Y, 17, 150);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(postX, WATER_SURFACE_Y + 8, 17, 7);
    ctx.fillStyle = PALETTE.woodDark;
  }
  // Plank deck.
  for (let i = 0; i < 7; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.wood : PALETTE.woodLight;
    ctx.fillRect(i * 48, DOCK_Y - 13, 46, 15);
  }
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(0, DOCK_Y + 2, 336, 9);

  // Crates, barrel, bucket of bait.
  ctx.fillStyle = "#a9743f";
  ctx.fillRect(26, DOCK_Y - 52, 42, 40);
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 3;
  ctx.strokeRect(26, DOCK_Y - 52, 42, 40);
  ctx.beginPath();
  ctx.moveTo(26, DOCK_Y - 52);
  ctx.lineTo(68, DOCK_Y - 12);
  ctx.moveTo(68, DOCK_Y - 52);
  ctx.lineTo(26, DOCK_Y - 12);
  ctx.stroke();
  ctx.fillStyle = "#7d4f2c";
  ctx.beginPath();
  ctx.ellipse(96, DOCK_Y - 26, 17, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#4c2f18";
  ctx.beginPath();
  ctx.ellipse(96, DOCK_Y - 40, 17, 6, 0, 0, Math.PI);
  ctx.ellipse(96, DOCK_Y - 14, 17, 6, 0, 0, Math.PI);
  ctx.stroke();
  ctx.fillStyle = "#b8452f";
  ctx.beginPath();
  ctx.moveTo(238, DOCK_Y - 34);
  ctx.lineTo(272, DOCK_Y - 34);
  ctx.lineTo(266, DOCK_Y - 12);
  ctx.lineTo(244, DOCK_Y - 12);
  ctx.fill();
  ctx.fillStyle = "#8a5a38";
  ctx.beginPath();
  ctx.ellipse(255, DOCK_Y - 34, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lantern post at the dock's end, lit from dusk.
  const darkness = darknessForHour(world.hour);
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(322, DOCK_Y - 118, 8, 106);
  ctx.fillRect(322, DOCK_Y - 118, 26, 7);
  const lanternX = 344;
  const lanternY = DOCK_Y - 96;
  if (darkness > 0.1) {
    const glow = ctx.createRadialGradient(lanternX, lanternY, 2, lanternX, lanternY, 86);
    glow.addColorStop(0, "rgba(255,214,130,0.8)");
    glow.addColorStop(1, "rgba(255,214,130,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 86, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#2c3440";
  ctx.lineWidth = 3;
  ctx.strokeRect(lanternX - 10, lanternY - 14, 20, 28);
  ctx.fillStyle = darkness > 0.1 ? "#ffd982" : "#cfd8d2";
  ctx.fillRect(lanternX - 7, lanternY - 11, 14, 22);

  drawFisher(ctx, world);
}

function drawFisher(ctx, world) {
  const x = FISHER_X;
  const feetY = DOCK_Y - 13;
  const lean = world.mode === "fighting" ? -7 : world.mode === "charging" ? -world.charge * 8 : Math.sin(world.time * 1.4) * 1.6;
  ctx.save();
  ctx.translate(x, feetY);
  ctx.rotate(lean * 0.006);

  // Boots and legs.
  ctx.fillStyle = "#3c4a56";
  ctx.fillRect(-15, -58, 13, 50);
  ctx.fillRect(4, -58, 13, 50);
  ctx.fillStyle = "#22303c";
  ctx.fillRect(-19, -11, 21, 11);
  ctx.fillRect(2, -11, 23, 11);
  // Teal coat.
  ctx.fillStyle = "#17707e";
  ctx.beginPath();
  ctx.moveTo(-24, -122);
  ctx.quadraticCurveTo(0, -134, 24, -122);
  ctx.lineTo(19, -52);
  ctx.quadraticCurveTo(0, -44, -19, -52);
  ctx.fill();
  ctx.fillStyle = "#0f5560";
  ctx.fillRect(-3, -124, 6, 72);
  ctx.fillStyle = PALETTE.brass;
  for (const buttonY of [-108, -90, -72]) {
    ctx.beginPath();
    ctx.arc(0, buttonY, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Red scarf, fluttering behind.
  const flutter = Math.sin(world.time * 5) * 7;
  ctx.fillStyle = PALETTE.red;
  ctx.beginPath();
  ctx.moveTo(-8, -128);
  ctx.quadraticCurveTo(-42, -122 + flutter, -58, -100 + flutter * 1.6);
  ctx.quadraticCurveTo(-38, -96 + flutter, -10, -108);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -126, 17, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, nose, smile, eye.
  ctx.fillStyle = "#f2c49b";
  ctx.beginPath();
  ctx.arc(2, -146, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(21, -142, 6, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#22303c";
  ctx.beginPath();
  ctx.arc(11, -150, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#a86a44";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(10, -136, 7, 0.3, 1.7);
  ctx.stroke();
  ctx.fillStyle = "rgba(232,120,90,0.55)";
  ctx.beginPath();
  ctx.arc(6, -138, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Yellow sou'wester hat.
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath();
  ctx.ellipse(0, -162, 33, 9, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -162, 21, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d9a441";
  ctx.fillRect(-21, -166, 42, 6);
  // Arms reaching to the rod handle.
  const tip = rodTipFor(world);
  const handX = 44;
  const handY = -96 + (tip.y - ROD_TIP_Y) * 0.22;
  ctx.strokeStyle = "#14606c";
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(14, -114);
  ctx.quadraticCurveTo(34, -104, handX, handY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(8, -104);
  ctx.quadraticCurveTo(26, -88, handX - 12, handY + 9);
  ctx.stroke();
  ctx.fillStyle = "#f2c49b";
  ctx.beginPath();
  ctx.arc(handX, handY, 8, 0, Math.PI * 2);
  ctx.arc(handX - 12, handY + 9, 7.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // The rod itself, bending with charge and tension.
  const handleX = x + 30;
  const handleY = feetY - 88;
  const rodColors = ["#8a5a38", "#5d7d8c", "#3c3f6e"];
  ctx.strokeStyle = rodColors[world.rodTier] ?? rodColors[0];
  ctx.lineWidth = 5.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(handleX - 16, handleY + 12);
  ctx.quadraticCurveTo((handleX + tip.x) / 2 + 18, (handleY + tip.y) / 2 - 34, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = "#2c3440";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(handleX - 16, handleY + 12);
  ctx.lineTo(handleX + 4, handleY - 2);
  ctx.stroke();
  // Reel spool.
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath();
  ctx.arc(handleX + 2, handleY + 10, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8a6420";
  ctx.lineWidth = 2;
  ctx.stroke();
}

// ---------- line, lure, visitor, fight ----------

function lineTargetFor(world) {
  if (world.mode === "fighting" && world.fight) {
    return { x: world.fight.fishX - world.fight.species.length * 0.62, y: world.fight.fishY - 6 };
  }
  if (world.mode === "flying" || world.mode === "waiting" || world.mode === "bite") {
    return { x: world.lure.x, y: world.mode === "flying" ? world.lure.y : WATER_SURFACE_Y + world.bobberBob * 9 };
  }
  return null;
}

function drawLineAndLure(ctx, world) {
  const target = lineTargetFor(world);
  if (!target) return;
  const tip = rodTipFor(world);
  const taut = world.mode === "fighting" || world.mode === "bite";
  const sag = taut ? 8 : 46;
  ctx.strokeStyle = taut ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.7)";
  ctx.lineWidth = taut ? 2.4 : 1.8;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.max(tip.y, target.y) + sag, target.x, target.y);
  ctx.stroke();

  if (world.mode === "waiting" || world.mode === "bite") {
    // Leader line down to the lure at its chosen depth.
    const lureY = lureYForDepth(world.lure.depth);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(world.lure.x, WATER_SURFACE_Y + 4);
    ctx.lineTo(world.lure.x, lureY);
    ctx.stroke();
    drawLure(ctx, world, world.lure.x, lureY);
    // Red-and-white bobber.
    const bobY = WATER_SURFACE_Y + Math.sin(world.time * 3) * 2.4 + world.bobberBob * 10;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(world.lure.x, bobY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.red;
    ctx.beginPath();
    ctx.arc(world.lure.x, bobY, 10, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(30,45,55,0.5)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(world.lure.x, bobY, 10, 0, Math.PI * 2);
    ctx.stroke();
    if (world.mode === "waiting") {
      const zone = castZoneLabel(world.castNorm);
      ctx.font = `800 14px ${SANS}`;
      const pillW = ctx.measureText(zone).width + 24;
      const pillX = Math.min(PANEL_X - pillW - 8, Math.max(344, world.lure.x - pillW / 2));
      fillRounded(ctx, pillX, WATER_SURFACE_Y - 44, pillW, 26, 13, "rgba(24,36,46,0.66)");
      text(ctx, zone, pillX + pillW / 2, WATER_SURFACE_Y - 30, {
        font: `800 14px ${SANS}`, color: "#ffe9bb", align: "center",
      });
    }
    if (world.mode === "bite") {
      const pulse = 1 + Math.sin(world.time * 16) * 0.14;
      ctx.save();
      ctx.translate(world.lure.x + 30, WATER_SURFACE_Y - 62);
      ctx.scale(pulse, pulse);
      text(ctx, "!", 0, 0, { font: `900 76px ${SANS}`, color: "#ffd23e", align: "center" });
      ctx.lineWidth = 7;
      ctx.strokeStyle = "#8f1f2e";
      ctx.font = `900 76px ${SANS}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeText("!", 0, 0);
      ctx.restore();
      text(ctx, "HOOK IT!", world.lure.x + 30, WATER_SURFACE_Y - 108, {
        font: `900 27px ${SANS}`, color: "#ffffff", align: "center",
      });
    }
  }
  if (world.mode === "flying") drawLure(ctx, world, world.lure.x, world.lure.y);
}

function drawLure(ctx, world, x, y) {
  const bait = baitById(world.baitId);
  if (bait.id === "glow") {
    const glow = ctx.createRadialGradient(x, y, 1, x, y, 44);
    glow.addColorStop(0, "rgba(190,255,225,0.9)");
    glow.addColorStop(1, "rgba(120,240,200,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 44, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = bait.color;
  ctx.beginPath();
  ctx.ellipse(x, y, 11, 7, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#d8dee2";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x + 9, y + 8, 7, -0.6, 2.4);
  ctx.stroke();
}

function drawVisitorAndFightFish(ctx, world) {
  if (world.visitor && (world.mode === "waiting" || world.mode === "bite")) {
    const visitor = world.visitor;
    const direction = visitor.x <= world.lure.x ? 1 : -1;
    drawFish(ctx, visitor.species, visitor.x, visitor.y, 1.05, direction, world.time);
  }
  if (world.mode === "fighting" && world.fight) {
    const fight = world.fight;
    const leapOffset = Math.sin(Math.min(1, fight.leap) * Math.PI) * -54;
    const rotation = fight.leap > 0.05 ? -0.5 * Math.sin(fight.leap * Math.PI) : Math.sin(world.time * 4) * 0.08;
    drawFish(ctx, fight.species, fight.fishX, fight.fishY + leapOffset, 1.5, -1, world.time, { rotation });
    if (fight.telegraph > 0) {
      text(ctx, "IT'S ABOUT TO RUN — LET GO!", 471, 150, {
        font: `900 30px ${SANS}`, color: "#ffd23e", align: "center",
      });
    } else if (fight.running) {
      text(ctx, "IT'S RUNNING!", 471, 150, {
        font: `900 30px ${SANS}`, color: "#ff8a7a", align: "center",
      });
    }
  }
}

function drawParticles(ctx, world) {
  for (const particle of world.particles) {
    const fade = 1 - particle.age / particle.life;
    if (particle.kind === "drop") {
      ctx.fillStyle = `rgba(225,246,255,${0.9 * fade})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (particle.kind === "ring") {
      ctx.strokeStyle = `rgba(255,250,230,${0.65 * fade})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(particle.x, particle.y, particle.radius, particle.radius * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (particle.kind === "spark") {
      ctx.fillStyle = particle.color ?? "#ffd98a";
      ctx.globalAlpha = fade;
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.age * 4);
      ctx.fillRect(-particle.radius, -1.4, particle.radius * 2, 2.8);
      ctx.fillRect(-1.4, -particle.radius, 2.8, particle.radius * 2);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }
}

// ---------- heads-up display ----------

function drawTopBar(ctx, world) {
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(0, 0, VIEW_WIDTH, TOP_BAR_HEIGHT);
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(0, TOP_BAR_HEIGHT - 6, VIEW_WIDTH, 6);
  text(ctx, "⚓ THE TIDE LEDGER", 18, TOP_BAR_HEIGHT / 2, { font: `800 23px ${SERIF}`, color: "#ffe9bb" });

  const phase = currentPhase(world);
  const stats = [
    { icon: "🐟", label: "Caught", value: String(world.caughtToday), x: 330 },
    { icon: "🪙", label: "Coins", value: String(world.coins), x: 520 },
    { icon: "📖", label: "Day value", value: `${world.dayValue} / ${DAY_VALUE_GOAL}`, x: 700 },
    { icon: phase.id === "night" ? "🌙" : "☀️", label: phase.label, value: formatClock(world.hour), x: 948 },
    { icon: "📅", label: "Day", value: String(world.day), x: 1120 },
  ];
  for (const stat of stats) {
    text(ctx, `${stat.icon} ${stat.label}`, stat.x, 17, { font: `700 15px ${SANS}`, color: "#d9c49a" });
    text(ctx, stat.value, stat.x, 40, { font: `900 25px ${SANS}`, color: "#ffffff" });
  }
}

function drawMeter(ctx, x, y, w, fraction, label, gradientStops, rightLabel) {
  fillRounded(ctx, x - 12, y - 30, w + 24, 76, 14, "rgba(24,36,46,0.72)");
  text(ctx, label, x, y - 12, { font: `900 19px ${SANS}`, color: "#ffffff" });
  if (rightLabel) text(ctx, rightLabel, x + w, y - 12, { font: `800 17px ${SANS}`, color: "#ffd98a", align: "right" });
  fillRounded(ctx, x, y + 2, w, 22, 11, "rgba(255,255,255,0.22)");
  const gradient = ctx.createLinearGradient(x, 0, x + w, 0);
  for (const [stop, color] of gradientStops) gradient.addColorStop(stop, color);
  if (fraction > 0.01) fillRounded(ctx, x, y + 2, Math.max(22, w * Math.min(1, fraction)), 22, 11, gradient);
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 2;
  roundedRect(ctx, x, y + 2, w, 22, 11);
  ctx.stroke();
}

function drawHud(ctx, world) {
  if (world.mode === "charging") {
    const rod = ROD_TIERS[world.rodTier];
    const reachX = Math.min(PANEL_X - 70, ROD_TIP_X + 130 + world.charge * (rod.castRange + currentSpot(world).castBonus));
    drawMeter(ctx, 321, 96, 300, world.charge, "CAST POWER", [[0, "#7fd8a8"], [0.6, "#ffd23e"], [1, "#e8573a"]],
      `${castZoneLabel(castNormForX(reachX))} — release!`);
  }
  if (world.mode === "fighting" && world.fight) {
    const tensionFraction = world.fight.tension / maxTension(world);
    drawMeter(ctx, 271, 92, 400, tensionFraction, "LINE TENSION",
      [[0, "#57c785"], [0.55, "#ffd23e"], [0.82, "#f08a3c"], [1, "#e83a2e"]],
      world.fight.running ? "RELEASE!" : world.holding ? "reeling…" : "hold to reel");
    drawMeter(ctx, 321, 182, 300, world.fight.progress, "REEL IN", [[0, "#4ab3d8"], [1, "#7fd8c8"]],
      `${world.fight.species.name}`);
  }
  if (world.messageTimer > 0 && world.message && world.mode !== "title") {
    ctx.font = `800 23px ${SANS}`;
    const width = ctx.measureText(world.message).width + 44;
    fillRounded(ctx, 471 - width / 2, 648, width, 46, 23, "rgba(24,36,46,0.78)");
    text(ctx, world.message, 471, 672, { font: `800 23px ${SANS}`, color: "#ffffff", align: "center" });
  }
  if (world.toastTimer > 0 && world.toast) {
    ctx.font = `800 20px ${SANS}`;
    const width = ctx.measureText(world.toast).width + 40;
    fillRounded(ctx, 471 - width / 2, 70, width, 42, 21, "rgba(95,60,36,0.9)");
    text(ctx, world.toast, 471, 92, { font: `800 20px ${SANS}`, color: "#fff3d6", align: "center" });
  }
  if (world.paused) {
    ctx.fillStyle = "rgba(10,18,28,0.45)";
    ctx.fillRect(0, TOP_BAR_HEIGHT, PANEL_X, VIEW_HEIGHT - TOP_BAR_HEIGHT);
    text(ctx, "PAUSED", 471, 360, { font: `900 64px ${SERIF}`, color: "#ffffff", align: "center" });
    text(ctx, "Press P to keep fishing", 471, 412, { font: `700 24px ${SANS}`, color: "#ffe9bb", align: "center" });
  }
}

// ---------- ledger panel ----------

function drawLedgerPanel(ctx, world) {
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(PANEL_X, TOP_BAR_HEIGHT, VIEW_WIDTH - PANEL_X, VIEW_HEIGHT - TOP_BAR_HEIGHT);
  fillRounded(ctx, PANEL_X + 10, TOP_BAR_HEIGHT + 10, VIEW_WIDTH - PANEL_X - 20, VIEW_HEIGHT - TOP_BAR_HEIGHT - 20, 14, PALETTE.paper);
  ctx.strokeStyle = PALETTE.paperDark;
  ctx.lineWidth = 3;
  roundedRect(ctx, PANEL_X + 10, TOP_BAR_HEIGHT + 10, VIEW_WIDTH - PANEL_X - 20, VIEW_HEIGHT - TOP_BAR_HEIGHT - 20, 14);
  ctx.stroke();

  text(ctx, "📖 Tide Ledger", 1111, 94, { font: `800 27px ${SERIF}`, color: PALETTE.ink, align: "center" });
  text(ctx, `${currentSpot(world).name} · ${baitById(world.baitId).name}`, 1111, 120, {
    font: `700 15.5px ${SANS}`, color: "#7a6440", align: "center",
  });

  if (world.ledger.length === 0) {
    text(ctx, "No catches yet today.", 1111, 168, { font: `italic 700 19px ${SERIF}`, color: "#8a7648", align: "center" });
    text(ctx, "The page waits for its first fish…", 1111, 198, { font: `italic 16px ${SERIF}`, color: "#a08a5c", align: "center" });
  } else {
    world.ledger.slice(0, 5).forEach((entry, index) => {
      const rowY = 146 + index * 42;
      const species = SPECIES.find((candidate) => candidate.id === entry.speciesId);
      if (species) drawFish(ctx, species, 990, rowY + 4, 0.42, 1, world.time + index);
      text(ctx, entry.name, 1032, rowY - 6, { font: `800 16.5px ${SANS}`, color: PALETTE.ink });
      text(ctx, `${entry.weightKg.toFixed(1)} kg`, 1032, rowY + 14, { font: `700 14.5px ${SANS}`, color: "#7a6440" });
      text(ctx, `+${entry.value} 🪙`, 1252, rowY + 4, { font: `900 19px ${SANS}`, color: "#9a6b14", align: "right" });
      if (index < Math.min(4, world.ledger.length - 1)) {
        ctx.strokeStyle = "rgba(160,130,80,0.35)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(966, rowY + 24);
        ctx.lineTo(1256, rowY + 24);
        ctx.stroke();
      }
    });
  }

  // Day total — the number the whole panel exists to show.
  fillRounded(ctx, 958, 356, 306, 62, 12, "#fdf3d8");
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 2.5;
  roundedRect(ctx, 958, 356, 306, 62, 12);
  ctx.stroke();
  text(ctx, "DAY TOTAL", 976, 376, { font: `900 16px ${SANS}`, color: "#8a6420" });
  text(ctx, `${world.dayValue} coins`, 976, 402, { font: `900 27px ${SANS}`, color: PALETTE.ink });
  text(ctx, `🐟 ${world.caughtToday} caught`, 1248, 388, { font: `800 18px ${SANS}`, color: "#7a6440", align: "right" });

  text(ctx, "Bait  [1] [2] [3]", 958, 430, { font: `900 15px ${SANS}`, color: "#7a6440" });
  text(ctx, "Fishing spot  [Q] [E]", 958, 512, { font: `900 15px ${SANS}`, color: "#7a6440" });
  for (const button of panelButtons(world)) drawButton(ctx, button, { fontSize: button.kind === "shop" ? 21 : 18 });

  text(ctx, `${ROD_TIERS[world.rodTier].name}${world.hasBraidedLine ? " · Braided line" : ""}`, 1111, 588, {
    font: `800 16px ${SANS}`, color: "#7a6440", align: "center",
  });
  text(ctx, "Hold SPACE / mouse: cast & reel · ↑↓ depth", 1111, 678, { font: `700 14.5px ${SANS}`, color: "#8a7648", align: "center" });
  text(ctx, "B shop · P pause · M mute · R new day", 1111, 698, { font: `700 14.5px ${SANS}`, color: "#8a7648", align: "center" });
}

// ---------- overlays: title, shop, catch card, day end ----------

function drawTitle(ctx, world) {
  ctx.fillStyle = "rgba(18,28,48,0.34)";
  ctx.fillRect(0, TOP_BAR_HEIGHT, PANEL_X, VIEW_HEIGHT - TOP_BAR_HEIGHT);
  text(ctx, "The Tide Ledger", 471, 168, { font: `900 84px ${SERIF}`, color: "#fff8e6", align: "center" });
  ctx.strokeStyle = "rgba(95,60,36,0.85)";
  ctx.lineWidth = 2;
  ctx.font = `900 84px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.strokeText("The Tide Ledger", 471, 168);
  text(ctx, "One harbor. Nine fish. A page that fills with the tide.", 471, 224, {
    font: `italic 700 24px ${SERIF}`, color: "#ffe9bb", align: "center",
  });
  fillRounded(ctx, 211, 262, 520, 178, 16, "rgba(247,236,210,0.94)");
  ctx.strokeStyle = PALETTE.wood;
  ctx.lineWidth = 3;
  roundedRect(ctx, 211, 262, 520, 178, 16);
  ctx.stroke();
  const lines = [
    "🎣  Hold SPACE (or mouse), release to cast",
    "⬆⬇  Set lure depth while you wait",
    "❗  Press fast when the bobber dives",
    "🌀  Hold to reel — RELEASE when it runs!",
    "📖  Sell catches, buy gear, fill the ledger",
  ];
  lines.forEach((line, index) => {
    text(ctx, line, 471, 292 + index * 34, { font: `700 20.5px ${SANS}`, color: PALETTE.ink, align: "center" });
  });
  for (const button of overlayButtons(world)) drawButton(ctx, button, { fontSize: 26 });
  text(ctx, "or press ENTER", 471, 560, { font: `700 17px ${SANS}`, color: "#ffffff", align: "center" });
}

function shopRows(world) {
  const nextRod = ROD_TIERS[world.rodTier + 1];
  return [
    {
      kind: "rod", value: "", icon: "🎣",
      name: nextRod ? nextRod.name : "Tidecaller Rod (max)",
      blurb: nextRod ? nextRod.blurb : "The finest rod on the harbor.",
      price: nextRod ? nextRod.cost : null, owned: !nextRod,
    },
    {
      kind: "line", value: "", icon: "🧵", name: LINE_UPGRADE.name, blurb: LINE_UPGRADE.blurb,
      price: world.hasBraidedLine ? null : LINE_UPGRADE.cost, owned: world.hasBraidedLine,
    },
    ...["shrimp", "glow"].map((baitId) => {
      const bait = baitById(baitId);
      const owned = world.unlockedBaits.has(baitId);
      return { kind: "bait", value: baitId, icon: baitId === "shrimp" ? "🦐" : "✨", name: bait.name, blurb: bait.blurb, price: owned ? null : bait.cost, owned };
    }),
    ...SPOTS.slice(1).map((spot) => {
      const owned = world.unlockedSpots.has(spot.id);
      const speciesGate = spot.unlockSpecies > 0 && world.collection.size < spot.unlockSpecies;
      return {
        kind: "spot", value: spot.id, icon: spot.id === "reef" ? "🪸" : "🌌", name: spot.name,
        blurb: speciesGate ? `Opens with ${spot.unlockSpecies} species collected (${world.collection.size} so far).` : spot.blurb,
        price: owned ? null : spot.unlockCost, owned,
      };
    }),
  ];
}

function drawShop(ctx, world) {
  ctx.fillStyle = "rgba(12,22,34,0.42)";
  ctx.fillRect(0, TOP_BAR_HEIGHT, PANEL_X, VIEW_HEIGHT - TOP_BAR_HEIGHT);
  fillRounded(ctx, 512, 76, 752, 628, 18, PALETTE.paper);
  ctx.strokeStyle = PALETTE.wood;
  ctx.lineWidth = 4;
  roundedRect(ctx, 512, 76, 752, 628, 18);
  ctx.stroke();
  text(ctx, "⚓ Harbor Shop & Ledger", 540, 112, { font: `800 31px ${SERIF}`, color: PALETTE.ink });
  text(ctx, `🪙 ${world.coins} coins · Day value ${world.dayValue} · 🐟 ${world.caughtToday} caught`, 540, 146, {
    font: `800 19px ${SANS}`, color: "#7a6440",
  });

  const rows = shopRows(world);
  rows.forEach((row, index) => {
    const rowY = 196 + index * 72;
    fillRounded(ctx, 536, rowY, 478, 60, 12, index % 2 === 0 ? "#fdf6e0" : "#f3e5c2");
    text(ctx, `${row.icon} ${row.name}`, 554, rowY + 19, { font: `800 20px ${SANS}`, color: PALETTE.ink });
    text(ctx, row.blurb, 554, rowY + 43, { font: `600 15px ${SANS}`, color: "#7a6440" });
    const button = shopButtons(world).find((candidate) => candidate.buyKind === row.kind && candidate.value === row.value);
    if (button) {
      const affordable = row.price !== null && world.coins >= row.price;
      fillRounded(ctx, button.x, button.y, button.w, button.h, 10, row.owned ? "#cfe3d2" : affordable ? PALETTE.brass : "#d8c9a4");
      ctx.strokeStyle = PALETTE.wood;
      ctx.lineWidth = 2.5;
      roundedRect(ctx, button.x, button.y, button.w, button.h, 10);
      ctx.stroke();
      text(ctx, row.owned ? "✓ Owned" : `${row.price} 🪙`, button.x + button.w / 2, button.y + button.h / 2 + 1, {
        font: `900 19px ${SANS}`, color: row.owned ? "#2e6b3e" : affordable ? "#3c2a08" : "#8a7648", align: "center",
      });
    }
  });

  // The ledger column inside the shop.
  text(ctx, "📖 Today's catches", 1030, 182, { font: `800 20px ${SERIF}`, color: PALETTE.ink });
  if (world.ledger.length === 0) {
    text(ctx, "Nothing yet — go fish!", 1030, 216, { font: `italic 700 17px ${SERIF}`, color: "#8a7648" });
  } else {
    world.ledger.slice(0, 8).forEach((entry, index) => {
      const rowY = 214 + index * 40;
      text(ctx, entry.name, 1030, rowY, { font: `700 15.5px ${SANS}`, color: PALETTE.ink });
      text(ctx, `${entry.weightKg.toFixed(1)}kg · +${entry.value}🪙`, 1030, rowY + 18, { font: `700 14px ${SANS}`, color: "#7a6440" });
    });
  }
  fillRounded(ctx, 1024, 548, 218, 70, 12, "#fdf3d8");
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 2.5;
  roundedRect(ctx, 1024, 548, 218, 70, 12);
  ctx.stroke();
  text(ctx, "DAY TOTAL", 1040, 568, { font: `900 14px ${SANS}`, color: "#8a6420" });
  text(ctx, `${world.dayValue} coins`, 1040, 596, { font: `900 25px ${SANS}`, color: PALETTE.ink });

  text(ctx, "Collection", 540, 648, { font: `900 16px ${SANS}`, color: "#7a6440" });
  SPECIES.forEach((species, index) => {
    const cx = 640 + index * 62;
    const owned = world.collection.has(species.id);
    drawFish(ctx, species, cx, 648, 0.4, 1, world.time + index, { alpha: owned ? 1 : 0.22 });
    if (owned) text(ctx, "✓", cx + 22, 632, { font: `900 17px ${SANS}`, color: "#2e8f57", align: "center" });
  });
  for (const button of shopButtons(world)) {
    if (button.id === "shop-close") drawButton(ctx, button, { fontSize: 20 });
  }
}

function drawCatchCard(ctx, world) {
  const catchInfo = world.lastCatch;
  if (!catchInfo) return;
  const species = catchInfo.species;
  // The fish leaps out of the water beside the card.
  const leapT = Math.min(1, (world.time - world.catchCardAt) * 1.4);
  const leapY = WATER_SURFACE_Y - Math.sin(leapT * Math.PI) * 120 - 30;
  drawFish(ctx, species, 300, leapY, 1.65, 1, world.time, { rotation: -0.55 + leapT * 0.9 });

  fillRounded(ctx, 446, 128, 452, 424, 20, PALETTE.paper);
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 5;
  roundedRect(ctx, 446, 128, 452, 424, 20);
  ctx.stroke();
  text(ctx, catchInfo.isNewSpecies ? "★ NEW SPECIES! ★" : "★ CAUGHT! ★", 672, 168, {
    font: `900 27px ${SANS}`, color: "#c8433a", align: "center",
  });
  drawFish(ctx, species, 672, 252, 1.9, 1, world.time);
  text(ctx, species.name, 672, 336, { font: `900 36px ${SERIF}`, color: PALETTE.ink, align: "center" });
  text(ctx, species.note, 672, 372, { font: `italic 700 17.5px ${SERIF}`, color: "#7a6440", align: "center" });
  text(ctx, `${catchInfo.weightKg.toFixed(1)} kg`, 560, 424, { font: `900 31px ${SANS}`, color: PALETTE.teal, align: "center" });
  text(ctx, `+${catchInfo.value} 🪙`, 784, 424, { font: `900 31px ${SANS}`, color: "#9a6b14", align: "center" });
  text(ctx, "weight", 560, 452, { font: `800 14px ${SANS}`, color: "#8a7648", align: "center" });
  text(ctx, "sold at the dock", 784, 452, { font: `800 14px ${SANS}`, color: "#8a7648", align: "center" });

  text(ctx, `Collection ${world.collection.size} / ${SPECIES.length}`, 672, 488, {
    font: `900 17px ${SANS}`, color: "#7a6440", align: "center",
  });
  SPECIES.forEach((candidate, index) => {
    const cx = 508 + index * 47;
    const owned = world.collection.has(candidate.id);
    drawFish(ctx, candidate, cx, 522, 0.32, 1, world.time + index, { alpha: owned ? 1 : 0.2 });
    if (owned) text(ctx, "✓", cx + 17, 506, { font: `900 15px ${SANS}`, color: "#2e8f57", align: "center" });
  });
  for (const button of overlayButtons(world)) drawButton(ctx, button, { fontSize: 22 });
}

function drawDayEnd(ctx, world, rank) {
  ctx.fillStyle = "rgba(10,16,34,0.55)";
  ctx.fillRect(0, TOP_BAR_HEIGHT, PANEL_X, VIEW_HEIGHT - TOP_BAR_HEIGHT);
  fillRounded(ctx, 221, 140, 500, 380, 20, PALETTE.paper);
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 5;
  roundedRect(ctx, 221, 140, 500, 380, 20);
  ctx.stroke();
  text(ctx, "🌙 The Harbor Sleeps", 471, 192, { font: `900 38px ${SERIF}`, color: PALETTE.ink, align: "center" });
  text(ctx, `Day ${world.day} · ${world.caughtToday} fish · ${world.dayValue} coins of catch`, 471, 240, {
    font: `800 21px ${SANS}`, color: "#7a6440", align: "center",
  });
  text(ctx, world.dayValue >= DAY_VALUE_GOAL ? "★ Day goal reached! ★" : `Day goal: ${DAY_VALUE_GOAL} coins`, 471, 282, {
    font: `900 22px ${SANS}`, color: world.dayValue >= DAY_VALUE_GOAL ? "#2e8f57" : "#8a7648", align: "center",
  });
  text(ctx, "Fisher's rank", 471, 338, { font: `800 16px ${SANS}`, color: "#8a7648", align: "center" });
  text(ctx, rank, 471, 378, { font: `900 42px ${SERIF}`, color: PALETTE.teal, align: "center" });
  text(ctx, `Collection ${world.collection.size} / ${SPECIES.length} species · 🪙 ${world.coins} in the purse`, 471, 432, {
    font: `700 18px ${SANS}`, color: PALETTE.ink, align: "center",
  });
  text(ctx, "Upgrades and collection carry to tomorrow.", 471, 466, {
    font: `italic 700 17px ${SERIF}`, color: "#7a6440", align: "center",
  });
  for (const button of overlayButtons(world)) drawButton(ctx, button, { fontSize: 24 });
}

// ---------- frame entry point ----------

export function renderWorld(ctx, world, dayRankLabel) {
  const colors = skyColorsForHour(world.hour);
  drawSky(ctx, world, colors);
  drawSea(ctx, world, colors);
  drawVisitorAndFightFish(ctx, world);
  drawDockAndFisher(ctx, world);
  drawLineAndLure(ctx, world);
  drawParticles(ctx, world);
  drawTopBar(ctx, world);
  drawLedgerPanel(ctx, world);
  drawHud(ctx, world);
  if (world.mode === "title") drawTitle(ctx, world);
  if (world.mode === "catchcard") drawCatchCard(ctx, world);
  if (world.mode === "dayend") drawDayEnd(ctx, world, dayRankLabel);
  if (world.shopOpen) drawShop(ctx, world);
}
