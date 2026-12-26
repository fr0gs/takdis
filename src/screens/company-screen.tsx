import { router, Stack } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { CompanyWebsite } from '@/components/company-website';
import { ExternalLink } from '@/components/external-link';
import { GainText } from '@/components/gain-text';
import { Icon } from '@/components/icon';
import { Divider, Fact, Screen, Section } from '@/components/layout';
import { formatDate, formatMoney, formatNumber, plural } from '@/portfolio/format';
import { linkHost } from '@/portfolio/links';
import { eurRates, totalMoney } from '@/portfolio/totals';
import { PLATFORM_LABELS, STATUS_LABELS, type Investment } from '@/portfolio/types';
import { usePortfolio } from '@/state/portfolio-provider';
import { spacing, TOUCH_SIZE, useTheme } from '@/theme';

function EditButton({ round }: { round: Investment }) {
  const { colors } = useTheme();
  return (
    <Pressable
      role="button"
      aria-label={`Edit the round of ${formatDate(round.date)}`}
      onPress={() => router.push({ pathname: '/edit', params: { id: round.id } })}
      style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
    >
      <Icon name="edit" size={18} color={colors.accent} />
      <AppText variant="strong" tone="accent">
        Edit
      </AppText>
    </Pressable>
  );
}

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
      <View style={styles.roundHeader}>
        <AppText variant="strong">{formatDate(round.date)}</AppText>
        <EditButton round={round} />
      </View>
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
      {round.campaignLink ? (
        <ExternalLink url={round.campaignLink}>
          {`Campaign page on ${linkHost(round.campaignLink)}`}
        </ExternalLink>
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
        {/* Keyed, so that the form of one company is never left open on another. */}
        <CompanyWebsite key={company.key} company={company} />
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
  roundHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  edit: {
    minHeight: TOUCH_SIZE,
    minWidth: TOUCH_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
  pressed: { opacity: 0.6 },
});
