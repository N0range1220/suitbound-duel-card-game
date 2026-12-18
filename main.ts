// Suitbound Duel — hand-in program for make.fun's card game bounty.
//
// The grader runs this file with Node. It stages the finished game into the
// output directory (MAKEFUN_OUTPUT_DIR when set, /output otherwise) and then
// writes dossier.json there using the kit's own dossier builder, so the
// submitted record matches the files byte for byte. Two runs over the same
// tree produce identical bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const target = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function stage(name: string): void {
  const from = join(root, name);
  if (!existsSync(from)) {
    throw new Error(`entry tree is missing ${name}/ beside main.ts`);
  }
  cpSync(from, join(target, name), { recursive: true });
}

mkdirSync(target, { recursive: true });
stage('game');
stage('screenshots');

try {
  const bytes = buildDossier(target, {
    text_max_bytes: 163_840,
    screenshots: { max: 4, max_bytes: 262_144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1_000,
  });
  writeFileSync(join(target, 'dossier.json'), bytes);
  console.log('dossier.json written');
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
