import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius, spacing, TOUCH_SIZE, useTheme } from '@/theme';

import { AppText } from './app-text';
import { TabButton } from './tab-button';
import type { TabDropdownProps } from './tab-dropdown';

/** A plain menu under the button, for the browser tests. The phone has Android's own. */
export function TabDropdown<T extends string>({
  options,
  value,
  shown,
  onChange,
}: TabDropdownProps<T>) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <TabButton
        arrow
        label={shown.label}
        selected={value === shown.value}
        aria-expanded={open}
        testID="view-menu"
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <View role="radiogroup" style={[styles.menu, { backgroundColor: colors.surface }]}>
          {options.map((option) => (
            <Pressable
              key={option.value}
              role="radio"
              aria-checked={option.value === value}
              testID={`view-${option.value}`}
              onPress={() => {
                setOpen(false);
                onChange(option.value);
              }}
              style={[styles.item, option.value === value && { backgroundColor: colors.accentSurface }]}
            >
              <AppText tone={option.value === value ? 'accent' : 'text'}>{option.label}</AppText>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    top: TOUCH_SIZE + spacing.xs,
    left: 0,
    minWidth: 160,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
  },
  item: { minHeight: TOUCH_SIZE, justifyContent: 'center', paddingHorizontal: spacing.lg },
});
