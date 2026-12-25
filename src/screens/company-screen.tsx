import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { GainText } from '@/components/gain-text';
import { Divider, Fact, Screen, Section } from '@/components/layout';
import { formatDate, formatMoney, formatNumber, plural } from '@/portfolio/format';
import { eurRates, totalMoney } from '@/portfolio/totals';
import { PLATFORM_LABELS, STATUS_LABELS, type Investment } from '@/portfolio/types';
import { usePortfolio } from '@/state/portfolio-provider';
import { spacing } from '@/theme';

function currentValueText({ status, currency, currentValue, valuationDate }: Investment): string {
  if (status === 'exited' || status === 'written_off') return 'No longer held';
  if (currentValue === null) return 'Not known, counts as the amount paid';
  const value = formatMoney(currentValue, currency);
  return valuationDate ? `${value} on ${formatDate(valuationDate)}` : value;
}

/** Always in the currency that was paid. */
function Round({ round }: { round: Investment }) {
  const { currency, shares, sharePrice, proceeds } = round;
  const [money] = totalMoney([round], null);
  return (
    <View style={styles.round} testID="round">
      <AppText variant="strong">{formatDate(round.date)}</AppText>
      <Fact label="Platform">{PLATFORM_LABELS[round.platform]}</Fact>
      {round.instrument ? <Fact label="Instrument">{round.instrument}</Fact> : null}
      <Fact label="Status">{STATUS_LABELS[round.status]}</Fact>
      <Fact label="Invested">{formatMoney(round.amountInvested, currency)}</Fact>
      {shares === null ? null : <Fact label="Shares">{formatNumber(shares)}</Fact>}
      {sharePrice === null ? null : (
        <Fact label="Share price">{`${formatNumber(sharePrice)} ${currency}`}</Fact>
      )}
      <Fact label="Current value">{currentValueText(round)}</Fact>
      {proceeds === null ? null : <Fact label="Received">{formatMoney(proceeds, currency)}</Fact>}
      {money ? (
        <Fact label="Gain or loss">
          <GainText money={money} />
        </Fact>
      ) : null}
    </View>
  );
}

export function CompanyScreen({ companyKey }: { companyKey: string }) {
  const { companies, investments, rates } = usePortfolio();
  const company = companies.find(({ key }) => key === companyKey);

  if (!company) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Company' }} />
        <AppText tone="mutedText">This company is not in your portfolio.</AppText>
      </Screen>
    );
  }

  const about = [company.industry, company.country].filter(Boolean).join(' · ');
  return (
    <Screen>
      <Stack.Screen options={{ title: company.name }} />
      <Section>
        {about ? <AppText tone="mutedText">{about}</AppText> : null}
        {totalMoney(company.rounds, eurRates(investments, rates)).map((money) => (
          <View key={money.currency}>
            <AppText variant="hero" numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(money.value, money.currency)}
            </AppText>
            <GainText money={money} />
            <AppText tone="mutedText">{formatMoney(money.invested, money.currency)} invested</AppText>
          </View>
        ))}
      </Section>
      <Section title={plural(company.rounds.length, 'round')}>
        {company.rounds.map((round, index) => (
          <View key={round.id} style={styles.round}>
            {index > 0 ? <Divider /> : null}
            <Round round={round} />
          </View>
        ))}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  round: { gap: spacing.xs },
});
