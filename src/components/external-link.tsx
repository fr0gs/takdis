import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { spacing, TOUCH_SIZE, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';
import { Notice } from './notice';
import { useAction } from './use-action';

/** A web page, opened in the phone's browser. */
export function ExternalLink({ url, children }: { url: string; children: string }) {
  const { colors } = useTheme();
  const { result, run } = useAction();
  const open = () =>
    run('open', async () => {
      await Linking.openURL(url);
    });
  return (
    <View style={styles.link}>
      <Pressable role="link" onPress={open}>
        {({ pressed }) => (
          <View style={[styles.row, pressed && styles.pressed]}>
            <Icon name="open_in_new" size={18} color={colors.accent} />
            <AppText variant="strong" tone="accent" style={styles.text}>
              {children}
            </AppText>
          </View>
        )}
      </Pressable>
      {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Only as wide as its text, so that the space beside it doesn't open the page.
  link: { alignItems: 'flex-start', flexShrink: 1 },
  row: { minHeight: TOUCH_SIZE, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
});
