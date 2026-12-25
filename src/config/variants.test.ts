import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { ConfigContext } from 'expo/config';
import { parse } from 'yaml';

import appConfig from '../../app.config';
import appJson from '../../app.json';
import easJson from '../../eas.json';
import packageJson from '../../package.json';

const WORKFLOWS = join(__dirname, '../../.github/workflows');
const VARIANTS = ['development', 'production'] as const;

interface Step {
  uses?: string;
  run?: string;
  with?: Record<string, string>;
}
interface Workflow {
  on: unknown;
  jobs: Record<string, { env?: Record<string, string>; 'runs-on': string; steps: Step[] }>;
}

const workflow = (name: string) => parse(readFileSync(join(WORKFLOWS, name), 'utf8')) as Workflow;

function configFor(variant: string | undefined) {
  const before = process.env.APP_VARIANT;
  if (variant === undefined) delete process.env.APP_VARIANT;
  else process.env.APP_VARIANT = variant;
  try {
    return appConfig({ config: appJson.expo } as unknown as ConfigContext);
  } finally {
    if (before === undefined) delete process.env.APP_VARIANT;
    else process.env.APP_VARIANT = before;
  }
}

test('the variants are two different apps, and forgetting APP_VARIANT gives the development one', () => {
  expect(configFor('production')).toMatchObject({
    name: 'Portfolio',
    android: { package: 'com.fr0gs.portfolio', allowBackup: false },
  });
  expect(configFor('development')).toMatchObject({
    name: 'Portfolio Dev',
    android: { package: 'com.fr0gs.portfolio.dev', allowBackup: false },
  });
  expect(configFor(undefined)).toEqual(configFor('development'));
  expect(() => configFor('staging')).toThrow('APP_VARIANT is "staging"');
});

// The variant is part of the fingerprint. If one of these differs, updates never reach the app.
test.each(VARIANTS)('the %s build profile uses its own variant, channel and environment', (variant) => {
  expect(easJson.build[variant]).toMatchObject({
    channel: variant,
    environment: variant,
    env: { APP_VARIANT: variant },
  });
});

test('previews of pull requests are for the development app', () => {
  const { preview } = workflow('pull-request.yml').jobs;
  const step = preview?.steps.find(({ uses }) => uses?.includes('/preview@'));
  expect(preview?.env?.APP_VARIANT).toBe('development');
  expect(step?.with?.command).toContain('--environment development');
  expect(step?.with?.command).not.toContain('--branch production');
});

test('main is deployed to the production app', () => {
  const { deploy } = workflow('main.yml').jobs;
  const step = deploy?.steps.find(({ uses }) => uses?.includes('/continuous-deploy-fingerprint@'));
  expect(deploy?.env?.APP_VARIANT).toBe('production');
  expect(step?.with).toMatchObject({
    profile: 'production',
    branch: 'production',
    environment: 'production',
    platform: 'android',
  });
});

test('local commands use the development app', () => {
  expect(packageJson.scripts.start).toContain('APP_VARIANT=development ');
  expect(packageJson.scripts.web).toContain('APP_VARIANT=development ');
});

test.each(readdirSync(WORKFLOWS))('%s is safe for a public repository and free', (name) => {
  const text = readFileSync(join(WORKFLOWS, name), 'utf8');
  const { on, jobs } = workflow(name);
  expect(JSON.stringify(on)).not.toContain('pull_request_target');
  for (const job of Object.values(jobs)) {
    expect(job['runs-on']).toBe('ubuntu-latest');
    for (const { uses } of job.steps) if (uses) expect(uses).toMatch(/@[0-9a-f]{40}$/);
  }
  expect(text).toMatch(/^permissions:\n {2}contents: read\n$/m);
});
