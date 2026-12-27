// Everything that must pass before a pull request is merged. The same command runs on a PC, in any
// worktree, in GitHub Actions and in a Claude Code cloud session.
import { ensureDeps } from './ensure-deps.mjs';
import { mustRun, run } from './lib.mjs';

const env = {
  CI: '1',
  EXPO_NO_TELEMETRY: '1',
  // The web page is only for tests, but it should never look like the production app.
  APP_VARIANT: 'development',
};

async function check(name, script) {
  const { code, output, seconds } = await run('npm', ['run', script], { env });
  const ok = code === 0;
  console.log(`${ok ? '✓' : '✗'} ${name} (${seconds.toFixed(1)}s)`);
  if (!ok) console.log(`\n${output.trim()}\n`);
  return ok;
}

await ensureDeps();
await mustRun('npm', ['run', 'types:routes'], { env });

const results = await Promise.all([
  check('lint', 'lint'),
  check('types', 'typecheck'),
  check('expo-doctor', 'doctor'),
  check('unit tests', 'test'),
  check('server tests', 'test:server'),
  check('web export', 'export:web'),
]);
const exported = results.at(-1);
if (exported) results.push(await check('browser tests', 'e2e'));
else console.log('– browser tests skipped: there is no web export to test');

if (results.includes(false)) {
  console.log('\nverify failed');
  process.exit(1);
}
console.log('\nverify passed');
