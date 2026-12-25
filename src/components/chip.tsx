import { Pressable, StyleSheet } from 'react-native';

import { radius, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

/** One choice out of several. As a checkbox they combine; as a radio button only one is chosen. */
export function Chip({
  label,
  selected,
  onPress,
  role = 'checkbox',
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role?: 'checkbox' | 'radio';
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      role={role}
      aria-checked={selected}
      aria-label={label}
      onPress={onPress}
      hitSlop={spacing.xs}
      style={({ pressed }) => [
        styles.chip,
        { borderColor: selected ? colors.accent : colors.border },
        selected && { backgroundColor: colors.accentSurface },
        pressed && styles.pressed,
      ]}
    >
      {selected ? <Icon name="check" size={18} color={colors.accent} /> : null}
      <AppText variant="small" tone={selected ? 'accent' : 'text'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  pressed: { opacity: 0.7 },
});
