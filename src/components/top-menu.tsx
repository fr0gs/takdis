import { Pressable, StyleSheet, View } from 'react-native';

import { MAX_WIDTH, radius, spacing, TOUCH_SIZE, useTheme } from '@/theme';

import { AppText } from './app-text';

/** Switches between the views of one screen. Stays in place while the view scrolls. */
export function TopMenu<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View role="tablist" aria-label={label} style={styles.menu}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            role="tab"
            aria-selected={selected}
            testID={`view-${option.value}`}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.item,
              { backgroundColor: selected ? colors.text : colors.surface },
              pressed && styles.pressed,
            ]}
          >
            <AppText variant="strong" style={selected && { color: colors.background }}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  menu: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  item: {
    minHeight: TOUCH_SIZE,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  pressed: { opacity: 0.7 },
});
