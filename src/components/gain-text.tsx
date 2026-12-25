import { formatSignedMoney, formatSignedPercent } from '@/portfolio/format';
import { gain, type Money } from '@/portfolio/totals';

import { AppText, type AppTextProps } from './app-text';

/** What was gained or lost, counting money already received. The sign says it, not just the colour. */
export function GainText({ money, ...props }: { money: Money } & Omit<AppTextProps, 'tone'>) {
  const { amount, ratio } = gain(money);
  return (
    <AppText {...props} tone={amount > 0 ? 'positive' : amount < 0 ? 'negative' : 'mutedText'}>
      {formatSignedMoney(amount, money.currency)}
      {ratio === null ? '' : ` (${formatSignedPercent(ratio)})`}
    </AppText>
  );
}
