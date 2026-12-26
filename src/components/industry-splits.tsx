import { StyleSheet, View } from 'react-native';

import { formatMoney, formatShare, plural } from '@/portfolio/format';
import { INDUSTRY_COLORS, type IndustrySlice, type IndustrySplit } from '@/portfolio/insights';
import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { BarList } from './bar-list';
import { Donut } from './donut';

/** A pie chart of the current value, with a row for each industry. One per currency without rates. */
export function IndustrySplits({ splits }: { splits: IndustrySplit[] }) {
  const { colors } = useTheme();
  const colorOf = ({ key, color }: IndustrySlice) => {
    if (color !== null) return colors.slices[color]!;
    return key === '' ? colors.mutedText : colors.otherSlice;
  };
  return splits.map(({ currency, value, slices }) => {
    // The industries without a colour of their own are one slice, before "Not set".
    const others = slices.filter(({ key, color }) => key !== '' && color === null);
    const ring = [
      ...slices.filter(({ color }) => color !== null),
      ...(others.length > 0
        ? [{ ...others[0]!, share: others.reduce((total, { share }) => total + share, 0) }]
        : []),
      ...slices.filter(({ key }) => key === ''),
    ];
    return (
      <View key={currency} style={styles.split} testID={`industry-split-${currency}`}>
        {splits.length > 1 ? <AppText variant="strong">Paid in {currency}</AppText> : null}
        {slices.length === 0 ? (
          <AppText tone="mutedText">Nothing is still held.</AppText>
        ) : (
          <>
            <Donut
              center={formatMoney(value, currency)}
              slices={ring.map((slice) => ({
                key: slice.key,
                share: slice.share,
                color: colorOf(slice),
              }))}
            />
            {others.length > 0 ? (
              <AppText variant="small" tone="mutedText">
                {`Only ${INDUSTRY_COLORS} industries have their own colour. The others share one slice.`}
              </AppText>
            ) : null}
            <BarList
              bars={slices.map((slice) => ({
                key: slice.key,
                label: slice.label,
                value: formatMoney(slice.value, currency),
                detail: `${formatShare(slice.share)} · ${plural(slice.companies, 'company', 'companies')}`,
                length: slice.share,
                color: colorOf(slice),
              }))}
            />
          </>
        )}
      </View>
    );
  });
}

const styles = StyleSheet.create({ split: { gap: spacing.lg } });
