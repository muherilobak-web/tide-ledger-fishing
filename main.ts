// main.ts — submission program for The Tide Ledger.
//
// Copies the game/ and screenshots/ folders into the output folder
// (MAKEFUN_OUTPUT_DIR when set, otherwise /output), then writes dossier.json
// using the vendor dossier builder. Running it twice produces identical bytes,
// every output file is world-readable, and nothing is written anywhere else.
// The output folder itself is never chmodded: under the grader it may already
// exist owned by another user, where chmod would fail with EPERM. Only the
// entries created inside it are chmodded, and even those tolerate EPERM in
// case a destination folder already exists owned by another user.

import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const entryRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : resolve("/output");

// Chmod an entry inside the output folder, tolerating EPERM: a destination
// that already exists owned by another user cannot be chmodded by us, and
// that must not fail the run (its existing mode already let us write there).
function chmodEntry(path: string, mode: number): void {
  try {
    chmodSync(path, mode);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EPERM") throw error;
  }
}

function copyTreeSorted(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  chmodEntry(targetDir, 0o755);
  const names = readdirSync(sourceDir).sort();
  for (const name of names) {
    const sourcePath = join(sourceDir, name);
    const targetPath = join(targetDir, name);
    if (statSync(sourcePath).isDirectory()) {
      copyTreeSorted(sourcePath, targetPath);
    } else {
      copyFileSync(sourcePath, targetPath);
      chmodEntry(targetPath, 0o644);
    }
  }
}

// Create the output folder if needed, but never chmod it: it may pre-exist
// owned by another user (the grader), where chmod fails with EPERM.
mkdirSync(outputDir, { recursive: true });

for (const folder of ["game", "screenshots"]) {
  const source = join(entryRoot, folder);
  if (existsSync(source)) copyTreeSorted(source, join(outputDir, folder));
}

const dossierBytes = await buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

const dossierPath = join(outputDir, "dossier.json");
writeFileSync(dossierPath, dossierBytes);
chmodEntry(dossierPath, 0o644);
