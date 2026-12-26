import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Company } from '@/portfolio/companies';
import { editWebsite } from '@/portfolio/edit';
import { linkHost } from '@/portfolio/links';
import { usePortfolio } from '@/state/portfolio-provider';
import { spacing, TOUCH_SIZE, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { ExternalLink } from './external-link';
import { Field } from './field';
import { Icon } from './icon';
import { LINK_INPUT } from './link-input';
import { Notice } from './notice';
import { useAction } from './use-action';

function WebsiteForm({ company, onClose }: { company: Company; onClose: () => void }) {
  const { updateInvestments } = usePortfolio();
  const { busy, result, run } = useAction();
  const [text, setText] = useState(company.website);
  const [error, setError] = useState<string>();

  const save = () => {
    const edit = editWebsite(company.rounds, text);
    setError(edit.ok ? undefined : edit.error);
    if (!edit.ok) return;
    void run('save', async () => {
      await updateInvestments(edit.investments);
      onClose();
    });
  };

  return (
    <View style={styles.form}>
      <Field
        {...LINK_INPUT}
        label="Company website"
        value={text}
        onChangeText={setText}
        onSubmitEditing={save}
        placeholder="https://…"
        error={error}
        hint={company.website ? 'Empty it to remove the website.' : undefined}
        autoFocus
      />
      {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
      <View style={styles.buttons}>
        <Button title="Save website" busy={busy !== null} onPress={save} />
        <Button title="Cancel" variant="secondary" onPress={onClose} />
      </View>
    </View>
  );
}

/** The company's website, with the form to add or change it. */
export function CompanyWebsite({ company }: { company: Company }) {
  const { colors } = useTheme();
  const [editing, setEditing] = useState(false);
  const { website } = company;

  if (editing) return <WebsiteForm company={company} onClose={() => setEditing(false)} />;

  return (
    <View style={styles.row}>
      {website ? <ExternalLink url={website}>{linkHost(website)}</ExternalLink> : null}
      <Pressable
        role="button"
        aria-label={website ? 'Change the website' : undefined}
        onPress={() => setEditing(true)}
        style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
      >
        <Icon name={website ? 'edit' : 'add_link'} size={18} color={colors.accent} />
        {website ? null : (
          <AppText variant="strong" tone="accent">
            Add website
          </AppText>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  edit: {
    minHeight: TOUCH_SIZE,
    minWidth: TOUCH_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    // Beside a link the pencil sits at the right edge, like the Edit of a round.
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  pressed: { opacity: 0.6 },
  form: { gap: spacing.sm },
  buttons: { flexDirection: 'row', gap: spacing.sm },
});
