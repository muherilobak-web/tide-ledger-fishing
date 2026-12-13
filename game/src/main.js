// main.js — binds world, render, input and audio together; handles ?shot= poses and the frame loop.

import { VIEW_HEIGHT, VIEW_WIDTH } from "./config.js";
import { createSound } from "./audio.js";
import { attachInput } from "./input.js";
import { allButtons, renderWorld } from "./render.js";
import { SHOT_NAMES, applyShotPose } from "./shots.js";
import {
  adjustLureDepth,
  buyUpgrade,
  createWorld,
  cycleSpot,
  dayRank,
  pressAction,
  releaseAction,
  restartDay,
  selectBait,
  selectSpot,
  toggleMute,
  togglePause,
  toggleShop,
  updateWorld,
} from "./world.js";

const canvas = document.getElementById("game");
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;
const ctx = canvas.getContext("2d");

const params = new URLSearchParams(window.location.search);
const shotName = params.get("shot");
const seed = params.get("seed") ?? "tide-ledger";
const isShotPose = shotName !== null && SHOT_NAMES.includes(shotName);

const sound = createSound();
const world = createWorld(seed, sound);
if (isShotPose) applyShotPose(world, shotName, seed);

function handleButtonClick(x, y) {
  // Topmost first: overlays and shop sit above the always-visible panel.
  for (const button of allButtons(world)) {
    if (x < button.x || x > button.x + button.w || y < button.y || y > button.y + button.h) continue;
    if (button.kind === "bait") selectBait(world, button.value);
    else if (button.kind === "spot") selectSpot(world, button.value);
    else if (button.kind === "shop") toggleShop(world);
    else if (button.kind === "buy") buyUpgrade(world, button.buyKind, button.value);
    else if (button.kind === "press") {
      pressAction(world);
      releaseAction(world);
    }
    return true;
  }
  return false;
}

function handleKey(key) {
  switch (key) {
    case "1": selectBait(world, "worm"); break;
    case "2": selectBait(world, "shrimp"); break;
    case "3": selectBait(world, "glow"); break;
    case "q": case "Q": cycleSpot(world, -1); break;
    case "e": case "E": case "Tab": cycleSpot(world, 1); break;
    case "b": case "B": toggleShop(world); break;
    case "p": case "P": togglePause(world); break;
    case "m": case "M": toggleMute(world); break;
    case "r": case "R": restartDay(world); break;
    case "ArrowUp": adjustLureDepth(world, -0.06); break;
    case "ArrowDown": adjustLureDepth(world, 0.06); break;
    case "Escape": if (world.shopOpen) toggleShop(world); break;
    default: break;
  }
}

if (!isShotPose) {
  attachInput(canvas, {
    press: () => pressAction(world),
    release: () => releaseAction(world),
    key: handleKey,
    clickButton: handleButtonClick,
    wheel: (delta) => adjustLureDepth(world, delta),
    pointerMove: () => {},
    unlockAudio: () => sound.unlock(),
  });
}

let lastTimestamp = null;
function frame(timestamp) {
  if (lastTimestamp === null) lastTimestamp = timestamp;
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (!isShotPose) updateWorld(world, dt); // screenshot poses stay frozen and deterministic
  renderWorld(ctx, world, dayRank(world));
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);
