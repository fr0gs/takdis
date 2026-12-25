import { Host, Picker } from '@expo/ui';
import { StyleSheet } from 'react-native';

import { CURRENCIES, type Currency } from '@/portfolio/types';
import { useTheme } from '@/theme';

/** A dropdown. Android draws its own, the web a `<select>`. */
export function CurrencyPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Currency;
  onChange: (currency: Currency) => void;
}) {
  const { colors } = useTheme();
  return (
    <Host matchContents={{ vertical: true }} seedColor={colors.accent} style={styles.host}>
      <Picker selectedValue={value} onValueChange={onChange} accessibilityLabel={label}>
        {CURRENCIES.map((currency) => (
          <Picker.Item key={currency} label={currency} value={currency} />
        ))}
      </Picker>
    </Host>
  );
}

const styles = StyleSheet.create({
  // Without a width, the text field that Android uses is as wide as the screen.
  host: { width: 96 },
});
