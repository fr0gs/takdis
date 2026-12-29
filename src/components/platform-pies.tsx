import { StyleSheet, View } from 'react-native';

import { formatMoney, formatShare, plural } from '@/portfolio/format';
import type { PlatformValueSplit } from '@/portfolio/insights';
import { PLATFORM_LABELS, type Platform } from '@/portfolio/types';
import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { BarList } from './bar-list';
import { Donut } from './donut';

/**
 * A pie chart of the current value, with a row for each platform. One per currency without rates.
 * A slice and its row both choose the platform.
 */
export function PlatformPies({
  splits,
  onSelect,
}: {
  splits: PlatformValueSplit[];
  onSelect: (platform: Platform) => void;
}) {
  const { colors } = useTheme();
  return splits.map(({ currency, value, slices }) => (
    <View key={currency} style={styles.split} testID={`platform-split-${currency}`}>
      {splits.length > 1 ? <AppText variant="strong">Paid in {currency}</AppText> : null}
      {value > 0 ? (
        <Donut
          center={formatMoney(value, currency)}
          slices={slices.map(({ platform, share }) => ({
            key: platform,
            share,
            color: colors.platforms[platform],
          }))}
          onSelect={onSelect}
        />
      ) : (
        <AppText tone="mutedText">Nothing is still held.</AppText>
      )}
      <BarList
        bars={slices.map(({ platform, value, share, companies }) => ({
          key: platform,
          label: PLATFORM_LABELS[platform],
          value: formatMoney(value, currency),
          detail: `${formatShare(share)} · ${plural(companies, 'company', 'companies')}`,
          length: share,
          color: colors.platforms[platform],
          onPress: () => onSelect(platform),
        }))}
      />
    </View>
  ));
}

const styles = StyleSheet.create({ split: { gap: spacing.lg } });
