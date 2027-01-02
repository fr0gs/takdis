import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatDate, formatMoney } from '@/portfolio/format';
import { gain } from '@/portfolio/totals';
import {
  inPeriod,
  periodsOf,
  type Period,
  type Timeline,
  type TimelinePoint,
} from '@/portfolio/value-over-time';
import type { Currency } from '@/portfolio/types';
import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Chip } from './chip';
import { GainText } from './gain-text';
import { Fact } from './layout';
import { StepChart } from './step-chart';

const PERIOD_LABELS: Record<Period, string> = {
  '3_months': '3 months',
  '1_year': '1 year',
  all: 'All',
};

export const VALUE_CHART_ABOUT =
  'What you still hold plus money received, against what you paid. A round counts as the amount paid until its first value. Tap the chart to see a day.';

const worthText = ({ worth }: TimelinePoint, currency: Currency) =>
  worth === null ? 'Not known yet' : formatMoney(worth, currency);

/** The numbers of one day. The marks before the names also explain the lines of the chart. */
function Day({ point, currency }: { point: TimelinePoint; currency: Currency }) {
  const { colors } = useTheme();
  const money = {
    currency,
    invested: point.invested,
    value: point.worth ?? 0,
    proceeds: 0,
  };
  const rows = [
    { label: 'Value and received', text: worthText(point, currency), color: colors.data, height: 3 },
    {
      label: 'Invested',
      text: formatMoney(point.invested, currency),
      color: colors.mutedText,
      height: 1.5,
    },
  ];
  return (
    <View testID="chart-day">
      <AppText variant="strong">{formatDate(point.date)}</AppText>
      {rows.map(({ label, text, color, height }) => (
        <View key={label} style={styles.row}>
          <View style={[styles.mark, { height, backgroundColor: color }]} />
          <AppText tone="mutedText" style={styles.label}>
            {label}
          </AppText>
          <AppText variant="strong">{text}</AppText>
        </View>
      ))}
      {point.worth !== null && gain(money).amount !== 0 ? (
        <Fact label="Gain or loss">
          <GainText money={money} />
        </Fact>
      ) : null}
    </View>
  );
}

/** The value over time as a chart, and as a list for who can't see or read the chart. */
export function ValueChart({ timeline }: { timeline: Timeline }) {
  const { currency } = timeline;
  const periods = periodsOf(timeline.points);
  const [chosen, setChosen] = useState<Period>('all');
  const [day, setDay] = useState<string | null>(null);
  const [listed, setListed] = useState(false);
  // The data can change while this stays on screen, such as after a deletion.
  const period = periods.includes(chosen) ? chosen : 'all';
  const points = inPeriod(timeline.points, period);
  const found = points.findIndex(({ date }) => date === day);
  const selected = found === -1 ? points.length - 1 : found;

  return (
    <View style={styles.chart}>
      {periods.length > 1 ? (
        <View style={styles.periods} role="radiogroup" aria-label="Period of the chart">
          {periods.map((option) => (
            <Chip
              key={option}
              role="radio"
              label={PERIOD_LABELS[option]}
              selected={option === period}
              onPress={() => {
                setChosen(option);
                setDay(null);
              }}
            />
          ))}
        </View>
      ) : null}
      <Day point={points[selected]!} currency={currency} />
      <StepChart
        points={points}
        currency={currency}
        selected={selected}
        onSelect={(index) => setDay(points[index]!.date)}
      />
      <Button
        title={listed ? 'Hide the list' : 'Show as a list'}
        variant="secondary"
        onPress={() => setListed(!listed)}
      />
      {listed ? (
        <View style={styles.list} testID="chart-list">
          {[...points].reverse().map((point) => (
            <View key={point.date} accessible>
              <Fact label={formatDate(point.date)}>{worthText(point, currency)}</Fact>
              <AppText variant="small" tone="mutedText">
                {formatMoney(point.invested, currency)} invested
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: spacing.lg },
  periods: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  mark: { width: 16 },
  label: { flex: 1 },
  list: { gap: spacing.md },
});
