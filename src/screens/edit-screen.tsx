import { router, Stack } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View, type TextInputProps } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { CountryPicker } from '@/components/country-picker';
import { Field } from '@/components/field';
import { IndustryTags } from '@/components/industry-tags';
import { Fact, Screen, Section } from '@/components/layout';
import { LINK_INPUT } from '@/components/link-input';
import { Notice } from '@/components/notice';
import { useAction } from '@/components/use-action';
import { toIsoDate } from '@/portfolio/dates';
import { editInvestment, editValues } from '@/portfolio/edit';
import { formatMoney } from '@/portfolio/format';
import { industryChoices, industryNamed } from '@/portfolio/industries';
import {
  PLATFORM_LABELS,
  STATUS_LABELS,
  STATUSES,
  type EditableField,
  type Investment,
} from '@/portfolio/types';
import { usePortfolio } from '@/state/portfolio-provider';
import { spacing } from '@/theme';

const BY_HAND = 'Set by hand';
const DATE_HINT = 'YYYY-MM-DD or DD/MM/YYYY';

const NUMBER: TextInputProps = { inputMode: 'decimal' };

function Form({ investment }: { investment: Investment }) {
  const { investments, updateInvestments } = usePortfolio();
  const { busy, result, run } = useAction();
  const [values, setValues] = useState(() => editValues(investment));
  const [tried, setTried] = useState(false);
  const [newIndustry, setNewIndustry] = useState('');
  const industries = industryChoices(investments.map((item) => item.industry));
  // A new industry that was typed counts, also without pressing Add.
  const typed = newIndustry.trim()
    ? { ...values, industry: industryNamed(newIndustry, industries) }
    : values;
  const checked = editInvestment(investment, typed, toIsoDate(new Date()));
  // Errors wait for the first press on Save, so that they don't appear halfway through typing.
  const errors = tried && !checked.ok ? checked.errors : {};
  const { currency } = investment;

  const set = (field: EditableField, value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  const titled = (field: EditableField, label: string) =>
    investment.edited.includes(field) ? `${label} · ${BY_HAND}` : label;

  const input = (field: EditableField, label: string, props: TextInputProps = {}, hint?: string) => (
    <Field
      {...props}
      label={label}
      value={values[field]}
      onChangeText={(value) => set(field, value)}
      error={errors[field]}
      hint={[hint, investment.edited.includes(field) ? BY_HAND : ''].filter(Boolean).join(' · ')}
    />
  );

  const save = () => {
    setTried(true);
    if (!checked.ok) return;
    void run('save', async () => {
      await updateInvestments([checked.investment]);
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
          What you change here stays when you import a download from the platform again.
        </AppText>
      </Section>
      <Section title="Purchase">
        {input('date', 'Date', { placeholder: DATE_HINT }, DATE_HINT)}
        {input('shares', 'Shares', NUMBER)}
        {input('sharePrice', `Share price (${currency})`, NUMBER)}
        {input('instrument', 'Instrument')}
      </Section>
      <Section title="Value">
        {input('currentValue', `Current value (${currency})`, NUMBER)}
        {input('valuationDate', 'Valuation date', { placeholder: DATE_HINT })}
        <View style={styles.status}>
          <AppText variant="small" tone="mutedText">
            {titled('status', 'Status')}
          </AppText>
          <View style={styles.chips} role="radiogroup" aria-label="Status">
            {STATUSES.map((status) => (
              <Chip
                key={status}
                role="radio"
                label={STATUS_LABELS[status]}
                selected={values.status === status}
                onPress={() => set('status', status)}
              />
            ))}
          </View>
        </View>
        {input('proceeds', `Money received (${currency})`, NUMBER)}
      </Section>
      <Section title="Details">
        <IndustryTags
          label={titled('industry', 'Industry')}
          value={values.industry}
          draft={newIndustry}
          known={industries}
          onChange={(industry, draft) => {
            set('industry', industry);
            setNewIndustry(draft);
          }}
        />
        <CountryPicker
          label="Country"
          value={values.country}
          hint={investment.edited.includes('country') ? BY_HAND : undefined}
          onChange={(country) => set('country', country)}
        />
        {input('campaignLink', 'Campaign link', { ...LINK_INPUT, placeholder: 'https://…' })}
      </Section>
      <Section>
        {checked.ok
          ? checked.warnings.map((warning) => <Notice key={warning}>{`Check: ${warning}`}</Notice>)
          : null}
        {tried && !checked.ok ? (
          <Notice tone="error">Not saved. Correct the fields marked above.</Notice>
        ) : null}
        {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
        <Button title="Save" busy={busy !== null} onPress={save} />
      </Section>
    </>
  );
}

export function EditScreen({ id }: { id: string }) {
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
      <Stack.Screen options={{ title: 'Edit round' }} />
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

const styles = StyleSheet.create({
  fill: { flex: 1 },
  status: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
