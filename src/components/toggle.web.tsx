import { StyleSheet, Switch, View } from 'react-native';

import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import type { ToggleProps } from './toggle';

export function Toggle({ label, value, onChange }: ToggleProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <AppText style={styles.label}>{label}</AppText>
      <Switch
        aria-label={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.accent, false: colors.border }}
        // Only react-native-web has it. Without it, the thumb is green.
        {...{ activeThumbColor: colors.onAccent }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  label: { flex: 1 },
});
