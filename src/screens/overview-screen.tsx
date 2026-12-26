import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { CurrencyPicker } from '@/components/currency-picker';
import { GainText } from '@/components/gain-text';
import { Fact, Screen, Section } from '@/components/layout';
import { Notice } from '@/components/notice';
import { PlatformSplit } from '@/components/platform-split';
import { UpdateNotice } from '@/components/update-notice';
import { useAction } from '@/components/use-action';
import { NO_FILTERS } from '@/portfolio/filters';
import { formatDate, formatMoney, formatRate, plural } from '@/portfolio/format';
import { defaultCurrency, summarize, type Money, type Summary } from '@/portfolio/totals';
import type { Currency, Platform, Rates } from '@/portfolio/types';
import { useFilters } from '@/state/filters-provider';
import { usePortfolio } from '@/state/portfolio-provider';
import { spacing } from '@/theme';

function EmptyPortfolio() {
  const { loadDemo } = usePortfolio();
  const { busy, result, run } = useAction();
  return (
    <Section title="No investments yet">
      <AppText tone="mutedText">
        Import a CSV file with your investments. They stay on this phone. Settings has a blank
        template to fill in.
      </AppText>
      <Button title="Import a CSV file" onPress={() => router.push('/import')} />
      <Button
        title="Load demo data"
        variant="secondary"
        busy={busy !== null}
        onPress={() => run('demo', loadDemo)}
      />
      {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
    </Section>
  );
}

/** One line per currency. That is a single line, unless a rate is missing. */
function moneyLines(totals: Money[], amount: 'invested' | 'proceeds'): string {
  return totals.map((money) => formatMoney(money[amount], money.currency)).join('\n');
}

function Totals({
  summary: { totals, platforms, missingRates },
  currency,
  onCurrencyChange,
}: {
  summary: Summary;
  currency: Currency;
  onCurrencyChange: (currency: Currency) => void;
}) {
  const { setFilters } = useFilters();
  const received = totals.filter((money) => money.proceeds > 0);

  function showPlatform(platform: Platform) {
    // The search and the other filters are cleared, so that the list has every company of the row.
    setFilters({ ...NO_FILTERS, platforms: [platform] });
    router.navigate({ pathname: '/investments', params: { view: 'list' } });
  }

  return (
    <View style={styles.totals} testID="totals">
      <View>
        <View style={styles.header}>
          <AppText tone="mutedText">Current value</AppText>
          <CurrencyPicker
            label="Currency of the totals"
            value={currency}
            onChange={onCurrencyChange}
          />
        </View>
        {totals.map((money) => (
          <AppText
            key={money.currency}
            variant={totals.length > 1 ? 'title' : 'hero'}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatMoney(money.value, money.currency)}
          </AppText>
        ))}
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
          {`One total in ${currency} needs a rate for ${missingRates.join(' and ')}, which needs a connection.`}
        </Notice>
      ) : null}
      <View style={styles.facts}>
        <Fact label="Total invested">{moneyLines(totals, 'invested')}</Fact>
        {received.length > 0 ? (
          <Fact label="Received">{moneyLines(received, 'proceeds')}</Fact>
        ) : null}
        <Fact label="Gain or loss">
          <View style={styles.gains}>
            {totals.map((money) => (
              <GainText key={money.currency} money={money} />
            ))}
          </View>
        </Fact>
      </View>
      <PlatformSplit platforms={platforms} onSelect={showPlatform} />
    </View>
  );
}

function ratesText(rates: Rates): string {
  return Object.entries(rates)
    .map(([currency, euros]) => `1 ${currency} = ${formatRate(euros)} EUR`)
    .join(', ');
}

export function OverviewScreen() {
  const { investments, rates, ratesDate, isDemo } = usePortfolio();
  const [chosen, setChosen] = useState<Currency | null>(null);
  const currency = chosen ?? defaultCurrency(investments, rates);
  const summary = summarize(investments, rates, currency);

  if (investments.length === 0) {
    return (
      <Screen insideTabs>
        <UpdateNotice />
        <EmptyPortfolio />
      </Screen>
    );
  }

  const isConverted =
    summary.missingRates.length === 0 &&
    investments.some((investment) => investment.currency !== currency);
  return (
    <Screen insideTabs>
      <UpdateNotice />
      {isDemo ? (
        <Notice>These are invented investments. Importing your own file replaces them.</Notice>
      ) : null}
      <Totals summary={summary} currency={currency} onCurrencyChange={setChosen} />
      <View style={styles.facts}>
        <Fact label="Companies">{String(summary.companies)}</Fact>
        <Fact label="Investments">{String(investments.length)}</Fact>
      </View>
      <View>
        {isConverted ? (
          <AppText variant="small" tone="mutedText">
            Converted with {ratesDate ? `the rates of ${formatDate(ratesDate)}` : 'your rates'}:{' '}
            {ratesText(rates)}.
          </AppText>
        ) : null}
        {summary.valuedAtCost > 0 ? (
          <AppText variant="small" tone="mutedText">
            {plural(summary.valuedAtCost, 'investment')} without a current value{' '}
            {summary.valuedAtCost === 1 ? 'counts' : 'count'} as the amount paid.
          </AppText>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  totals: { gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  facts: { gap: spacing.xs },
  gains: { flexShrink: 1, alignItems: 'flex-end' },
});
