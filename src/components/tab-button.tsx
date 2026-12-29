import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { radius, spacing, TOUCH_SIZE, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

/** One button of the top menu. With an arrow when it opens a menu of its own. */
export function TabButton({
  label,
  selected,
  arrow = false,
  ...props
}: Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  selected: boolean;
  arrow?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      {...props}
      role="tab"
      aria-selected={selected}
      style={({ pressed }) => [
        styles.item,
        arrow && styles.withArrow,
        { backgroundColor: selected ? colors.text : colors.surface },
        pressed && styles.pressed,
      ]}
    >
      <AppText variant="strong" style={selected && { color: colors.background }}>
        {label}
      </AppText>
      {arrow ? (
        <Icon name="arrow_drop_down" color={selected ? colors.background : colors.mutedText} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    minHeight: TOUCH_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  withArrow: { paddingRight: spacing.sm },
  pressed: { opacity: 0.7 },
});
