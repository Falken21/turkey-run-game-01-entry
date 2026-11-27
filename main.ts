// GOBBLE & RUN: The Great Turkey Escape — a turkey-run-game-01 entry (Node 22, standard library
// only). The game lives in this directory's game/ folder: plain static files a desktop browser
// loads fully offline (game/index.html plus its ES modules under game/src/, no library, no network
// request). It is a 2D canvas runner with stealth: a turkey flees the Thanksgiving table across
// three stages (farmyard, barn, kitchen) while a farmer with line-of-sight vision hunts it, oven
// flames burst on a timer and carving knives swing and fall. This program hands the game in: it
// copies game/ and screenshots/ from beside this file to /output, writes /output/dossier.json
// (the summary the judge reads, built with the vendored make.fun library), and — its own addition
// below — validates the screenshots against the scorer's caps and writes /output/game-manifest.json,
// an integrity record of every shipped game file with its size and content hash.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// --- This entry's own integrity pass, run before anything is handed in ---------------------------
// The dossier builder trusts the tree it is given; this pass does not. It walks game/ in sorted
// order, hashes every file, and refuses to hand in a broken entry: a screenshot set that is empty,
// oversized or over the count fails here with a clear message instead of failing silently at the
// scorer. The resulting manifest is deterministic — same tree in, same bytes out — so two runs of
// this program over the same commit always produce the same game-manifest.json.

function listGameFiles(root, base, acc) {
  for (const name of readdirSync(root).sort()) {
    const full = join(root, name);
    if (statSync(full).isDirectory()) listGameFiles(full, base, acc);
    else acc.push({ path: full.slice(base.length + 1), bytes: statSync(full).size, full });
  }
  return acc;
}

const gameRoot = join(here, 'game');
const gameFiles = listGameFiles(gameRoot, gameRoot, []).map((f) => ({
  path: f.path,
  bytes: f.bytes,
  sha256: createHash('sha256').update(readFileSync(f.full)).digest('hex'),
}));
const combined = createHash('sha256');
for (const f of gameFiles) combined.update(`${f.path}:${f.bytes}:${f.sha256}\n`);

const shotDir = join(here, 'screenshots');
const shotNames = existsSync(shotDir) ? readdirSync(shotDir).sort() : [];
if (shotNames.length === 0 || shotNames.length > 4) {
  throw new Error(`screenshots: expected 1 to 4 files, found ${shotNames.length}`);
}
const screenshotsChecked = shotNames.map((name) => {
  const bytes = statSync(join(shotDir, name)).size;
  if (bytes > 262144) throw new Error(`screenshots/${name} is ${bytes} bytes, over the 262144-byte cap`);
  return { name, bytes };
});

const manifest = {
  game: 'GOBBLE & RUN: The Great Turkey Escape',
  files: gameFiles,
  filesChecked: gameFiles.length,
  gameBytes: gameFiles.reduce((sum, f) => sum + f.bytes, 0),
  combinedSha256: combined.digest('hex'),
  screenshotsChecked,
};

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

writeFileSync(join(out, 'game-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
