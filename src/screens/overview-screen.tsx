import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { GainText } from '@/components/gain-text';
import { Fact, Screen, Section } from '@/components/layout';
import { Notice } from '@/components/notice';
import { PlatformSplit } from '@/components/platform-split';
import { UpdateNotice } from '@/components/update-notice';
import { useAction } from '@/components/use-action';
import { formatDate, formatMoney, formatRate, plural } from '@/portfolio/format';
import { summarize, type MoneyGroup } from '@/portfolio/totals';
import type { Rates } from '@/portfolio/types';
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

function Totals({ group, named }: { group: MoneyGroup; named: boolean }) {
  return (
    <View style={styles.group} testID={`totals-${group.currency}`}>
      <View>
        <AppText tone="mutedText">
          {named ? `Current value in ${group.currency}` : 'Current value'}
        </AppText>
        <AppText variant="hero" numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(group.value, group.currency)}
        </AppText>
      </View>
      <View style={styles.facts}>
        <Fact label="Total invested">{formatMoney(group.invested, group.currency)}</Fact>
        {group.proceeds > 0 ? (
          <Fact label="Received">{formatMoney(group.proceeds, group.currency)}</Fact>
        ) : null}
        <Fact label="Gain or loss">
          <GainText money={group} />
        </Fact>
      </View>
      <PlatformSplit group={group} />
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
  const summary = summarize(investments, rates);

  if (investments.length === 0) {
    return (
      <Screen insideTabs>
        <UpdateNotice />
        <EmptyPortfolio />
      </Screen>
    );
  }

  const hasForeign = investments.some((investment) => investment.currency !== 'EUR');
  return (
    <Screen insideTabs>
      <UpdateNotice />
      {isDemo ? (
        <Notice>These are invented investments. Importing your own file replaces them.</Notice>
      ) : null}
      {summary.groups.map((group) => (
        <Totals key={group.currency} group={group} named={summary.groups.length > 1} />
      ))}
      <View style={styles.facts}>
        <Fact label="Companies">{String(summary.companies)}</Fact>
        <Fact label="Investments">{String(investments.length)}</Fact>
      </View>
      {summary.missingRates.length > 0 ? (
        <Notice
          action={
            <Button
              title="See exchange rates"
              variant="secondary"
              onPress={() => router.navigate('/settings')}
            />
          }
        >
          {`One total in EUR needs a rate for ${summary.missingRates.join(' and ')}, which needs a connection.`}
        </Notice>
      ) : null}
      <View>
        {summary.missingRates.length === 0 && hasForeign ? (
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
  group: { gap: spacing.lg },
  facts: { gap: spacing.xs },
});
