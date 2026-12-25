// Says on a pull request whether it needs a new APK, or can go out as an update. Needs the EAS CLI,
// EXPO_TOKEN, and on GitHub also GH_TOKEN, GITHUB_REPOSITORY and PR_NUMBER.
import { appendFileSync } from 'node:fs';

import { mustRun } from './lib.mjs';

const MARKER = '<!-- takdis: native change -->';
const BUILDS_A_MONTH = 15;
const USABLE = ['NEW', 'IN_QUEUE', 'IN_PROGRESS', 'FINISHED'];

const json = (text) => JSON.parse(text.slice(text.search(/[[{]/)));

async function builds(...filters) {
  const args = ['build:list', '--platform', 'android', '--json', '--non-interactive', ...filters];
  return json((await mustRun('eas', args)).stdout);
}

/** The runtime version an APK of this commit would have, and whether there already is such an APK. */
async function inspect(variant) {
  const { stdout } = await mustRun(
    'npx',
    ['expo-updates', 'fingerprint:generate', '--platform', 'android'],
    { env: { APP_VARIANT: variant } },
  );
  const { hash } = json(stdout);
  const matching = await builds('--build-profile', variant, '--runtime-version', hash, '--limit', '10');
  return { hash, hasApk: matching.some((build) => USABLE.includes(build.status)) };
}

const [development, production, recent] = await Promise.all([
  inspect('development'),
  inspect('production'),
  builds('--limit', '50'),
]);
const month = new Date().toISOString().slice(0, 7);
const used = recent.filter((build) => build.createdAt.startsWith(month)).length;

const body = [
  MARKER,
  production.hasApk
    ? '✅ **No new APK needed.** Merging this sends an update to the installed app.'
    : '⚠️ **Merging this starts one production build on EAS.** No existing APK can run this code, ' +
      'so the new APK has to be installed by hand once it is ready.',
  '',
  development.hasApk
    ? 'The installed Portfolio Dev app can open the preview of this pull request.'
    : 'The preview needs a new Portfolio Dev app. It is not built automatically. To build it: ' +
      '`npx eas-cli@latest build --platform android --profile development`',
  '',
  `Builds started this month: ${used} of the ${BUILDS_A_MONTH} in the free plan.`,
  '',
  `<sub>Fingerprints: production \`${production.hash}\`, development \`${development.hash}\`</sub>`,
].join('\n');

console.log(body);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${body}\n`);

const repository = process.env.GITHUB_REPOSITORY;
const number = process.env.PR_NUMBER;
if (repository && number) {
  const comments = `repos/${repository}/issues/${number}/comments`;
  const { stdout } = await mustRun('gh', [
    'api', '--paginate', comments,
    '--jq', `.[] | select(.user.login == "github-actions[bot]" and (.body | startswith("${MARKER}"))) | .id`,
  ]);
  const [existing] = stdout.trim().split('\n').filter(Boolean);
  const target = existing
    ? ['--method', 'PATCH', `repos/${repository}/issues/comments/${existing}`]
    : ['--method', 'POST', comments];
  await mustRun('gh', ['api', ...target, '--input', '-'], { input: JSON.stringify({ body }) });
}
