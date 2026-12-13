# The Tide Ledger

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/muherilobak-web/tide-ledger-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/muherilobak-web/tide-ledger-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

A harbor fishing game drawn entirely from code on a canvas — no external
assets, libraries, fonts, or network calls. A fisher in a yellow sou'wester
and red scarf fishes from a lantern dock in cross-section: dawn sky, gulls and
a lighthouse above the water; eelgrass, coral, bubbles and nine original fish
species below it. Every catch is written into the Tide Ledger panel — species,
weight, coin value, and the running day total.

## How to play

- **Cast** — hold `SPACE` or the mouse button to charge the cast meter,
  release to throw. Longer charge, farther cast: the meter names the water
  you will reach (Shallows, Open water, Far water), and far casts draw
  bigger, deeper fish while short drops tempt the small surface species.
  Better rods and farther spots reach farther still.
- **Set the depth** — while waiting, `↑` / `↓` or the mouse wheel moves the
  lure up and down. Species live at different depths.
- **Hook** — when a fish bites, the bobber dives and a big `!` appears.
  Press `SPACE` or click inside the window. Too early spooks it; too late
  and it spits the hook.
- **Fight** — hold to reel in, but **release when the fish runs** (it is
  telegraphed first). Keep the tension meter out of the red or the line snaps.
- **Ledger & shop** — catches sell at the dock and land in the ledger.
  Press `B` to buy better rods (the day clock and any waiting fish freeze
  while the shop is open), braided line, new baits (garden worm, glitter
  shrimp, glow lure) and new water: Lantern Dock, Amber Reef, and the Deep
  Ledger trench where the gold-striped King waits.
- **The day** — time flows from dawn through day and dusk to night, and
  different species feed at different hours. Reach 780 coins of catch and
  complete the nine-species collection for the best fisher's rank. Upgrades
  and collection carry into the next day.

Other keys: `1`–`3` choose bait, `Q` / `E` change spot, `P` pause,
`M` mute, `R` start a fresh day, `Enter` start. Panel buttons are clickable.

All sound — casts, plops, bites, the reel's clicking, splashes, coins and a
gentle harbor pluck loop — is synthesized with WebAudio.

## Run locally

```sh
node serve.ts
# then open http://localhost:8080/
```

Any static file server pointed at the `game/` folder works too. Screenshot
poses are deterministic: append `?shot=cover&seed=7` (also `title`, `shop`,
`catch`) to freeze a posed frame.

## Layout

- `game/index.html` — page shell; `game/src/` holds one job per file:
  `config.js` (layout, palette, spots, upgrades), `random.js` (seeded RNG),
  `species.js` (fish and baits), `world.js` (state and rules), `input.js`
  (keyboard and mouse), `render.js` (all drawing), `audio.js` (synthesized
  sound), `shots.js` (screenshot poses), `main.js` (wiring and frame loop).
- `main.ts` — submission program: copies `game/` and `screenshots/` to the
  output folder and writes `dossier.json`.
- `serve.ts` — local static server on port 8080.
- `shots.json` — the four screenshot poses, cover first.
