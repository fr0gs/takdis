import {
  DropdownMenu,
  Host,
  RNHostView,
  SelectableDropdownMenuItem,
  Text,
} from '@expo/ui/jetpack-compose';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { radius, spacing, TOUCH_SIZE, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

export interface OptionPickerProps<T extends string> {
  /** For screen readers: what the choice is for. */
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  testID?: string;
}

/** Android's own menu. The `Picker` of Expo UI looks like a text field there, without an arrow. */
export function OptionPicker<T extends string>({
  label,
  value,
  options,
  onChange,
  testID,
}: OptionPickerProps<T>) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const chosen = options.find((option) => option.value === value)!.label;
  return (
    <Host matchContents>
      <DropdownMenu
        expanded={open}
        onDismissRequest={() => setOpen(false)}
        color={colors.surface}
        cornerRadius={radius.md}
      >
        <DropdownMenu.Trigger>
          <RNHostView matchContents>
            <Pressable
              role="combobox"
              aria-label={label}
              aria-valuetext={chosen}
              aria-expanded={open}
              testID={testID}
              onPress={() => setOpen(true)}
              style={({ pressed }) => [
                styles.button,
                { borderColor: colors.border },
                pressed && styles.pressed,
              ]}
            >
              <AppText variant="strong">{chosen}</AppText>
              <Icon name="arrow_drop_down" color={colors.mutedText} />
            </Pressable>
          </RNHostView>
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
          {options.map((option) => (
            <SelectableDropdownMenuItem
              key={option.value}
              selected={option.value === value}
              colors={{
                containerColor: 'transparent',
                textColor: colors.text,
                selectedContainerColor: colors.accentSurface,
                selectedTextColor: colors.accent,
              }}
              onClick={() => {
                setOpen(false);
                onChange(option.value);
              }}
            >
              <SelectableDropdownMenuItem.Text>
                <Text>{option.label}</Text>
              </SelectableDropdownMenuItem.Text>
            </SelectableDropdownMenuItem>
          ))}
        </DropdownMenu.Items>
      </DropdownMenu>
    </Host>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  pressed: { opacity: 0.7 },
});
