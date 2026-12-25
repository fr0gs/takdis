import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen, Section } from '@/components/layout';
import {
  applyFilters,
  countActiveFilters,
  filterOptions,
  NO_FILTERS,
  toggleFilter,
  type FilterGroup,
  type Filters,
} from '@/portfolio/filters';
import { plural } from '@/portfolio/format';
import { PLATFORM_LABELS, STATUS_LABELS } from '@/portfolio/types';
import { useFilters } from '@/state/filters-provider';
import { usePortfolio } from '@/state/portfolio-provider';
import { spacing } from '@/theme';

function Group<G extends FilterGroup>({
  title,
  group,
  options,
}: {
  title: string;
  group: G;
  options: { value: Filters[G][number]; label: string }[];
}) {
  const { filters, setFilters } = useFilters();
  const chosen: readonly Filters[FilterGroup][number][] = filters[group];
  return (
    <Section title={title}>
      <View style={styles.chips} role="group" aria-label={title}>
        {options.map(({ value, label }) => (
          <Chip
            key={value}
            label={label}
            selected={chosen.includes(value)}
            onPress={() => setFilters(toggleFilter(filters, group, value))}
          />
        ))}
      </View>
    </Section>
  );
}

export function FiltersScreen() {
  const { companies } = usePortfolio();
  const { filters, setFilters } = useFilters();
  const options = filterOptions(companies);
  const matches = applyFilters(companies, filters).length;
  return (
    <Screen>
      <Group
        title="Platform"
        group="platforms"
        options={options.platforms.map((value) => ({ value, label: PLATFORM_LABELS[value] }))}
      />
      <Group
        title="Status"
        group="statuses"
        options={options.statuses.map((value) => ({ value, label: STATUS_LABELS[value] }))}
      />
      <Group title="Industry" group="industries" options={options.industries} />
      <Group title="Country" group="countries" options={options.countries} />
      <View style={styles.actions}>
        <Button
          title={`Show ${plural(matches, 'company', 'companies')}`}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/investments'))}
        />
        <Button
          title="Clear filters"
          variant="secondary"
          disabled={countActiveFilters(filters) === 0}
          onPress={() => setFilters({ ...NO_FILTERS, query: filters.query })}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { gap: spacing.md },
});
