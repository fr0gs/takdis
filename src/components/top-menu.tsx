import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MAX_WIDTH, spacing } from '@/theme';

import { TabButton } from './tab-button';
import { TabDropdown, type TabDropdownProps } from './tab-dropdown';

interface Option<T extends string> {
  value: T;
  label: string;
}

/** Several views behind one button. It keeps naming the one that was open last. */
function DropdownTab<T extends string>({
  options,
  value,
  onChange,
}: Omit<TabDropdownProps<T>, 'shown'>) {
  const open = options.find((option) => option.value === value);
  const [last, setLast] = useState(value);
  if (open && last !== value) setLast(value);
  const shown = open ?? options.find((option) => option.value === last) ?? options[0]!;
  return <TabDropdown options={options} value={value} shown={shown} onChange={onChange} />;
}

/**
 * Switches between the views of one screen. Stays in place while the view scrolls. A list of options
 * shares one button, which opens a menu of them.
 */
export function TopMenu<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (Option<T> | readonly Option<T>[])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View role="tablist" aria-label={label} style={styles.menu}>
      {options.map((option) =>
        'value' in option ? (
          <TabButton
            key={option.value}
            label={option.label}
            selected={option.value === value}
            testID={`view-${option.value}`}
            onPress={() => onChange(option.value)}
          />
        ) : (
          <DropdownTab key={option[0]!.value} options={option} value={value} onChange={onChange} />
        ),
      )}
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
    // A menu that opens from here goes over the view below.
    zIndex: 1,
  },
});
