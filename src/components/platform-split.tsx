import { Pressable, StyleSheet, View } from 'react-native';

import { formatMoney, formatPercent, plural } from '@/portfolio/format';
import type { PlatformShare } from '@/portfolio/totals';
import { PLATFORM_LABELS, type Platform } from '@/portfolio/types';
import { radius, spacing, TOUCH_SIZE, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

/**
 * How the current value is divided, in the currencies that were paid. The rows carry the numbers;
 * the bar is only a picture of them, and needs one currency to compare the platforms in.
 */
export function PlatformSplit({
  platforms,
  onSelect,
}: {
  platforms: PlatformShare[];
  onSelect: (platform: Platform) => void;
}) {
  const { colors } = useTheme();
  const parts = platforms.filter(({ share }) => share !== null && share > 0);
  return (
    <View style={styles.split}>
      {parts.length > 0 ? (
        <View style={styles.bar} aria-hidden importantForAccessibility="no-hide-descendants">
          {parts.map(({ platform, share }) => (
            <View
              key={platform}
              style={{ flex: share!, backgroundColor: colors.platforms[platform] }}
            />
          ))}
        </View>
      ) : null}
      {platforms.map(({ platform, companies, amounts, share }) => (
        <Pressable
          key={platform}
          role="button"
          onPress={() => onSelect(platform)}
          testID={`split-${platform}`}
        >
          {({ pressed }) => (
            <View style={[styles.row, pressed && styles.pressed]}>
              <View style={[styles.swatch, { backgroundColor: colors.platforms[platform] }]} />
              <View style={styles.name}>
                <AppText>{PLATFORM_LABELS[platform]}</AppText>
                <AppText variant="small" tone="mutedText">
                  {plural(companies, 'company', 'companies')}
                  {share === null ? '' : ` · ${formatPercent(share)}`}
                </AppText>
              </View>
              <View style={styles.amounts}>
                {amounts.map(({ currency, value, invested }) => (
                  <View key={currency} style={styles.amount}>
                    <AppText variant="strong">{formatMoney(value, currency)}</AppText>
                    <AppText variant="small" tone="mutedText">
                      {formatMoney(invested, currency)} invested
                    </AppText>
                  </View>
                ))}
              </View>
              <View style={styles.chevron}>
                <Icon name="chevron_right" color={colors.mutedText} />
              </View>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  split: { gap: spacing.lg },
  // The gap keeps neighbouring colours apart for people who can't tell them from each other.
  bar: { flexDirection: 'row', height: 12, gap: 2, borderRadius: radius.sm, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: spacing.md, minHeight: TOUCH_SIZE },
  pressed: { opacity: 0.6 },
  swatch: { width: 12, height: 12, borderRadius: 3, marginTop: 6 },
  name: { flex: 1 },
  amounts: { gap: spacing.sm },
  amount: { alignItems: 'flex-end' },
  chevron: { justifyContent: 'center' },
});
