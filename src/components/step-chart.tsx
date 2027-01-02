import { useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { formatDate, formatWholeMoney } from '@/portfolio/format';
import type { Currency } from '@/portfolio/types';
import { axisTicks, type TimelinePoint } from '@/portfolio/value-over-time';
import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';

const HEIGHT = 200;
const AXIS_WIDTH = 64;
const LABEL_HEIGHT = 16;
const DOT = 10;
const LARGEST_FONT = 1.2;

const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

/** Where a press landed in the pressed view. The phone and the browser name it differently. */
function pressedX({ nativeEvent }: GestureResponderEvent): number {
  const event: { locationX?: number; offsetX?: number } = nativeEvent;
  return event.locationX ?? event.offsetX ?? 0;
}

/** Flat until the next point, because nothing is known about the days in between. */
function Steps({
  points,
  thickness,
  color,
  testID,
}: {
  points: { x: number; y: number }[];
  thickness: number;
  color: string;
  testID: string;
}) {
  const half = Math.floor(thickness / 2);
  return points.slice(1).map((point, index) => {
    const before = points[index]!;
    const top = Math.min(before.y, point.y) - half;
    return (
      <View key={index} style={styles.line} testID={testID}>
        <View
          style={[
            styles.line,
            {
              left: before.x - half,
              top: before.y - half,
              width: point.x - before.x + thickness,
              height: thickness,
              backgroundColor: color,
            },
          ]}
        />
        <View
          style={[
            styles.line,
            {
              left: point.x - half,
              top,
              width: thickness,
              height: Math.abs(point.y - before.y) + thickness,
              backgroundColor: color,
            },
          ]}
        />
      </View>
    );
  });
}

/**
 * Two lines that go up and down in steps. Made of plain views, like the donut. It is only a picture,
 * so the numbers also have to be written near it.
 */
export function StepChart({
  points,
  currency,
  selected,
  onSelect,
}: {
  points: TimelinePoint[];
  currency: Currency;
  /** Which point is marked. */
  selected: number;
  onSelect: (index: number) => void;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const ticks = axisTicks(points.flatMap(({ invested, worth }) => [invested, worth ?? invested]));
  const lowest = ticks[0]!;
  const highest = ticks.at(-1)!;
  const first = dayNumber(points[0]!.date);
  const days = dayNumber(points.at(-1)!.date) - first;
  const plot = Math.max(width - AXIS_WIDTH - DOT, 0);

  // Everything is on one day at first, and then it is at the right, which is today.
  // Rounded, because a thin line between two pixels is drawn thicker than one on a pixel.
  const x = (date: string) =>
    DOT / 2 + Math.round(days > 0 ? ((dayNumber(date) - first) / days) * plot : plot);
  const y = (amount: number) =>
    Math.round((1 - (amount - lowest) / (highest - lowest)) * HEIGHT);

  const invested = points.map((point) => ({ x: x(point.date), y: y(point.invested) }));
  const worth = points.flatMap((point) =>
    point.worth === null ? [] : [{ x: x(point.date), y: y(point.worth) }],
  );
  const marked = points[selected]!;
  const markedX = x(marked.date);

  function selectAt(event: GestureResponderEvent) {
    const pressed = pressedX(event);
    const distances = points.map((point) => Math.abs(x(point.date) - pressed));
    onSelect(distances.indexOf(Math.min(...distances)));
  }

  return (
    <View
      testID="step-chart"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={styles.chart}
    >
      {ticks.map((tick) => (
        <View key={tick} style={[styles.tick, { top: LABEL_HEIGHT / 2 + y(tick) - LABEL_HEIGHT / 2 }]}>
          <AppText
            variant="caption"
            tone="mutedText"
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={LARGEST_FONT}
            style={styles.tickLabel}
          >
            {formatWholeMoney(tick, currency)}
          </AppText>
          <View style={[styles.grid, { backgroundColor: colors.border }]} />
        </View>
      ))}
      {width > 0 ? (
        <View style={styles.plot}>
          {selected < points.length - 1 ? (
            <View style={[styles.cursor, { left: markedX, backgroundColor: colors.mutedText }]} />
          ) : null}
          <Steps points={invested} thickness={1} color={colors.mutedText} testID="invested-step" />
          <Steps points={worth} thickness={3} color={colors.data} testID="worth-step" />
          {[
            { amount: marked.invested, color: colors.mutedText },
            { amount: marked.worth, color: colors.data },
          ].map(({ amount, color }) =>
            amount === null ? null : (
              <View
                key={color}
                style={[
                  styles.dot,
                  {
                    left: markedX - DOT / 2,
                    top: y(amount) - DOT / 2,
                    backgroundColor: color,
                    borderColor: colors.background,
                  },
                ]}
              />
            ),
          )}
          {/* On top and empty, so that the point of a press is counted from the corner of the plot. */}
          <Pressable
            testID="step-chart-press"
            accessible={false}
            focusable={false}
            onPress={selectAt}
            style={styles.press}
          />
        </View>
      ) : null}
      <View style={styles.dates}>
        {(days > 0 ? [points[0]!, points.at(-1)!] : [points.at(-1)!]).map(({ date }) => (
          <AppText
            key={date}
            variant="caption"
            tone="mutedText"
            maxFontSizeMultiplier={LARGEST_FONT}
          >
            {formatDate(date)}
          </AppText>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { height: LABEL_HEIGHT + HEIGHT + spacing.sm + LABEL_HEIGHT },
  tick: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: LABEL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tickLabel: { width: AXIS_WIDTH - spacing.sm, marginRight: spacing.sm, textAlign: 'right' },
  grid: { flex: 1, height: StyleSheet.hairlineWidth },
  plot: { position: 'absolute', left: AXIS_WIDTH, right: 0, top: LABEL_HEIGHT / 2, height: HEIGHT },
  press: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  line: { position: 'absolute' },
  cursor: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
  },
  dot: { position: 'absolute', width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 1 },
  dates: {
    position: 'absolute',
    left: AXIS_WIDTH,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
