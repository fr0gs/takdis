// Installs the dependencies if they don't match package-lock.json. A fresh worktree, a CI runner
// and a cloud session all start without them. Uses only Node, because nothing else is there yet.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { mustRun, ROOT } from './lib.mjs';

const STAMP = join(ROOT, 'node_modules', '.takdis-lock-hash');

export async function ensureDeps() {
  const hash = createHash('sha256')
    .update(readFileSync(join(ROOT, 'package-lock.json')))
    .digest('hex');
  if (existsSync(STAMP) && readFileSync(STAMP, 'utf8') === hash) return;
  console.log('Installing dependencies (npm ci)…');
  await mustRun('npm', ['ci', '--no-audit', '--no-fund'], { show: true });
  writeFileSync(STAMP, hash);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await ensureDeps();
