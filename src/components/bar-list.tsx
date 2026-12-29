import { Pressable, StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

export interface Bar {
  key: string;
  label: string;
  /** The number, written out. The bar only pictures it. */
  value: string;
  detail?: string;
  /** From 0 to 1 of the width. */
  length: number;
  /** Grey, for a group that stands apart from the others, such as "Not set". */
  muted?: boolean;
  /** The colour of this row in a pie chart above the list. Also shown as a dot before the label. */
  color?: string;
  /** Makes the row a button, with an arrow to show it. */
  onPress?: () => void;
}

/** One graph: a bar per row under its label, all from the same left edge. */
export function BarList({ bars, marker }: { bars: Bar[]; marker?: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.list}>
      {bars.map(({ key, label, value, detail, length, muted, color, onPress }) => {
        const content = (
          <>
            <View style={styles.heading}>
              {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
              <AppText style={styles.label}>{label}</AppText>
              <AppText variant="strong">{value}</AppText>
              {onPress ? (
                <View style={styles.arrow}>
                  <Icon name="chevron_right" color={colors.mutedText} />
                </View>
              ) : null}
            </View>
            {/* A row of nothing has no bar, unless it has to show where the mark is. */}
            {length > 0 || marker !== undefined ? (
              <View style={styles.track} aria-hidden importantForAccessibility="no-hide-descendants">
                {length > 0 ? (
                  <View
                    testID="bar-fill"
                    style={[
                      styles.fill,
                      {
                        width: `${length * 100}%`,
                        backgroundColor: color ?? (muted ? colors.mutedText : colors.data),
                      },
                    ]}
                  />
                ) : null}
                {marker === undefined ? null : (
                  <View
                    style={[styles.marker, { left: `${marker * 100}%`, backgroundColor: colors.text }]}
                  />
                )}
              </View>
            ) : null}
            {detail ? (
              <AppText variant="small" tone="mutedText">
                {detail}
              </AppText>
            ) : null}
          </>
        );
        return onPress ? (
          <Pressable
            key={key}
            role="button"
            onPress={onPress}
            testID="bar"
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            {content}
          </Pressable>
        ) : (
          // One item for a screen reader, rather than three.
          <View key={key} accessible style={styles.item} testID="bar">
            {content}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.lg },
  item: { gap: spacing.xs },
  pressed: { opacity: 0.6 },
  // As high as a line of text, so that it doesn't push the bar down.
  arrow: { height: 24, justifyContent: 'center', marginHorizontal: -spacing.sm },
  heading: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.lg },
  dot: { width: 12, height: 12, borderRadius: 3, marginTop: 6, marginRight: -spacing.sm },
  // A long name wraps, and never pushes the number off the screen.
  label: { flex: 1 },
  track: { height: 14, justifyContent: 'center' },
  // Square where the bars start, rounded where they end. A small amount still shows.
  fill: {
    height: 8,
    minWidth: 2,
    borderTopRightRadius: radius.sm / 2,
    borderBottomRightRadius: radius.sm / 2,
  },
  marker: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1 },
});
