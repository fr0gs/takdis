import { useEffect, useEffectEvent } from 'react';
import { BackHandler, Modal, StyleSheet, View } from 'react-native';

import { authenticate } from '@/lock/authenticate';
import { MAX_WIDTH, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Icon } from './icon';
import { Notice } from './notice';
import { useAction } from './use-action';

function Locked({ onUnlocked }: { onUnlocked: () => void }) {
  const { colors } = useTheme();
  const { result, run } = useAction();
  const unlock = () =>
    run('unlock', async () => {
      if (await authenticate('Unlock Kogu')) onUnlocked();
    });

  const askAtOnce = useEffectEvent(unlock);
  useEffect(() => {
    void askAtOnce();
  }, []);

  return (
    <View style={styles.content}>
      <Icon name="lock" size={48} color={colors.accent} />
      <AppText variant="title" role="heading">
        Kogu is locked
      </AppText>
      <Button title="Unlock" onPress={unlock} />
      {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
    </View>
  );
}

/** A window of its own, so that it is also on top of a menu or a list that was left open. */
export function LockCover({
  isLocked,
  onUnlocked,
}: {
  isLocked: boolean;
  onUnlocked: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Modal
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      // The back button leaves the app, as it does on the first screen.
      onRequestClose={() => BackHandler.exitApp()}
    >
      <View style={[styles.cover, { backgroundColor: colors.background }]}>
        {isLocked ? <Locked onUnlocked={onUnlocked} /> : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  cover: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  content: { maxWidth: MAX_WIDTH, alignItems: 'center', gap: spacing.lg },
});
