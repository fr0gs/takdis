// Puts ./screenshots on a branch of its own, with no link to the code history, and prints Markdown
// that shows them in a pull request. The repository is public: only take them with demo data, with
// `npm run screenshots`.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { mustRun, ROOT } from './lib.mjs';

const git = async (args, input) => (await mustRun('git', args, { input })).stdout.trim();

const branch = await git(['branch', '--show-current']);
const files = readdirSync(join(ROOT, 'screenshots')).filter((name) => name.endsWith('.png')).sort();
if (!branch || files.length === 0) throw new Error('Needs a branch, and screenshots to publish.');

const entries = await Promise.all(
  files.map(async (name) => `100644 blob ${await git(['hash-object', '-w', join('screenshots', name)])}\t${name}`),
);
const tree = await git(['mktree'], `${entries.join('\n')}\n`);
const commit = await git(['commit-tree', tree, '-m', `Demo screenshots for ${branch}`]);
await git(['push', '--force', 'origin', `${commit}:refs/heads/screenshots/${branch}`]);

const { stdout } = await mustRun('gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']);
const image = (name) =>
  `<img src="https://raw.githubusercontent.com/${stdout.trim()}/${commit}/${name}" width="200" alt="${name.replace('.png', '')}">`;
console.log(files.map(image).join('\n'));
