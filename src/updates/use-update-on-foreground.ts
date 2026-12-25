import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

/** Development builds load their code from the computer, and the web page has no updates. */
export const updatesWork = Updates.isEnabled && !__DEV__ && Platform.OS !== 'web';

async function download(): Promise<void> {
  try {
    const { isAvailable, isRollBackToEmbedded } = await Updates.checkForUpdateAsync();
    if (isAvailable || isRollBackToEmbedded) await Updates.fetchUpdateAsync();
  } catch {
    // Offline, most likely. The next return to the app, or the next launch, tries again.
  }
}

/**
 * The launch check is configured in app.json. This one runs when the app comes back to the
 * foreground. It only downloads: restarting by itself would lose an import that is being checked,
 * because choosing a file also puts the app in the background. `UpdateNotice` offers the restart.
 */
export function useUpdateOnForeground(enabled = updatesWork): void {
  useEffect(() => {
    if (!enabled) return;
    let wasInBackground = false;
    let running = false;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') wasInBackground = true;
      if (state !== 'active' || !wasInBackground || running) return;
      wasInBackground = false;
      running = true;
      void download().finally(() => {
        running = false;
      });
    });
    return () => subscription.remove();
  }, [enabled]);
}
