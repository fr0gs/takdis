import { useLock } from '@/state/lock-provider';

import { AppText } from './app-text';
import { Section } from './layout';
import { Notice } from './notice';
import { Toggle } from './toggle';
import { useAction } from './use-action';

export function LockSettings() {
  const { isOn, change } = useLock();
  const { result, run } = useAction();
  return (
    <Section title="Security">
      <Toggle
        label="Fingerprint lock"
        value={isOn}
        onChange={(next) => void run('lock', () => change(next))}
      />
      <AppText tone="mutedText">
        Asks for your fingerprint when the app opens, and when you come back after a minute or more.
        The PIN, pattern or password of your phone works too.
      </AppText>
      {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
    </Section>
  );
}
