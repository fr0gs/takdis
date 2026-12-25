import type { PropsWithChildren, ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MAX_WIDTH, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';

/** A scrolling screen. Screens outside the tabs also have to stay clear of the navigation bar. */
export function Screen({
  children,
  insideTabs = false,
}: PropsWithChildren<{ insideTabs?: boolean }>) {
  const { bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.screen, { paddingBottom: spacing.xl + (insideTabs ? 0 : bottom) }]}
    >
      {children}
    </ScrollView>
  );
}

export function Section({ title, children }: PropsWithChildren<{ title?: string }>) {
  return (
    <View style={styles.section}>
      {title ? (
        <AppText variant="title" role="heading">
          {title}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

/** A label with its value on the right. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.fact}>
      <AppText tone="mutedText" style={styles.factLabel}>
        {label}
      </AppText>
      {typeof children === 'string' ? (
        <AppText style={styles.factValue}>{children}</AppText>
      ) : (
        children
      )}
    </View>
  );
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

const styles = StyleSheet.create({
  screen: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    padding: spacing.lg,
    gap: spacing.xxl,
  },
  section: { gap: spacing.md },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.lg },
  factLabel: { flexShrink: 0 },
  factValue: { flexShrink: 1, textAlign: 'right' },
  divider: { height: StyleSheet.hairlineWidth },
});
