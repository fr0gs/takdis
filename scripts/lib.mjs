import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Runs a command and collects its output. With `show`, prints it while it runs. */
export function run(command, args, { env, show = false, cwd = ROOT, input } = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, ...env },
      stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
    });
    if (input !== undefined) child.stdin.end(input);
    let output = '';
    let stdout = '';
    const collect = (stream, isStdout) =>
      stream.on('data', (chunk) => {
        output += chunk;
        if (isStdout) stdout += chunk;
        if (show) process.stdout.write(chunk);
      });
    collect(child.stdout, true);
    collect(child.stderr, false);
    const finish = (code, extra = '') =>
      resolve({ code, output: output + extra, stdout, seconds: (Date.now() - started) / 1000 });
    child.on('error', (error) => finish(127, `\n${error.message}\n`));
    child.on('close', (code) => finish(code ?? 1));
  });
}

/** Like `run`, but a failure stops the script with the whole output. */
export async function mustRun(command, args, options) {
  const result = await run(command, args, options);
  if (result.code !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed (${result.code})\n${result.output}`);
  }
  return result;
}
