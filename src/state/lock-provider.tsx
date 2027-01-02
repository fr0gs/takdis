import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState } from 'react-native';

import { LockCover } from '@/components/lock-cover';
import { authenticate, canAuthenticate } from '@/lock/authenticate';
import { isLockOn, saveLock } from '@/lock/saved-lock';

/** Leaving for less than this doesn't lock: choosing a file or reading an article also leaves. */
export const GRACE_MS = 60_000;

interface Lock {
  isOn: boolean;
  /** Asks for the fingerprint first. Nothing changes when that is cancelled. */
  change(isOn: boolean): Promise<void>;
}

/** `away` hides the screens while the app is in the background, before it is known for how long. */
type Phase = 'starting' | 'locked' | 'open' | 'away';

const LockContext = createContext<Lock | null>(null);

/**
 * Shows nothing of the app until it is unlocked. Locking again only covers the screens, so an
 * import or an edit that was going on is still there afterwards.
 */
export function LockProvider({ children }: PropsWithChildren) {
  const [isOn, setIsOn] = useState(false);
  const [phase, setPhase] = useState<Phase>('starting');
  const [wasOpened, setWasOpened] = useState(false);
  const leftAt = useRef<number | null>(null);

  const open = useCallback(() => {
    // The phone's PIN screen also puts the app in the background. Coming back from it is no return.
    leftAt.current = null;
    setPhase('open');
    setWasOpened(true);
  }, []);

  useEffect(() => {
    const start = (saved: boolean) => {
      setIsOn(saved);
      if (saved) setPhase('locked');
      else open();
    };
    // When it can't be read, asking is the safe side: the owner can always answer.
    void isLockOn().then(start, () => start(true));
  }, [open]);

  useEffect(() => {
    if (!isOn) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        leftAt.current = Date.now();
        setPhase((now) => (now === 'open' ? 'away' : now));
      } else if (state === 'active' && leftAt.current !== null) {
        const away = Date.now() - leftAt.current;
        leftAt.current = null;
        // Below zero, the clock was set back.
        const isShort = away >= 0 && away < GRACE_MS;
        setPhase((now) => (now === 'away' ? (isShort ? 'open' : 'locked') : now));
      }
    });
    return () => subscription.remove();
  }, [isOn]);

  const lock = useMemo(
    (): Lock => ({
      isOn,
      change: async (next) => {
        if (next && !(await canAuthenticate())) {
          throw new Error('Add a fingerprint or a PIN in the settings of your phone first.');
        }
        if (!(await authenticate(next ? 'Turn on the fingerprint lock' : 'Turn off the fingerprint lock'))) {
          return;
        }
        await saveLock(next);
        setIsOn(next);
        open();
      },
    }),
    [isOn, open],
  );

  return (
    <LockContext value={lock}>
      {wasOpened ? children : null}
      {phase === 'locked' || phase === 'away' ? (
        <LockCover isLocked={phase === 'locked'} onUnlocked={open} />
      ) : null}
    </LockContext>
  );
}

export function useLock(): Lock {
  const lock = use(LockContext);
  if (!lock) throw new Error('LockProvider is missing.');
  return lock;
}
