import { router, Stack } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { Fact, Screen, Section } from '@/components/layout';
import { Notice } from '@/components/notice';
import { StatusPicker } from '@/components/status-picker';
import { useAction } from '@/components/use-action';
import { toIsoDate } from '@/portfolio/dates';
import { addValue, editValues, type NewValue } from '@/portfolio/edit';
import { formatDate, formatMoney } from '@/portfolio/format';
import type { HistoryEntry } from '@/portfolio/history';
import { isHeld } from '@/portfolio/totals';
import {
  PLATFORM_LABELS,
  STATUS_LABELS,
  type Currency,
  type Investment,
  type Status,
} from '@/portfolio/types';
import { usePortfolio } from '@/state/portfolio-provider';

function worthText({ status, currentValue, proceeds }: HistoryEntry, currency: Currency): string {
  const parts: string[] = [];
  if (status !== 'active') parts.push(STATUS_LABELS[status]);
  if (isHeld({ status })) {
    parts.push(currentValue === null ? 'Value not known' : formatMoney(currentValue, currency));
  }
  if (proceeds !== null) parts.push(`${formatMoney(proceeds, currency)} received`);
  return parts.join(' · ');
}

function Form({ investment }: { investment: Investment }) {
  const { histories, addNewValue } = usePortfolio();
  const { busy, result, run } = useAction();
  const history = histories[investment.id] ?? [];
  const today = toIsoDate(new Date());
  const [values, setValues] = useState<NewValue>(() => {
    const { status, proceeds } = editValues(investment);
    return { currentValue: '', valuationDate: today, status, proceeds };
  });
  const [tried, setTried] = useState(false);
  const checked = addValue(investment, values, today, history.at(-1)?.date);
  const errors = tried && !checked.ok ? checked.errors : {};
  const { currency } = investment;
  const set = (field: keyof NewValue, value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  const save = () => {
    setTried(true);
    if (!checked.ok) return;
    void run('save', async () => {
      await addNewValue(checked.investment);
      if (router.canGoBack()) router.back();
      else router.replace('/investments');
    });
  };

  return (
    <>
      <Section>
        <AppText variant="title" role="heading">
          {investment.company}
        </AppText>
        <Fact label="Platform">{PLATFORM_LABELS[investment.platform]}</Fact>
        <Fact label="Invested">{formatMoney(investment.amountInvested, currency)}</Fact>
        <AppText variant="small" tone="mutedText">
          For when this round is worth more or less than before. The values so far stay in its
          history. To correct a mistake, use Edit instead.
        </AppText>
      </Section>
      <Section title="New value">
        {isHeld({ status: values.status as Status }) ? (
          <Field
            label={`New value (${currency})`}
            inputMode="decimal"
            value={values.currentValue}
            onChangeText={(value) => set('currentValue', value)}
            error={errors.currentValue}
          />
        ) : null}
        <Field
          label="From"
          value={values.valuationDate}
          onChangeText={(value) => set('valuationDate', value)}
          error={errors.valuationDate}
          hint="YYYY-MM-DD or DD/MM/YYYY"
        />
        <StatusPicker
          label="Status"
          value={values.status}
          onChange={(status) => set('status', status)}
        />
        <Field
          label={`Money received in total (${currency})`}
          inputMode="decimal"
          value={values.proceeds}
          onChangeText={(value) => set('proceeds', value)}
          error={errors.proceeds}
        />
        <AppText variant="small" tone="mutedText">
          What you enter here stays when you import a download from the platform again.
        </AppText>
        {checked.ok
          ? checked.warnings.map((warning) => <Notice key={warning}>{`Check: ${warning}`}</Notice>)
          : null}
        {tried && !checked.ok ? (
          <Notice tone="error">Not saved. Correct the fields marked above.</Notice>
        ) : null}
        {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
        <Button title="Add value" busy={busy !== null} onPress={save} />
      </Section>
      {history.length > 0 ? (
        <Section title="Values so far">
          <View testID="history">
            {[...history].reverse().map((entry, index) => (
              <Fact key={history.length - index} label={formatDate(entry.date)}>
                {worthText(entry, currency)}
              </Fact>
            ))}
          </View>
        </Section>
      ) : null}
    </>
  );
}

export function ValueScreen({ id }: { id: string }) {
  const { investments } = usePortfolio();
  const headerHeight = useHeaderHeight();
  const investment = investments.find((item) => item.id === id);

  return (
    // Android no longer resizes the window for the keyboard, which would cover the lower fields.
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      style={styles.fill}
    >
      <Stack.Screen options={{ title: 'New value' }} />
      <Screen>
        {investment ? (
          <Form investment={investment} />
        ) : (
          <AppText tone="mutedText">This investment is not in your portfolio.</AppText>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
