import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BarList, type Bar } from '@/components/bar-list';
import { Button } from '@/components/button';
import { CurrencyPicker } from '@/components/currency-picker';
import { Screen, Section } from '@/components/layout';
import { Notice } from '@/components/notice';
import { TopMenu } from '@/components/top-menu';
import { VALUE_CHART_ABOUT, ValueChart } from '@/components/value-chart';
import { toIsoDate } from '@/portfolio/dates';
import {
  formatDate,
  formatMoney,
  formatMultiple,
  formatShare,
  plural,
} from '@/portfolio/format';
import {
  bestAndWorst,
  buildInsights,
  type AgeGroup,
  type Allocation,
  type CompanyMultiple,
  type CurrencyInsights,
  type ValuationAge,
  type YearInvested,
} from '@/portfolio/insights';
import { defaultCurrency } from '@/portfolio/totals';
import type { Currency } from '@/portfolio/types';
import { valueOverTime } from '@/portfolio/value-over-time';
import { usePortfolio } from '@/state/portfolio-provider';
import { spacing } from '@/theme';

const VIEWS = [
  { value: 'today', label: 'Today' },
  { value: 'time', label: 'Over time' },
] as const;

const AGE_LABELS: Record<ValuationAge, string> = {
  under_6_months: 'Under 6 months',
  '6_to_12_months': '6 to 12 months',
  '1_to_2_years': '1 to 2 years',
  '2_years_or_more': '2 years or more',
  no_date: 'No valuation date',
  no_value: 'No current value',
};

/** Bar lengths are measured against the largest of the graph. */
function lengths(amounts: number[]): number[] {
  const largest = Math.max(...amounts, 0);
  return amounts.map((amount) => (largest > 0 ? amount / largest : 0));
}

function multipleDetail(company: CompanyMultiple, currency: Currency): string {
  const { returned, invested, rounds, valuedAtCost, exitsWithoutProceeds } = company;
  const notes = [`${formatMoney(returned, currency)} from ${formatMoney(invested, currency)} invested`];
  if (valuedAtCost > 0) {
    notes.push(
      valuedAtCost === rounds
        ? 'no current value'
        : `${valuedAtCost} of ${rounds} rounds without a current value`,
    );
  }
  if (exitsWithoutProceeds > 0) notes.push('exit with no amount received');
  return notes.join(' · ');
}

function Multiples({ multiples, currency }: CurrencyInsights) {
  const [showAll, setShowAll] = useState(false);
  // At least 1, so that the mark for "money back" is always on the graph.
  const largest = Math.max(1, ...multiples.map(({ multiple }) => multiple));
  const bars = (companies: CompanyMultiple[]) => (
    <BarList
      marker={1 / largest}
      bars={companies.map((company) => ({
        key: company.key,
        label: company.name,
        value: formatMultiple(company.multiple),
        detail: multipleDetail(company, currency),
        length: company.multiple / largest,
      }))}
    />
  );
  const { best, hidden, worst } = bestAndWorst(multiples);

  if (hidden === 0) return bars(best);
  if (showAll) {
    return (
      <>
        {bars(multiples)}
        <Button
          title="Show only the best and worst"
          variant="secondary"
          onPress={() => setShowAll(false)}
        />
      </>
    );
  }
  return (
    <>
      <AppText variant="strong">Best {best.length}</AppText>
      {bars(best)}
      <Button
        title={`Show all ${plural(multiples.length, 'company', 'companies')}`}
        variant="secondary"
        onPress={() => setShowAll(true)}
      />
      <AppText variant="strong">Worst {worst.length}</AppText>
      {bars(worst)}
    </>
  );
}

/** "3 investments", or "No investments" rather than "0% · 0 investments" for an empty group. */
function investmentCount(count: number, share?: number): string {
  if (count === 0) return 'No investments';
  const counted = plural(count, 'investment');
  return share === undefined ? counted : `${formatShare(share)} · ${counted}`;
}

function yearBars(years: YearInvested[], currency: Currency): Bar[] {
  const length = lengths(years.map(({ invested }) => invested));
  return years.map(({ year, invested, investments }, index) => ({
    key: String(year),
    label: year === null ? 'Not known' : String(year),
    value: formatMoney(invested, currency),
    detail: investmentCount(investments),
    length: length[index]!,
    muted: year === null,
  }));
}

function allocationBars(groups: Allocation[], currency: Currency): Bar[] {
  const length = lengths(groups.map(({ value }) => value));
  return groups.map(({ key, label, value, share, companies }, index) => ({
    key,
    label,
    value: formatMoney(value, currency),
    detail: `${formatShare(share)} · ${plural(companies, 'company', 'companies')}`,
    length: length[index]!,
    muted: key === '',
  }));
}

function ageBars(groups: AgeGroup[], currency: Currency): Bar[] {
  const length = lengths(groups.map(({ value }) => value));
  return groups.map(({ age, value, share, investments }, index) => ({
    key: age,
    label: AGE_LABELS[age],
    value: formatMoney(value, currency),
    detail: investmentCount(investments, share),
    length: length[index]!,
    muted: age === 'no_date' || age === 'no_value',
  }));
}

/** One question about the portfolio, answered once per currency while a rate is missing. */
function Graph<T extends { currency: Currency }>({
  title,
  about,
  testID,
  views,
  children,
}: {
  title: string;
  about: string;
  testID: string;
  views: T[];
  children: (view: T) => ReactNode;
}) {
  return (
    <View testID={testID}>
      <Section title={title}>
        <AppText variant="small" tone="mutedText">
          {about}
        </AppText>
        {views.map((view) => (
          <View key={view.currency} style={styles.view} testID={`${testID}-${view.currency}`}>
            {views.length > 1 ? <AppText variant="strong">Paid in {view.currency}</AppText> : null}
            {children(view)}
          </View>
        ))}
      </Section>
    </View>
  );
}

function AllocationGraph({ groups, currency }: { groups: Allocation[]; currency: Currency }) {
  if (groups.length === 0) return <AppText tone="mutedText">Nothing is still held.</AppText>;
  return <BarList bars={allocationBars(groups, currency)} />;
}

export function InsightsScreen() {
  const { investments, histories, rates, ratesDate } = usePortfolio();
  const view = useLocalSearchParams<{ view?: string }>().view === 'time' ? 'time' : 'today';
  const [chosen, setChosen] = useState<Currency | null>(null);
  const currency = chosen ?? defaultCurrency(investments, rates);

  if (investments.length === 0) {
    return (
      <View style={styles.empty}>
        <AppText tone="mutedText">No investments yet.</AppText>
        <Button title="Import a CSV file" onPress={() => router.push('/import')} />
      </View>
    );
  }

  const today = toIsoDate(new Date());
  const { views, missingRates, valuedAtCost } = buildInsights(
    investments,
    rates,
    currency,
    today,
  );
  const isConverted =
    missingRates.length === 0 && investments.some((i) => i.currency !== currency);
  return (
    <View style={styles.screen}>
      <TopMenu
        label="View of the insights"
        options={VIEWS}
        value={view}
        onChange={(next) => router.setParams({ view: next })}
      />
      {/* A new one for each view, so that it starts at the top. */}
      <Screen key={view} insideTabs>
        <View style={styles.top} testID="insights-top">
          <View style={styles.header}>
            <AppText tone="mutedText">Amounts in</AppText>
            <CurrencyPicker label="Currency of the graphs" value={currency} onChange={setChosen} />
          </View>
          {missingRates.length > 0 ? (
            <Notice
              action={
                <Button
                  title="See exchange rates"
                  variant="secondary"
                  onPress={() => router.navigate('/settings')}
                />
              }
            >
              {`Graphs in ${currency} need a rate for ${missingRates.join(' and ')}, which needs a connection. Until then there is one for each currency paid.`}
            </Notice>
          ) : null}
          {isConverted ? (
            <AppText variant="small" tone="mutedText">
              Converted with {ratesDate ? `the rates of ${formatDate(ratesDate)}` : 'your rates'}
              {view === 'time' ? ', for every day' : ''}.
            </AppText>
          ) : null}
          {valuedAtCost > 0 ? (
            <AppText variant="small" tone="mutedText">
              {plural(valuedAtCost, 'investment')} without a current value{' '}
              {valuedAtCost === 1 ? 'counts' : 'count'} as the amount paid.
            </AppText>
          ) : null}
        </View>
        {view === 'time' ? (
          <Graph
            title="Value over time"
            about={VALUE_CHART_ABOUT}
            testID="value-over-time"
            views={valueOverTime(
              investments,
              histories,
              missingRates.length === 0 ? rates : null,
              currency,
              today,
            )}
          >
            {(timeline) => <ValueChart timeline={timeline} />}
          </Graph>
        ) : (
          <>
            <Graph
              title="Multiple per company"
              about="Value still held plus money received, divided by the amount invested. 1.00× is your money back, marked by the line across each bar."
              testID="multiples"
              views={views}
            >
              {(view) => <Multiples {...view} />}
            </Graph>
            <Graph
              title="Invested per year"
              about="By the date of each investment."
              testID="years"
              views={views}
            >
              {(view) => <BarList bars={yearBars(view.years, view.currency)} />}
            </Graph>
            <Graph
              title="Value by industry"
              about="The current value of what you still hold. Platform downloads don't name an industry."
              testID="industries"
              views={views}
            >
              {(view) => <AllocationGraph groups={view.industries} currency={view.currency} />}
            </Graph>
            <Graph
              title="Value by country"
              about="The current value of what you still hold. Platform downloads don't name a country."
              testID="countries"
              views={views}
            >
              {(view) => <AllocationGraph groups={view.countries} currency={view.currency} />}
            </Graph>
            <Graph
              title="Valuation age"
              about="What you still hold, by how long ago it was valued."
              testID="valuation-ages"
              views={views}
            >
              {(view) =>
                view.valuationAges.length === 0 ? (
                  <AppText tone="mutedText">Nothing is still held.</AppText>
                ) : (
                  <BarList bars={ageBars(view.valuationAges, view.currency)} />
                )
              }
            </Graph>
          </>
        )}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  view: { gap: spacing.lg },
  empty: { flex: 1, justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
});
