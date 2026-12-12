// Quill & the Paperfold Maze: the hand-in for make.fun's best maze game bounty (Node 22, standard library only).
//
// The game is game/: index.html and ES modules under game/src/, no library, no image or sound file and no
// network request (the maze, Quill, the map and every sound are made at run time). This program checks that
// screenshots/ (rendered from the game's own ?shot= scenes by tools/shoot.mjs) meets the scorer's gate, copies
// game/ and screenshots/ to the output folder, and writes dossier.json with the kit's library.
//
//   node serve.ts                                        play at http://localhost:8080
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts  hand it in locally (out/ stands in for /output)

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's caps (its gate): 3-4 screenshots of at most 256 KiB each, game/ within its limits. */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const SHOT_RULES = { min: 3, longSide: 1280, shortSide: 480 };

/** Width and height of a PNG (its IHDR) or a JPEG (its first start-of-frame marker), or null. */
function pictureSize(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length > 24 && bytes.readUInt32BE(0) === 0x89504e47) return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let at = 2;
  while (at + 9 < bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1]!;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return null;
}

/** Every way screenshots/ would fail the gate, in plain words. */
function screenshotProblems(dir: string): string[] {
  if (!existsSync(dir)) return ['screenshots/ is missing: render it with `node tools/shoot.mjs`'];
  const names = readdirSync(dir).filter((n) => !n.startsWith('.')).sort();
  const problems: string[] = [];
  if (names.length < SHOT_RULES.min || names.length > caps.screenshots!.max!) problems.push(`screenshots/ holds ${names.length} images; it needs ${SHOT_RULES.min} to ${caps.screenshots!.max}`);
  for (const name of names) {
    const bytes = readFileSync(join(dir, name));
    if (bytes.length > caps.screenshots!.max_bytes!) problems.push(`${name}: ${bytes.length} bytes, over ${caps.screenshots!.max_bytes}`);
    const size = pictureSize(bytes);
    if (!size) {
      problems.push(`${name}: not a PNG or JPEG`);
      continue;
    }
    const long = Math.max(size.width, size.height);
    const short = Math.min(size.width, size.height);
    if (long > SHOT_RULES.longSide || short < SHOT_RULES.shortSide) problems.push(`${name}: ${size.width}x${size.height}; needs long side <= ${SHOT_RULES.longSide} and short side >= ${SHOT_RULES.shortSide}`);
  }
  return problems;
}

const problems = screenshotProblems(join(repoDir, 'screenshots'));
if (problems.length > 0) {
  console.error(`main.ts: Quill & the Paperfold Maze is not ready to hand in:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log(`main.ts: Quill & the Paperfold Maze handed in to ${outputDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
