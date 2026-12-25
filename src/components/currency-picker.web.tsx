import { Host, Picker } from '@expo/ui';

import { CURRENCIES } from '@/portfolio/types';

import type { CurrencyPickerProps } from './currency-picker';

/** A `<select>`. */
export function CurrencyPicker({ label, value, onChange }: CurrencyPickerProps) {
  return (
    <Host matchContents>
      <Picker selectedValue={value} onValueChange={onChange} accessibilityLabel={label}>
        {CURRENCIES.map((currency) => (
          <Picker.Item key={currency} label={currency} value={currency} />
        ))}
      </Picker>
    </Host>
  );
}
