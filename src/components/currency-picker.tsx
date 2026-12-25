import {
  DropdownMenu,
  Host,
  RNHostView,
  SelectableDropdownMenuItem,
  Text,
} from '@expo/ui/jetpack-compose';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { CURRENCIES, type Currency } from '@/portfolio/types';
import { radius, spacing, TOUCH_SIZE, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

export interface CurrencyPickerProps {
  /** For screen readers: what the currency is for. */
  label: string;
  value: Currency;
  onChange: (currency: Currency) => void;
}

/** Android's own menu. The `Picker` of Expo UI looks like a text field there, without an arrow. */
export function CurrencyPicker({ label, value, onChange }: CurrencyPickerProps) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Host matchContents>
      <DropdownMenu
        expanded={open}
        onDismissRequest={() => setOpen(false)}
        color={colors.background}
        cornerRadius={radius.md}
      >
        <DropdownMenu.Trigger>
          <RNHostView matchContents>
            <Pressable
              role="combobox"
              aria-label={label}
              aria-valuetext={value}
              aria-expanded={open}
              onPress={() => setOpen(true)}
              style={({ pressed }) => [
                styles.button,
                { borderColor: colors.border },
                pressed && styles.pressed,
              ]}
            >
              <AppText variant="strong">{value}</AppText>
              <Icon name="arrow_drop_down" color={colors.mutedText} />
            </Pressable>
          </RNHostView>
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
          {CURRENCIES.map((currency) => (
            <SelectableDropdownMenuItem
              key={currency}
              selected={currency === value}
              colors={{
                containerColor: 'transparent',
                textColor: colors.text,
                selectedContainerColor: colors.accentSurface,
                selectedTextColor: colors.accent,
              }}
              onClick={() => {
                setOpen(false);
                onChange(currency);
              }}
            >
              <SelectableDropdownMenuItem.Text>
                <Text>{currency}</Text>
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
