import { Link, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ConfirmDelete } from '@/components/confirm-delete';
import { GainText } from '@/components/gain-text';
import { Icon } from '@/components/icon';
import { IndustrySplits } from '@/components/industry-splits';
import { Divider, Screen } from '@/components/layout';
import { Notice } from '@/components/notice';
import { OptionPicker } from '@/components/option-picker';
import { PlatformPies } from '@/components/platform-pies';
import { SwipeToDelete } from '@/components/swipe-to-delete';
import { TopMenu } from '@/components/top-menu';
import { statusesOf, platformsOf } from '@/portfolio/companies';
import { deletionQuestion } from '@/portfolio/delete';
import { applyFilters, countActiveFilters, NO_FILTERS, type CompanyMatch } from '@/portfolio/filters';
import { formatDate, formatMoney, plural } from '@/portfolio/format';
import { splitByIndustry, splitByPlatform } from '@/portfolio/insights';
import {
  lastInvested,
  needsRates,
  oldestValuation,
  SORT_LABELS,
  SORT_ORDERS,
  sortMatches,
  type SortOrder,
} from '@/portfolio/sort';
import { eurRates, missingRates, totalMoney } from '@/portfolio/totals';
import {
  PLATFORM_LABELS,
  STATUS_LABELS,
  type Investment,
  type Platform,
  type Rates,
} from '@/portfolio/types';
import { useFilters } from '@/state/filters-provider';
import { usePortfolio } from '@/state/portfolio-provider';
import { MAX_WIDTH, radius, spacing, TOUCH_SIZE, type, useTheme } from '@/theme';

const VIEWS = [
  { value: 'list', label: 'List' },
  // The pie charts share one button.
  [
    { value: 'industry', label: 'By industry' },
    { value: 'platform', label: 'By platform' },
  ],
] as const;

const SORT_OPTIONS = SORT_ORDERS.map((value) => ({ value, label: SORT_LABELS[value] }));

/** What the list is sorted by, for the orders that a row doesn't otherwise show. */
function sortFact(order: SortOrder, rounds: Investment[]): string | null {
  if (order === 'date') {
    const date = lastInvested(rounds);
    return date ? `Last invested ${formatDate(date)}` : formatDate(date);
  }
  if (order !== 'valuation_age') return null;
  const valuation = oldestValuation(rounds);
  switch (valuation.kind) {
    case 'dated':
      return `Valued ${formatDate(valuation.date)}`;
    case 'undated':
      return 'Valuation date not known';
    case 'not_valued':
      return 'No current value';
    case 'nothing_held':
      return 'Nothing still held';
  }
}

interface RowProps {
  match: CompanyMatch;
  rates: Rates | null;
  order: SortOrder;
}

function CompanyRow({ match, rates, order }: RowProps) {
  const { colors } = useTheme();
  const { company, rounds } = match;
  const facts = [...platformsOf(rounds).map((id) => PLATFORM_LABELS[id]), company.industry, company.country];
  const statuses = statusesOf(rounds).filter((status) => status !== 'active');
  const fact = sortFact(order, rounds);
  const count =
    rounds.length < company.rounds.length
      ? `${rounds.length} of ${plural(company.rounds.length, 'round')}`
      : plural(rounds.length, 'round');
  return (
    <Link href={{ pathname: '/company/[company]', params: { company: company.key } }} asChild>
      {/* `asChild` drops a style function, so the layout is on a view inside. */}
      <Pressable testID="company-row">
        {({ pressed }) => (
          // Opaque, also while pressed: the delete button is behind the row.
          <View style={{ backgroundColor: colors.background }}>
            <View style={[styles.row, pressed && styles.pressed]}>
              <View style={styles.rowText}>
                <AppText variant="strong">{company.name}</AppText>
                <AppText variant="small" tone="mutedText">
                  {facts.filter(Boolean).join(' · ')}
                </AppText>
                <AppText variant="small" tone="mutedText">
                  {[count, ...statuses.map((status) => STATUS_LABELS[status])].join(' · ')}
                </AppText>
                {fact ? <AppText variant="small">{fact}</AppText> : null}
              </View>
              <View style={styles.rowMoney}>
                {totalMoney(rounds, rates).map((money) => (
                  <View key={money.currency} style={styles.rowMoney}>
                    <AppText variant="strong">{formatMoney(money.value, money.currency)}</AppText>
                    <GainText money={money} variant="small" />
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}
      </Pressable>
    </Link>
  );
}

/** A company of the list. Deleting it takes the rounds it shows, not the ones the filters hide. */
function CompanyItem(props: RowProps) {
  const [asking, setAsking] = useState(false);
  const { company, rounds } = props.match;

  if (asking) {
    return (
      <View style={styles.inset}>
        <ConfirmDelete
          question={deletionQuestion(company, rounds)}
          rounds={rounds}
          onClose={() => setAsking(false)}
        />
      </View>
    );
  }
  return (
    <SwipeToDelete label={`Delete ${company.name}`} onDelete={() => setAsking(true)}>
      <CompanyRow {...props} />
    </SwipeToDelete>
  );
}

function ListDivider() {
  return (
    <View style={styles.inset}>
      <Divider />
    </View>
  );
}

function SearchAndFilters() {
  const { colors } = useTheme();
  const { filters, setFilters } = useFilters();
  const active = countActiveFilters(filters);
  return (
    <View style={styles.controls}>
      <View style={[styles.search, { backgroundColor: colors.surface }]}>
        <Icon name="search" color={colors.mutedText} />
        <TextInput
          value={filters.query}
          onChangeText={(query) => setFilters({ ...filters, query })}
          aria-label="Search companies"
          placeholder="Search companies"
          placeholderTextColor={colors.mutedText}
          autoCorrect={false}
          returnKeyType="search"
          style={[type.body, styles.input, { color: colors.text }]}
        />
        {filters.query ? (
          <Pressable
            role="button"
            aria-label="Clear search"
            hitSlop={spacing.md}
            onPress={() => setFilters({ ...filters, query: '' })}
          >
            <Icon name="close" color={colors.mutedText} />
          </Pressable>
        ) : null}
      </View>
      <Button
        title={active > 0 ? `Filters (${active})` : 'Filters'}
        variant="secondary"
        onPress={() => router.push('/filters')}
      />
    </View>
  );
}

export function InvestmentsScreen() {
  const { companies, investments, rates } = usePortfolio();
  const { filters, setFilters } = useFilters();
  // In the route, so that another screen can open the one it means.
  const param = useLocalSearchParams<{ view?: string }>().view;
  const view = param === 'industry' || param === 'platform' ? param : 'list';
  const [order, setOrder] = useState<SortOrder>('name');
  // Decided for the whole portfolio, so that filtering never changes the currency of the totals.
  const usableRates = eurRates(investments, rates);
  const matches = applyFilters(companies, filters);
  const totals = totalMoney(
    matches.flatMap((match) => match.rounds),
    usableRates,
  );

  // What the pie charts divide: each company that matches, with its rounds that do.
  const shown = matches.map(({ company, rounds }) => ({ ...company, rounds }));

  function showPlatform(platform: Platform) {
    // The search and the other filters stay, so that the list has the companies that the row counted.
    setFilters({ ...filters, platforms: [platform] });
    router.setParams({ view: 'list' });
  }

  if (companies.length === 0) {
    return (
      <View style={styles.empty}>
        <AppText tone="mutedText">No investments yet.</AppText>
        <Button title="Import a CSV file" onPress={() => router.push('/import')} />
      </View>
    );
  }

  const header = (
    <View style={styles.header}>
      <SearchAndFilters />
      {matches.length > 0 ? (
        <View testID="list-totals">
          {totals.map((money) => (
            <AppText key={money.currency} variant="small" tone="mutedText">
              {formatMoney(money.value, money.currency)} now,{' '}
              {formatMoney(money.invested, money.currency)} invested
            </AppText>
          ))}
          <View style={styles.countRow}>
            <AppText variant="small" tone="mutedText">
              {plural(matches.length, 'company', 'companies')}
            </AppText>
            {view === 'list' ? (
              <View style={styles.sort}>
                <AppText variant="small" tone="mutedText">
                  Sort by
                </AppText>
                <OptionPicker
                  label="Sort by"
                  testID="sort-order"
                  value={order}
                  options={SORT_OPTIONS}
                  onChange={setOrder}
                />
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
      {view === 'list' && needsRates(order, matches, usableRates) ? (
        <Notice>
          {`Sorted by name for now: comparing amounts needs a rate for ${missingRates(investments, rates).join(' and ')}, which needs a connection.`}
        </Notice>
      ) : null}
    </View>
  );
  const noMatches = (
    <View style={styles.noMatches}>
      <AppText tone="mutedText">No company matches your search and filters.</AppText>
      <Button
        title="Clear search and filters"
        variant="secondary"
        onPress={() => setFilters(NO_FILTERS)}
      />
    </View>
  );

  return (
    <View style={styles.screen}>
      <TopMenu
        label="View of the investments"
        options={VIEWS}
        value={view}
        onChange={(next) => router.setParams({ view: next })}
      />
      {view === 'list' ? (
        <FlatList
          // A new list for other platforms, so that it doesn't open where the last one was scrolled to.
          key={filters.platforms.join()}
          data={sortMatches(matches, order, usableRates)}
          keyExtractor={(match) => match.company.key}
          renderItem={({ item }) => <CompanyItem match={item} rates={usableRates} order={order} />}
          ItemSeparatorComponent={ListDivider}
          keyboardShouldPersistTaps="handled"
          // No space at the sides, so that a swiped row reaches the edges of the screen.
          contentContainerStyle={styles.list}
          ListHeaderComponent={<View style={styles.inset}>{header}</View>}
          ListEmptyComponent={<View style={styles.inset}>{noMatches}</View>}
        />
      ) : (
        // A new one for each chart, so that it starts at the top.
        <Screen key={view} insideTabs>
          {header}
          {matches.length === 0 ? (
            noMatches
          ) : view === 'industry' ? (
            <IndustrySplits splits={splitByIndustry(shown, companies, usableRates)} />
          ) : (
            <PlatformPies splits={splitByPlatform(shown, usableRates)} onSelect={showPlatform} />
          )}
        </Screen>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingVertical: spacing.lg },
  inset: { paddingHorizontal: spacing.lg },
  header: { gap: spacing.md, paddingBottom: spacing.sm },
  controls: { flexDirection: 'row', gap: spacing.sm },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sort: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  search: {
    flex: 1,
    minHeight: TOUCH_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  input: { flex: 1, minWidth: 0, paddingVertical: 0 },
  row: { flexDirection: 'row', gap: spacing.lg, padding: spacing.lg, paddingVertical: spacing.md },
  rowText: { flex: 1 },
  rowMoney: { alignItems: 'flex-end' },
  pressed: { opacity: 0.6 },
  empty: { flex: 1, justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  noMatches: { gap: spacing.lg, paddingVertical: spacing.xl },
});
