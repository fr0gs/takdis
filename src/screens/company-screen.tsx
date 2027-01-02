import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { CompanyWebsite } from '@/components/company-website';
import { ConfirmDelete } from '@/components/confirm-delete';
import { ExternalLink } from '@/components/external-link';
import { GainText } from '@/components/gain-text';
import { Icon, type IconName } from '@/components/icon';
import { Divider, Fact, Screen, Section } from '@/components/layout';
import { VALUE_CHART_ABOUT, ValueChart } from '@/components/value-chart';
import type { Company } from '@/portfolio/companies';
import { toIsoDate } from '@/portfolio/dates';
import { deletionQuestion } from '@/portfolio/delete';
import { formatDate, formatMoney, formatNumber, plural } from '@/portfolio/format';
import { linkHost } from '@/portfolio/links';
import { eurRates, isHeld, totalMoney } from '@/portfolio/totals';
import { PLATFORM_LABELS, STATUS_LABELS, type Investment } from '@/portfolio/types';
import { valueOverTime } from '@/portfolio/value-over-time';
import { usePortfolio } from '@/state/portfolio-provider';
import { spacing, TOUCH_SIZE, useTheme } from '@/theme';

function RoundButton({
  title,
  icon,
  tone,
  round,
  onPress,
}: {
  title: 'Edit' | 'Delete' | 'New value';
  icon: IconName;
  tone: 'accent' | 'negative';
  round: Investment;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      role="button"
      aria-label={`${title} ${title === 'New value' ? 'for ' : ''}the round of ${formatDate(round.date)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon name={icon} size={18} color={colors[tone]} />
      <AppText variant="strong" tone={tone}>
        {title}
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
function Round({ company, round }: { company: Company; round: Investment }) {
  const [asking, setAsking] = useState(false);
  const { currency, shares, sharePrice, proceeds } = round;
  const [money] = totalMoney([round], null);
  return (
    <View style={styles.round} testID="round">
      <View style={styles.roundHeader}>
        <AppText variant="strong">{formatDate(round.date)}</AppText>
        <View style={styles.buttons}>
          <RoundButton
            title="Edit"
            icon="edit"
            tone="accent"
            round={round}
            onPress={() => router.push({ pathname: '/edit', params: { id: round.id } })}
          />
          <RoundButton
            title="Delete"
            icon="delete"
            tone="negative"
            round={round}
            onPress={() => setAsking(true)}
          />
        </View>
      </View>
      {asking ? (
        <ConfirmDelete
          question={deletionQuestion(company, [round])}
          rounds={[round]}
          onClose={() => setAsking(false)}
        />
      ) : null}
      <Fact label="Platform">{PLATFORM_LABELS[round.platform]}</Fact>
      {round.instrument ? <Fact label="Instrument">{round.instrument}</Fact> : null}
      <Fact label="Status">{STATUS_LABELS[round.status]}</Fact>
      <Fact label="Invested">{formatMoney(round.amountInvested, currency)}</Fact>
      {shares === null ? null : <Fact label="Shares">{formatNumber(shares)}</Fact>}
      {sharePrice === null ? null : (
        <Fact label="Share price">{`${formatNumber(sharePrice)} ${currency}`}</Fact>
      )}
      <Fact label="Current value">{currentValueText(round)}</Fact>
      {isHeld(round) ? (
        <RoundButton
          title="New value"
          icon="add"
          tone="accent"
          round={round}
          onPress={() => router.push({ pathname: '/value', params: { id: round.id } })}
        />
      ) : null}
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
  const { companies, investments, histories, rates } = usePortfolio();
  const company = companies.find(({ key }) => key === companyKey);
  // Its last round was deleted from this screen, so there is nothing left to show here.
  const [wasThere] = useState(company !== undefined);
  const deleted = wasThere && !company;

  useEffect(() => {
    if (!deleted) return;
    if (router.canGoBack()) router.back();
    else router.replace('/investments');
  }, [deleted]);

  if (deleted) return null;
  if (!company) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Company' }} />
        <AppText tone="mutedText">This company is not in your portfolio.</AppText>
      </Screen>
    );
  }

  const usableRates = eurRates(investments, rates);
  // Without any value there is only what was paid, which the rounds already say.
  const timelines = valueOverTime(
    company.rounds,
    histories,
    usableRates,
    'EUR',
    toIsoDate(new Date()),
  ).filter(({ points }) => points.some(({ worth }) => worth !== null));
  const about = [company.industry, company.country].filter(Boolean).join(' · ');
  return (
    <Screen>
      <Stack.Screen options={{ title: company.name }} />
      <Section>
        {about ? <AppText tone="mutedText">{about}</AppText> : null}
        {/* Keyed, so that the form of one company is never left open on another. */}
        <CompanyWebsite key={company.key} company={company} />
        {totalMoney(company.rounds, usableRates).map((money) => (
          <View key={money.currency}>
            <AppText variant="hero" numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(money.value, money.currency)}
            </AppText>
            <GainText money={money} />
            <AppText tone="mutedText">{formatMoney(money.invested, money.currency)} invested</AppText>
          </View>
        ))}
      </Section>
      {timelines.length > 0 ? (
        <Section title="Value over time">
          <AppText variant="small" tone="mutedText">
            {VALUE_CHART_ABOUT}
          </AppText>
          {timelines.map((timeline) => (
            <ValueChart key={timeline.currency} timeline={timeline} />
          ))}
        </Section>
      ) : null}
      <Section title={plural(company.rounds.length, 'round')}>
        {company.rounds.map((round, index) => (
          <View key={round.id} style={styles.round}>
            {index > 0 ? <Divider /> : null}
            <Round company={company} round={round} />
          </View>
        ))}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  round: { gap: spacing.xs },
  roundHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  buttons: { flexDirection: 'row', gap: spacing.lg },
  button: {
    minHeight: TOUCH_SIZE,
    minWidth: TOUCH_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
  pressed: { opacity: 0.6 },
});
