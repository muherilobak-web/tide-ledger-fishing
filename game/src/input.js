// input.js — keyboard and mouse, translated into the actions main.js wires into the world.

import { VIEW_HEIGHT, VIEW_WIDTH } from "./config.js";

// handlers: { press, release, key(name), clickButton(x, y) -> bool, wheel(delta), pointerMove(x, y) }
export function attachInput(canvas, handlers) {
  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_HEIGHT,
    };
  }

  let mouseHeld = false;
  let spaceHeld = false;

  canvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    canvas.focus();
    const point = toGameCoords(event);
    handlers.unlockAudio();
    if (handlers.clickButton(point.x, point.y)) return;
    mouseHeld = true;
    handlers.press();
  });

  window.addEventListener("pointerup", () => {
    if (mouseHeld) {
      mouseHeld = false;
      handlers.release();
    }
  });

  canvas.addEventListener("pointermove", (event) => {
    const point = toGameCoords(event);
    handlers.pointerMove(point.x, point.y);
  });

  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    handlers.wheel(event.deltaY > 0 ? 0.045 : -0.045);
  }, { passive: false });

  window.addEventListener("keydown", (event) => {
    const key = event.key;
    if ([" ", "ArrowUp", "ArrowDown", "Tab"].includes(key)) event.preventDefault();
    handlers.unlockAudio();
    if (key === " " || key === "Enter") {
      if (!spaceHeld && !event.repeat) {
        spaceHeld = true;
        handlers.press();
      }
      return;
    }
    if (event.repeat && !["ArrowUp", "ArrowDown"].includes(key)) return;
    handlers.key(key);
  });

  window.addEventListener("keyup", (event) => {
    if (event.key === " " || event.key === "Enter") {
      spaceHeld = false;
      if (!mouseHeld) handlers.release();
    }
  });
}
