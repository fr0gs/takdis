import { useEffect } from 'react';
import { AppState } from 'react-native';

/**
 * Refreshes when the app starts and whenever it comes back to the foreground. `refresh` decides
 * whether the saved rates are old enough to go online.
 */
export function useRefreshRates(refresh: () => Promise<void>, ready: boolean): void {
  useEffect(() => {
    if (!ready) return;
    // Offline is normal. The saved rates stay, and the screens show their date.
    const quietly = () => void refresh().catch(() => {});
    quietly();
    let wasInBackground = false;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') wasInBackground = true;
      if (state !== 'active' || !wasInBackground) return;
      wasInBackground = false;
      quietly();
    });
    return () => subscription.remove();
  }, [refresh, ready]);
}
