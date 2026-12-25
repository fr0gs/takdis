import { useState } from 'react';

type Result = { kind: 'done' | 'error'; message: string } | null;

/** Runs one thing at a time, and keeps what to tell the user about it. */
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<Result>(null);

  /** `work` returns the message to show, or nothing. `name` tells which button is busy. */
  async function run(name: string, work: () => Promise<string | void>): Promise<void> {
    if (busy) return;
    setBusy(name);
    setResult(null);
    try {
      const message = await work();
      setResult(message ? { kind: 'done', message } : null);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      setResult({ kind: 'error', message: `That didn’t work. ${reason}` });
    }
    setBusy(null);
  }

  return { busy, result, run };
}
