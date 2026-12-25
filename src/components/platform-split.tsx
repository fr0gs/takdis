import { StyleSheet, View } from 'react-native';

import { formatMoney, formatPercent, plural } from '@/portfolio/format';
import type { MoneyGroup } from '@/portfolio/totals';
import { PLATFORM_LABELS } from '@/portfolio/types';
import { radius, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';

/** How the current value is divided. The rows carry the numbers; the bar is only a picture of them. */
export function PlatformSplit({ group }: { group: MoneyGroup }) {
  const { colors } = useTheme();
  return (
    <View style={styles.split}>
      {group.value > 0 ? (
        <View style={styles.bar} aria-hidden importantForAccessibility="no-hide-descendants">
          {group.platforms
            .filter((share) => share.value > 0)
            .map((share) => (
              <View
                key={share.platform}
                style={{ flex: share.value, backgroundColor: colors.platforms[share.platform] }}
              />
            ))}
        </View>
      ) : null}
      {group.platforms.map((share) => (
        <View key={share.platform} style={styles.row} testID={`split-${share.platform}`}>
          <View style={[styles.swatch, { backgroundColor: colors.platforms[share.platform] }]} />
          <View style={styles.name}>
            <AppText>{PLATFORM_LABELS[share.platform]}</AppText>
            <AppText variant="small" tone="mutedText">
              {plural(share.companies, 'company', 'companies')}
            </AppText>
          </View>
          <View style={styles.amounts}>
            <AppText variant="strong">{formatMoney(share.value, group.currency)}</AppText>
            <AppText variant="small" tone="mutedText">
              {group.value > 0 ? `${formatPercent(share.value / group.value)} · ` : ''}
              {formatMoney(share.invested, group.currency)} invested
            </AppText>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  split: { gap: spacing.lg },
  // The gap keeps neighbouring colours apart for people who can't tell them from each other.
  bar: { flexDirection: 'row', height: 12, gap: 2, borderRadius: radius.sm, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: spacing.md },
  swatch: { width: 12, height: 12, borderRadius: 3, marginTop: 6 },
  name: { flex: 1 },
  amounts: { alignItems: 'flex-end' },
});
