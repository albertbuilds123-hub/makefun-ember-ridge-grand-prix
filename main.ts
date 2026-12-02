// Ember Ridge Grand Prix — the entry program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html and its ES modules, no library and no network
// request). This program hands it in: it copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary the
// judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of
// game files, in all, or a path under game/ over 1000 bytes: game/ counts
// beside /output's own 1000-entry cap, its screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  // Hand-in summary, for the run log: what the grader will receive.
  const shotCount = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).length
    : 0;
  console.log(
    `ember-ridge: game/ + ${shotCount} screenshots copied to ${out}, ` +
      `dossier.json ${lstatSync(join(out, 'dossier.json')).size.toLocaleString('en-US')} bytes`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with
  // the cap it is over, and exit 1. The grader keeps a run's output from you,
  // so a local run (above) is where you read this before you submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each,
 * where buildDossier itself stops at the first: a cap (`dossier cap:`) with the
 * path over it and what was measured, a count or bytes, or another rule a file
 * breaks (`dossier:`). `root` is the directory the kit hands in, game or app.
 * It reads only directory listings and each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined =>
    (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // game/: count entries and bytes, check paths and the index file.
  const rootDir = join(dir, root);
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, shown: string): void => {
    for (const entry of listing(path, shown)) {
      entries += 1;
      const child = join(path, entry.name);
      const shownChild = `${shown}/${entry.name}`;
      if (entry.isDirectory()) {
        walk(child, shownChild);
        continue;
      }
      if (entry.isSymbolicLink()) {
        found.push(`dossier: ${shownChild} is a symlink, not a plain file`);
        continue;
      }
      let size = 0;
      try {
        size = lstatSync(child).size;
      } catch {
        found.push(`dossier: ${shownChild} cannot be read`);
        continue;
      }
      bytes += size;
      const pathBytes = Buffer.byteLength(shownChild, 'utf8');
      if (cap('path_max_bytes') !== undefined && pathBytes > cap('path_max_bytes')!) {
        found.push(`dossier cap: ${shownChild} path is ${n(pathBytes)} bytes, over ${n(cap('path_max_bytes')!)}`);
      }
      if (shownChild === `${root}/index.html` && size > INDEX_HTML_MAX_BYTES) {
        found.push(`dossier cap: ${shownChild} is ${n(size)} bytes, over ${n(INDEX_HTML_MAX_BYTES)}`);
      }
    }
  };
  walk(rootDir, root);
  if (cap('max_files') !== undefined && entries > cap('max_files')!) {
    found.push(`dossier cap: ${root}/ holds ${n(entries)} entries, over ${n(cap('max_files')!)}`);
  }
  if (cap('max_bytes') !== undefined && bytes > cap('max_bytes')!) {
    found.push(`dossier cap: ${root}/ holds ${n(bytes)} bytes, over ${n(cap('max_bytes')!)}`);
  }

  // screenshots/: count, bytes and the first 8 bytes of each file.
  const shotsDir = join(dir, 'screenshots');
  if (!isDirectory(shotsDir)) {
    found.push('dossier: screenshots/ is missing');
  } else {
    const shots = listing(shotsDir, 'screenshots').filter((e) => !e.isDirectory());
    if (caps.screenshots.max !== undefined && shots.length > caps.screenshots.max) {
      found.push(`dossier cap: screenshots/ holds ${n(shots.length)} files, over ${n(caps.screenshots.max)}`);
    }
    for (const shot of shots) {
      const shotPath = join(shotsDir, shot.name);
      let size = 0;
      try {
        size = lstatSync(shotPath).size;
      } catch {
        found.push(`dossier: screenshots/${shot.name} cannot be read`);
        continue;
      }
      if (caps.screenshots.max_bytes !== undefined && size > caps.screenshots.max_bytes) {
        found.push(`dossier cap: screenshots/${shot.name} is ${n(size)} bytes, over ${n(caps.screenshots.max_bytes)}`);
      }
      const head = new Uint8Array(8);
      try {
        const fd = openSync(shotPath, 'r');
        try {
          readSync(fd, head, 0, 8, 0);
        } finally {
          closeSync(fd);
        }
      } catch {
        found.push(`dossier: screenshots/${shot.name} cannot be read`);
        continue;
      }
      const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
      const jpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!png && !jpg) {
        found.push(`dossier: screenshots/${shot.name} is not a PNG or JPEG`);
      }
    }
  }
  return found;
}

function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: DossierError): string {
  const lines = dossierRefusals(dir, root, caps);
  lines.push(`dossier: ${err.message}`);
  return lines.join('\n');
}
