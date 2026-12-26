import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { normalizeText } from '@/portfolio/companies';
import { industryChoices, industryNamed } from '@/portfolio/industries';
import { spacing } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Chip } from './chip';
import { Field } from './field';

/**
 * One industry, chosen like a tag: tap one that is in use, or type a new one. `draft` is what has
 * been typed and not added yet. It counts as chosen, so that saving never loses it.
 */
export function IndustryTags({
  label,
  value,
  draft,
  known,
  onChange,
}: {
  label: string;
  value: string;
  draft: string;
  /** The industries that are in use in the portfolio. */
  known: readonly string[];
  onChange: (value: string, draft: string) => void;
}) {
  // New ones stay in the list while the form is open, also when another one is chosen after.
  const [added, setAdded] = useState<string[]>([]);
  const choices = industryChoices([value, ...added, ...known]);
  const chosen = normalizeText(draft.trim() ? draft : value);

  const add = () => {
    if (!draft.trim()) return;
    const industry = industryNamed(draft, choices);
    setAdded((current) => [...current, industry]);
    onChange(industry, '');
  };

  return (
    <View style={styles.tags}>
      <AppText variant="small" tone="mutedText">
        {label}
      </AppText>
      <View style={styles.chips} role="radiogroup" aria-label="Industry">
        {['', ...choices].map((industry) => (
          <Chip
            key={industry}
            role="radio"
            label={industry || 'Not set'}
            selected={normalizeText(industry) === chosen}
            onPress={() => onChange(industry, '')}
          />
        ))}
      </View>
      <View style={styles.new}>
        <View style={styles.input}>
          <Field
            label="New industry"
            value={draft}
            onChangeText={(text) => onChange(value, text)}
            placeholder="Such as Real Estate"
            returnKeyType="done"
            onSubmitEditing={add}
          />
        </View>
        <Button title="Add" variant="secondary" disabled={!draft.trim()} onPress={add} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tags: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  new: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: { flex: 1 },
});
