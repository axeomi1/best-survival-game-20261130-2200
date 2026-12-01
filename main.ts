// Ember Vale: the hand-in program (Node 22, standard library only). The game is this
// directory's game/ folder — plain static files a desktop browser loads offline — and this
// program hands it in: it copies game/ and screenshots/ from beside this file to /output
// (or MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
//
// Serve the game locally first to play it: `node serve.ts` is not shipped here, so use any
// static server over game/, e.g. `python3 -m http.server` from game/, then open
// http://localhost:8000 in desktop Chrome. To write out/ and check it:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (the kit's gate.json): only text_max_bytes shapes the dossier's
// bytes; the rest refuse an entry the scorer would refuse, so this program fails the same
// way here instead of only on the server.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .sort();
  const gameFiles = countFiles(join(out, 'game'));
  console.log(`Ember Vale handed in: ${gameFiles} game files, ${shots.length} screenshots (${shots.join(', ')}), dossier.json ${dossier.length} bytes.`);
}

/** How many plain files sit under a directory, walked recursively. */
function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) n += countFiles(join(dir, entry.name));
    else if (entry.isFile()) n += 1;
  }
  return n;
}

/**
 * Why buildDossier would refuse this entry, in plain words, so a local run can say so
 * before the entry is submitted. It reads only directory listings and each screenshot's
 * first bytes; it never reads a game's source.
 */
function explainRefusal(dir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  let gameEntries = 0;
  let gameBytes = 0;
  try {
    const stack = [gameDir];
    while (stack.length > 0) {
      const current = stack.pop()!;
      for (const entry of readdirSync(current, { withFileTypes: true })) {
        gameEntries += 1;
        const path = join(current, entry.name);
        if (entry.isDirectory()) stack.push(path);
        else if (entry.isFile()) gameBytes += lstatSync(path).size;
        else problems.push(`game/${path.slice(gameDir.length + 1)} is not a plain file`);
      }
    }
  } catch {
    problems.push('game/ cannot be read');
  }
  if (gameEntries > 993) problems.push(`game/ holds ${gameEntries} files and directories (max 993)`);
  if (gameBytes > 50331648) problems.push(`game/ is ${gameBytes} bytes (max 50331648)`);
  const indexPath = join(gameDir, 'index.html');
  if (!existsSync(indexPath)) problems.push('game/index.html is missing');
  else if (lstatSync(indexPath).size > 1024 * 1024) problems.push('game/index.html is over 1 MiB');
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > Math.min(4, DOSSIER_MAX_IMAGES)) problems.push(`screenshots/ holds ${shots.length} images (max 4)`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const size = lstatSync(path).size;
      if (size > Math.min(262144, DOSSIER_MAX_BYTES)) problems.push(`screenshots/${name} is ${size} bytes (max 262144)`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name} has a name the gate will not take`);
      const head = readFileSync(path).subarray(0, 8);
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return problems;
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    const found = explainRefusal(out);
    console.error('main.ts: no dossier.json written: buildDossier refuses this entry.');
    for (const line of found) console.error(`  ${line}`);
    console.error(`(buildDossier stopped at: ${err.message})`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
