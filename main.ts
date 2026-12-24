// EMBERFALL ATLAS — hand-in program.
//
// Copies the static game and its screenshots from this repository into the
// output directory and writes dossier.json with the kit's buildDossier.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output. The output
// directory is created only when missing and is never deleted, so two runs
// over the same repository write byte-identical results.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const ENTRY_TITLE = "Emberfall Atlas";
const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : "/output";

function ensureDirectory(path: string): void {
  if (!existsSync(path)) {
    mkdirSync(path, { recursive: true });
  }
}

function copyTree(name: string): void {
  const from = join(repoDir, name);
  const to = join(outputDir, name);
  ensureDirectory(to);
  cpSync(from, to, { recursive: true, force: true });
}

function main(): void {
  ensureDirectory(outputDir);
  copyTree("game");
  copyTree("screenshots");

  const dossier = buildDossier(repoDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(`${ENTRY_TITLE} handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outputDir}`);
}

main();
