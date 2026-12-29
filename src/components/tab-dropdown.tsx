import {
  DropdownMenu,
  Host,
  RNHostView,
  SelectableDropdownMenuItem,
  Text,
} from '@expo/ui/jetpack-compose';
import { useState } from 'react';

import { radius, useTheme } from '@/theme';

import { TabButton } from './tab-button';

export interface TabDropdownProps<T extends string> {
  options: readonly { value: T; label: string }[];
  /** The view that is open, which may be none of the options. */
  value: T;
  /** The one of the options that the button names. */
  shown: { value: T; label: string };
  onChange: (value: T) => void;
}

/** A button of the top menu that opens Android's own menu, as the currency picker does. */
export function TabDropdown<T extends string>({
  options,
  value,
  shown,
  onChange,
}: TabDropdownProps<T>) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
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
            <TabButton
              arrow
              label={shown.label}
              selected={value === shown.value}
              aria-expanded={open}
              testID="view-menu"
              onPress={() => setOpen(true)}
            />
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
