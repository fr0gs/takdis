import { nativeApplicationVersion, nativeBuildVersion } from 'expo-application';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as Updates from 'expo-updates';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Fact, Screen, Section } from '@/components/layout';
import { Notice } from '@/components/notice';
import { UpdateNotice } from '@/components/update-notice';
import { useAction } from '@/components/use-action';
import { canShare, saveCsv, shareCsv } from '@/files';
import type { CsvFile } from '@/files/types';
import { exportCsv, templateCsv } from '@/portfolio/columns';
import { toIsoDate } from '@/portfolio/dates';
import { plural } from '@/portfolio/format';
import { parseSmallDecimal } from '@/portfolio/numbers';
import type { ForeignCurrency, Rates } from '@/portfolio/types';
import { usePortfolio } from '@/state/portfolio-provider';
import { radius, spacing, TOUCH_SIZE, type, useTheme } from '@/theme';

const FOREIGN: ForeignCurrency[] = ['GBP', 'USD'];

type RateTexts = Record<ForeignCurrency, string>;

/** Empty means "no rate". Returns the currency that can't be read as an error. */
function readRates(texts: RateTexts): { rates: Rates } | { invalid: ForeignCurrency } {
  const rates: Rates = {};
  for (const currency of FOREIGN) {
    const text = texts[currency].trim();
    if (text === '') continue;
    const rate = parseSmallDecimal(text);
    if (rate === null || rate <= 0) return { invalid: currency };
    rates[currency] = rate;
  }
  return { rates };
}

function ExchangeRates() {
  const { colors } = useTheme();
  const { rates, saveRates } = usePortfolio();
  const { busy, result, run } = useAction();
  const [texts, setTexts] = useState<RateTexts>({
    GBP: rates.GBP?.toString() ?? '',
    USD: rates.USD?.toString() ?? '',
  });

  const save = () =>
    run('rates', async () => {
      const read = readRates(texts);
      if ('invalid' in read) {
        throw new Error(`The ${read.invalid} rate must be a number above 0, like 1.15.`);
      }
      await saveRates(read.rates);
      return 'Rates saved.';
    });

  return (
    <Section title="Exchange rates">
      <AppText tone="mutedText">
        Used to show totals in one currency. Without them, each currency has its own total.
      </AppText>
      {FOREIGN.map((currency) => (
        <View key={currency} style={styles.rate}>
          <AppText>1 {currency} =</AppText>
          <TextInput
            value={texts[currency]}
            onChangeText={(text) => setTexts({ ...texts, [currency]: text })}
            aria-label={`${currency} rate in EUR`}
            placeholder="Not set"
            placeholderTextColor={colors.mutedText}
            keyboardType="decimal-pad"
            style={[type.body, styles.input, { color: colors.text, backgroundColor: colors.surface }]}
          />
          <AppText>EUR</AppText>
        </View>
      ))}
      <Button title="Save rates" variant="secondary" busy={busy !== null} onPress={save} />
      {result ? (
        <Notice tone={result.kind === 'error' ? 'error' : 'info'}>{result.message}</Notice>
      ) : null}
    </Section>
  );
}

/** Two ways to get a file out: straight into a folder, or through another app. */
function FileButtons({ what, file, disabled }: { what: string; file: () => CsvFile; disabled?: boolean }) {
  const { busy, result, run } = useAction();
  return (
    <>
      <Button
        title={`Save ${what}`}
        variant="secondary"
        disabled={disabled}
        busy={busy === 'save'}
        onPress={() =>
          run('save', async () => {
            const csv = file();
            return (await saveCsv(csv)) ? `Saved as ${csv.name}.` : undefined;
          })
        }
      />
      {canShare ? (
        <Button
          title={`Share ${what}`}
          variant="secondary"
          disabled={disabled}
          busy={busy === 'share'}
          onPress={() => run('share', () => shareCsv(file()))}
        />
      ) : null}
      {result ? (
        <Notice tone={result.kind === 'error' ? 'error' : 'info'}>{result.message}</Notice>
      ) : null}
    </>
  );
}

function DeleteAll() {
  const { investments, deleteAll, isDemo } = usePortfolio();
  const { busy, result, run } = useAction();
  const [asking, setAsking] = useState(false);
  const what = isDemo ? 'demo data' : 'all investments';

  if (investments.length === 0) return null;
  if (!asking) {
    return <Button title={`Delete ${what}`} variant="danger" onPress={() => setAsking(true)} />;
  }
  return (
    <>
      <Notice tone="error">
        {isDemo
          ? 'Delete the invented demo investments?'
          : `Delete ${plural(investments.length, 'investment')} from this phone? There is no backup. Export them first if you may need them again.`}
      </Notice>
      <Button
        title={isDemo ? 'Yes, delete demo data' : 'Yes, delete everything'}
        variant="danger"
        busy={busy !== null}
        onPress={() => run('delete', deleteAll)}
      />
      <Button title="Keep them" variant="secondary" onPress={() => setAsking(false)} />
      {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
    </>
  );
}

function YourData() {
  const { investments, isDemo, loadDemo } = usePortfolio();
  const { busy, result, run } = useAction();
  const hasRealData = investments.length > 0 && !isDemo;
  return (
    <Section title="Your data">
      <Button title="Import a CSV file" onPress={() => router.push('/import')} />
      <FileButtons
        what="all investments"
        disabled={investments.length === 0}
        file={() => ({
          name: `portfolio-${isDemo ? 'demo-' : ''}${toIsoDate(new Date())}.csv`,
          text: exportCsv(investments),
        })}
      />
      <FileButtons
        what="a blank template"
        file={() => ({ name: 'portfolio-template.csv', text: templateCsv() })}
      />
      {hasRealData || isDemo ? null : (
        <Button
          title="Load demo data"
          variant="secondary"
          busy={busy !== null}
          onPress={() => run('demo', loadDemo)}
        />
      )}
      {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
      <DeleteAll key={investments.length} />
    </Section>
  );
}

function About() {
  const version = nativeApplicationVersion ?? Constants.expoConfig?.version ?? 'Unknown';
  return (
    <Section title="About">
      <Fact label="App">{Constants.expoConfig?.name ?? 'Portfolio'}</Fact>
      <Fact label="Version">
        {nativeBuildVersion ? `${version} (${nativeBuildVersion})` : version}
      </Fact>
      <Fact label="Update ID">
        {Updates.updateId && !Updates.isEmbeddedLaunch ? Updates.updateId : 'None, as installed'}
      </Fact>
      <Fact label="Channel">{Updates.channel || 'None'}</Fact>
      <Fact label="Runtime version">{Updates.runtimeVersion || 'None'}</Fact>
    </Section>
  );
}

export function SettingsScreen() {
  return (
    <Screen insideTabs>
      <UpdateNotice />
      <ExchangeRates />
      <YourData />
      <About />
    </Screen>
  );
}

const styles = StyleSheet.create({
  rate: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: TOUCH_SIZE,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
});
