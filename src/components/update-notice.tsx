import { reloadAsync, useUpdates } from 'expo-updates';

import { updatesWork } from '@/updates/use-update-on-foreground';

import { Button } from './button';
import { Notice } from './notice';

export function UpdateNotice() {
  const { isUpdatePending } = useUpdates();
  if (!updatesWork || !isUpdatePending) return null;
  return (
    <Notice action={<Button title="Restart to update" onPress={() => void reloadAsync()} />}>
      A new version of the app is ready.
    </Notice>
  );
}
