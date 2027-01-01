import { CURRENCIES, type Currency } from '@/portfolio/types';

import { OptionPicker } from './option-picker';

const OPTIONS = CURRENCIES.map((currency) => ({ value: currency, label: currency }));

export function CurrencyPicker(props: {
  /** For screen readers: what the currency is for. */
  label: string;
  value: Currency;
  onChange: (currency: Currency) => void;
}) {
  return <OptionPicker {...props} options={OPTIONS} />;
}
