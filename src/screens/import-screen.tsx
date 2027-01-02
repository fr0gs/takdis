import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Fact, Screen, Section } from '@/components/layout';
import { Notice } from '@/components/notice';
import { useAction } from '@/components/use-action';
import { pickCsv } from '@/files';
import { REQUIRED_COLUMNS } from '@/portfolio/columns';
import { toIsoDate } from '@/portfolio/dates';
import { formatDate, formatMoney, plural } from '@/portfolio/format';
import { parseInvestmentsCsv, type FailedRow, type ParsedImport } from '@/portfolio/import-csv';
import { planImport, type ImportAction, type PlannedRow } from '@/portfolio/plan-import';
import type { Investment } from '@/portfolio/types';
import { usePortfolio } from '@/state/portfolio-provider';

const FIELD_NAMES: Record<keyof Investment, string> = {
  id: 'id',
  platform: 'platform',
  company: 'company name',
  industry: 'industry',
  country: 'country',
  date: 'date',
  instrument: 'instrument',
  currency: 'currency',
  amountInvested: 'amount invested',
  shares: 'shares',
  sharePrice: 'share price',
  currentValue: 'current value',
  valuationDate: 'valuation date',
  status: 'status',
  proceeds: 'proceeds',
  campaignLink: 'campaign link',
  companyWebsite: 'company website',
  downloadDate: 'the date in the download',
  edited: 'what counts as set by hand',
  isDemo: 'demo',
};

/** A change of these also changes the history. */
const WORTH: readonly (keyof Investment)[] = ['currentValue', 'valuationDate', 'status', 'proceeds'];

function FailedRows({ rows }: { rows: FailedRow[] }) {
  if (rows.length === 0) return null;
  return (
    <Section title="Rows with errors">
      <AppText tone="mutedText">
        These rows are not imported. Correct them in the file and import it again; rows that are
        already in the app are not added twice.
      </AppText>
      {rows.map((row) => (
        <View key={row.line} testID="failed-row">
          <AppText variant="strong">
            Line {row.line}
            {row.label ? `: ${row.label}` : ''}
          </AppText>
          {row.errors.map((error, index) => (
            <AppText key={index} variant="small" tone="negative">
              {error.column ? `${error.column}: ` : ''}
              {error.message}
            </AppText>
          ))}
        </View>
      ))}
    </Section>
  );
}

function PlannedRows({ title, rows }: { title: string; rows: PlannedRow[] }) {
  if (rows.length === 0) return null;
  return (
    <Section title={title}>
      {rows.map(({ line, investment, warnings, changes, kept, newValue }) => (
        <View key={line} testID="planned-row">
          <Fact label={investment.company}>
            {formatMoney(investment.amountInvested, investment.currency)}
          </Fact>
          <AppText variant="small" tone="mutedText">
            Line {line} · {formatDate(investment.date)}
            {changes.length > 0
              ? ` · Changes: ${changes.map((field) => FIELD_NAMES[field]).join(', ')}`
              : ''}
          </AppText>
          {changes.some((field) => WORTH.includes(field)) ? (
            <AppText variant="small" tone="mutedText">
              {newValue
                ? 'New value: the one before stays in the history'
                : 'Correction: replaces the last value in the history'}
            </AppText>
          ) : null}
          {kept.length > 0 ? (
            <AppText variant="small" tone="mutedText">
              Keeps what you set by hand: {kept.map((field) => FIELD_NAMES[field]).join(', ')}
            </AppText>
          ) : null}
          {warnings.map((warning) => (
            <AppText key={warning} variant="small">
              Check: {warning}
            </AppText>
          ))}
        </View>
      ))}
    </Section>
  );
}

function Preview({ parsed }: { parsed: ParsedImport }) {
  const { investments, importInvestments, isDemo } = usePortfolio();
  const { busy, result, run } = useAction();
  const plan = planImport(investments, parsed.valid);
  const rows = (action: ImportAction) => plan.filter((row) => row.action === action);
  const added = rows('add');
  const updated = rows('update');
  const unchanged = rows('unchanged');
  const toSave = [...added, ...updated];

  return (
    <>
      <Section title="Check before importing">
        <View testID="import-summary">
          <Fact label="New">{String(added.length)}</Fact>
          <Fact label="Changed">{String(updated.length)}</Fact>
          <Fact label="Already imported">{String(unchanged.length)}</Fact>
          <Fact label="With errors">{String(parsed.failed.length)}</Fact>
        </View>
        {parsed.notes.map((note) => (
          <Notice key={note}>{note}</Notice>
        ))}
        {isDemo && toSave.length > 0 ? (
          <Notice>Importing removes the invented demo investments.</Notice>
        ) : null}
        {toSave.length > 0 ? (
          <Button
            title={`Import ${plural(toSave.length, 'investment')}`}
            busy={busy !== null}
            onPress={() =>
              run('import', async () => {
                await importInvestments(toSave);
                router.dismissTo('/investments');
              })
            }
          />
        ) : (
          <Notice>There is nothing new to import from this file.</Notice>
        )}
        {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
      </Section>
      <FailedRows rows={parsed.failed} />
      <PlannedRows title="New" rows={added} />
      <PlannedRows title="Changed" rows={updated} />
      <PlannedRows title="Already imported" rows={unchanged} />
    </>
  );
}

export function ImportScreen() {
  const [file, setFile] = useState<{ name: string; parsed: ParsedImport } | null>(null);
  const { busy, result, run } = useAction();

  const choose = () =>
    run('choose', async () => {
      const picked = await pickCsv();
      if (!picked) return;
      setFile({ name: picked.name, parsed: parseInvestmentsCsv(picked.text, toIsoDate(new Date())) });
    });

  return (
    <Screen>
      <Section>
        {file ? (
          <AppText tone="mutedText">{file.name}</AppText>
        ) : (
          <AppText tone="mutedText">
            The first line of the file must name the columns. Needed: {REQUIRED_COLUMNS.join(', ')}. A
            portfolio file downloaded from Crowdcube, Republic Europe or Wefunder works as it is. Nothing is saved
            until you have checked it.
          </AppText>
        )}
        <Button
          title={file ? 'Choose another file' : 'Choose a CSV file'}
          variant={file ? 'secondary' : 'primary'}
          busy={busy !== null}
          onPress={choose}
        />
        {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
        {file?.parsed.fileError ? <Notice tone="error">{file.parsed.fileError}</Notice> : null}
      </Section>
      {file && !file.parsed.fileError ? <Preview parsed={file.parsed} /> : null}
    </Screen>
  );
}
