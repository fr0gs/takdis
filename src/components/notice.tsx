import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';

/** A short message about what is on the screen. Errors are announced by screen readers. */
export function Notice({
  tone = 'info',
  children,
  action,
}: {
  tone?: 'info' | 'error';
  children: string;
  action?: ReactNode;
}) {
  const { colors } = useTheme();
  const isError = tone === 'error';
  return (
    <View
      role={isError ? 'alert' : 'status'}
      style={[
        styles.notice,
        isError
          ? { borderColor: colors.negative }
          : { borderColor: colors.accentSurface, backgroundColor: colors.accentSurface },
      ]}
    >
      <AppText variant="small" tone={isError ? 'negative' : 'text'}>
        {children}
      </AppText>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1 },
});
