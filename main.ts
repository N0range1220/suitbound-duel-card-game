// Suitbound Duel entry program (make.fun program/v1, Node 22, stdlib only).
//
// It hands the game in: copies game/ and screenshots/ from beside this file
// to the output directory and writes dossier.json with buildDossier from
// vendor/makefun-game.ts (the kit's copy, unchanged). Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program is deterministic: two runs write the same bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The gate's caps: text_max_bytes shapes the dossier bytes; the rest refuse
// an entry the gate would refuse (over 4 screenshots or one over 256 KiB;
// over 993 entries in game/, over 48 MiB of game files, a game path over
// 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(from: string, to: string): void {
  if (!existsSync(from)) {
    throw new Error(`missing ${from}: the entry repository must hold game/ and screenshots/`);
  }
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

mkdirSync(out, { recursive: true });
copyTree(join(here, "game"), join(out, "game"));
copyTree(join(here, "screenshots"), join(out, "screenshots"));

try {
  writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
  console.log("dossier.json written");
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
