// Builds the development variant as a release app, installs it on a local Android emulator and runs
// the Maestro flows in .maestro. The emulator is a new, empty one that has the settings of an
// installed one, and is deleted afterwards. So worktrees can do this at the same time, and your own
// emulator keeps its apps and data.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { ensureDeps } from './ensure-deps.mjs';
import { mustRun, ROOT, run } from './lib.mjs';

const APP_ID = 'com.fr0gs.portfolio.dev';
const AVD_HOME = join(ROOT, '.verify/avd');
const APK = join(ROOT, 'android/app/build/outputs/apk/release/app-release.apk');
/** Emulators run the processor type of the computer. */
const ABI = process.arch === 'arm64' ? 'arm64-v8a' : 'x86_64';
const env = { APP_VARIANT: 'development', EXPO_NO_TELEMETRY: '1', NODE_ENV: 'production' };

const exists = (paths) => paths.find((path) => path && existsSync(path));
const sdk = exists([
  process.env.ANDROID_HOME,
  process.env.ANDROID_SDK_ROOT,
  join(homedir(), 'Android/Sdk'),
  join(homedir(), 'Library/Android/sdk'),
]);
const maestro = exists([
  ...(process.env.PATH ?? '').split(':').map((folder) => join(folder, 'maestro')),
  join(homedir(), '.maestro/bin/maestro'),
]);
/** Building needs `javac`. Many computers have a Java that can only run programs. */
const gradleJdks = join(homedir(), '.gradle/jdks');
const jdk = [
  process.env.JAVA_HOME,
  '/opt/android-studio/jbr',
  join(homedir(), 'android-studio/jbr'),
  '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
  ...(existsSync(gradleJdks) ? readdirSync(gradleJdks).map((name) => join(gradleJdks, name)) : []),
].find((folder) => folder && existsSync(join(folder, 'bin/javac')));

function stop(message) {
  console.error(message);
  process.exit(1);
}

async function step(name, work) {
  const started = Date.now();
  const result = await work();
  console.log(`✓ ${name} (${((Date.now() - started) / 1000).toFixed(0)}s)`);
  return result;
}

/** Android's native project is generated. It only has to be generated again when this changes. */
async function nativeFingerprint() {
  const args = ['expo-updates', 'fingerprint:generate', '--platform', 'android'];
  const { stdout } = await mustRun('npx', args, { env });
  return JSON.parse(stdout.slice(stdout.indexOf('{'))).hash;
}

async function build() {
  const stamp = join(ROOT, 'android/.kogu-fingerprint');
  const fingerprint = await nativeFingerprint();
  if (!existsSync(stamp) || readFileSync(stamp, 'utf8') !== fingerprint) {
    await mustRun('npx', ['expo', 'prebuild', '--platform', 'android', '--clean', '--no-install'], {
      env: { ...env, CI: '1' },
    });
    writeFileSync(stamp, fingerprint);
  }
  await mustRun(
    './gradlew',
    [':app:assembleRelease', `-PreactNativeArchitectures=${ABI}`, '--console=plain', '--no-daemon'],
    { env: { ...env, ANDROID_HOME: sdk, JAVA_HOME: jdk }, cwd: join(ROOT, 'android') },
  );
}

/** Android's own cloud backup would copy the investments to Google. */
async function checkManifest() {
  const tools = readdirSync(join(sdk, 'build-tools')).sort((a, b) => parseInt(b) - parseInt(a))[0];
  const aapt = join(sdk, 'build-tools', tools, 'aapt2');
  const { stdout } = await mustRun(aapt, ['dump', 'xmltree', APK, '--file', 'AndroidManifest.xml']);
  if (!/allowBackup\([^)]*\)=false/.test(stdout)) throw new Error('allowBackup is not false.');
  if (!stdout.includes(`"${APP_ID}"`)) throw new Error(`The app is not ${APP_ID}.`);
}

function portIsFree(port) {
  return new Promise((resolve) => {
    const server = createServer()
      .once('error', () => resolve(false))
      .once('listening', () => server.close(() => resolve(true)))
      .listen(port, '127.0.0.1');
  });
}

/** Copies only the settings: which phone and which Android. */
function createAvd(model) {
  const source = join(process.env.ANDROID_AVD_HOME ?? join(homedir(), '.android/avd'), `${model}.ini`);
  const folder = /^path=(.+)$/m.exec(readFileSync(source, 'utf8'))?.[1].trim();
  const settings = readFileSync(join(folder, 'config.ini'), 'utf8')
    .split('\n')
    .filter((line) => !/^(AvdId|avd\.ini\.displayname|sdcard\.|hw\.sdCard)/.test(line));
  rmSync(AVD_HOME, { recursive: true, force: true });
  const copy = join(AVD_HOME, 'kogu.avd');
  mkdirSync(copy, { recursive: true });
  writeFileSync(join(copy, 'config.ini'), [...settings, 'hw.sdCard=no', ''].join('\n'));
  writeFileSync(join(AVD_HOME, 'kogu.ini'), `avd.ini.encoding=UTF-8\npath=${copy}\n`);
}

async function startEmulator(model) {
  createAvd(model);
  let port = 5580;
  while (!((await portIsFree(port)) && (await portIsFree(port + 1)))) {
    port += 2;
    if (port > 5680) throw new Error('No free port for an emulator.');
  }
  const log = openSync(join(ROOT, '.verify/emulator.log'), 'w');
  const emulator = spawn(
    join(sdk, 'emulator/emulator'),
    ['-avd', 'kogu', '-port', String(port), '-no-window', '-no-audio', '-no-boot-anim', '-no-snapshot'],
    { stdio: ['ignore', log, log], env: { ...process.env, ANDROID_AVD_HOME: AVD_HOME, ANDROID_SDK_ROOT: sdk } },
  );
  const serial = `emulator-${port}`;
  const adb = (...args) => run(join(sdk, 'platform-tools/adb'), ['-s', serial, ...args]);
  const quit = async () => {
    const closed = new Promise((resolve) => emulator.once('exit', resolve));
    await adb('emu', 'kill');
    await Promise.race([closed, sleep(20_000).then(() => emulator.kill('SIGKILL'))]);
    rmSync(AVD_HOME, { recursive: true, force: true });
  };
  for (let second = 0; second < 180; second += 2) {
    if (emulator.exitCode !== null) throw new Error('The emulator stopped while starting.');
    const { stdout } = await adb('shell', 'getprop', 'sys.boot_completed');
    if (stdout.trim() === '1') return { serial, adb, quit };
    await sleep(2000);
  }
  await quit();
  throw new Error('The emulator did not start within 3 minutes.');
}

if (!sdk) stop('No Android SDK found. Install Android Studio, or set ANDROID_HOME.');
const { stdout: avds } = await run(join(sdk, 'emulator/emulator'), ['-list-avds']);
const model = process.env.AVD ?? avds.split('\n').find((line) => /^[\w.-]+$/.test(line.trim()));
if (!model) stop('No Android emulator is installed. Create one in Android Studio (Device Manager).');
if (!jdk) stop('No JDK found. Install JDK 17 or newer, and set JAVA_HOME.');
if (!maestro) stop('Maestro is not installed. See https://docs.maestro.dev/getting-started/installing-maestro');

await ensureDeps();
let device;
try {
  // The emulator starts while the app is built.
  const [started] = await Promise.all([
    step(`emulator like ${model}`, () => startEmulator(model)).then((ready) => (device = ready)),
    step('build', build),
  ]);
  await step('manifest', checkManifest);
  await step('install', async () => {
    const installed = await started.adb('install', '-r', APK);
    if (installed.code !== 0) throw new Error(installed.output);
    const target = '/sdcard/Download/investments.csv';
    await started.adb('push', join(ROOT, 'e2e/fixtures/investments.csv'), target);
    await started.adb('shell', 'content', 'call', '--uri', 'content://media', '--method', 'scan_file', '--arg', target);
  });
  const maestroTest = (output, flows) => run(
    maestro,
    ['--device', started.serial, 'test', '--test-output-dir', `.verify/${output}`, flows],
    { env: { ANDROID_HOME: sdk, MAESTRO_CLI_NO_ANALYTICS: '1', MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: 'true' }, show: true },
  );
  const flows = await maestroTest('maestro', '.maestro');
  // Last, because with a PIN the emulator locks itself when its screen turns off.
  const pin = await started.adb('shell', 'locksettings', 'set-pin', '1234');
  if (pin.code !== 0) throw new Error(pin.output);
  const locked = await maestroTest('maestro-with-a-pin', '.maestro/with-a-pin');
  if (flows.code !== 0 || locked.code !== 0) throw new Error('A Maestro flow failed. Pictures and logs: .verify');
  console.log('\nverify:native passed');
} catch (error) {
  console.error(`\nverify:native failed\n${String(error.message).slice(-6000)}`);
  process.exitCode = 1;
} finally {
  await device?.quit();
}
