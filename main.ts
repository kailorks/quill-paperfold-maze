// Quill & the Paperfold Maze hand-in program (Node 22, standard library only).
// Validates screenshots/ against the bounty gate, copies game/ and screenshots/ to /output
// (or MAKEFUN_OUTPUT_DIR locally), and writes deterministic dossier.json via vendor/makefun-game.ts.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const destDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const SHOT_BOUNDS = { minCount: 3, maxLong: 1280, minShort: 480 };

function readImageDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length && buf[offset] === 0xff) {
    const marker = buf[offset + 1]!;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { width: buf.readUInt16BE(offset + 7), height: buf.readUInt16BE(offset + 5) };
    }
    offset += 2 + buf.readUInt16BE(offset + 2);
  }
  return null;
}

function validateScreenshots(shotsDir: string): string[] {
  if (!existsSync(shotsDir)) return ['screenshots/ directory missing: run `node tools/shoot.mjs`'];
  const files = readdirSync(shotsDir).filter((f) => !f.startsWith('.')).sort();
  const issues: string[] = [];
  if (files.length < SHOT_BOUNDS.minCount || files.length > GATE_CAPS.screenshots!.max!) {
    issues.push(`screenshots/ contains ${files.length} files (requires ${SHOT_BOUNDS.minCount}-${GATE_CAPS.screenshots!.max})`);
  }
  for (const name of files) {
    const raw = readFileSync(join(shotsDir, name));
    if (raw.length > GATE_CAPS.screenshots!.max_bytes!) {
      issues.push(`${name}: ${raw.length} bytes exceeds ${GATE_CAPS.screenshots!.max_bytes}`);
    }
    const dim = readImageDimensions(raw);
    if (!dim) {
      issues.push(`${name}: not a valid PNG or JPEG`);
      continue;
    }
    const longSide = Math.max(dim.width, dim.height);
    const shortSide = Math.min(dim.width, dim.height);
    if (longSide > SHOT_BOUNDS.maxLong || shortSide < SHOT_BOUNDS.minShort) {
      issues.push(`${name}: ${dim.width}x${dim.height} outside [short>=${SHOT_BOUNDS.minShort}, long<=${SHOT_BOUNDS.maxLong}]`);
    }
  }
  return issues;
}

const shotIssues = validateScreenshots(join(repoRoot, 'screenshots'));
if (shotIssues.length > 0) {
  console.error(`main.ts: cannot build dossier:\n${shotIssues.map((m) => `  - ${m}`).join('\n')}`);
  process.exit(1);
}

mkdirSync(destDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(destDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(destDir, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(destDir, 'dossier.json'), buildDossier(destDir, GATE_CAPS));
  console.log(`main.ts: wrote Quill & the Paperfold Maze dossier to ${destDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: buildDossier failed: ${err.message}`);
  process.exitCode = 1;
}
