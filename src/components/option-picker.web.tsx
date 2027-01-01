import { Host, Picker } from '@expo/ui';

import type { OptionPickerProps } from './option-picker';

/** A `<select>`. */
export function OptionPicker<T extends string>({
  label,
  value,
  options,
  onChange,
}: OptionPickerProps<T>) {
  return (
    <Host matchContents>
      <Picker selectedValue={value} onValueChange={onChange} accessibilityLabel={label}>
        {options.map((option) => (
          <Picker.Item key={option.value} label={option.label} value={option.value} />
        ))}
      </Picker>
    </Host>
  );
}
