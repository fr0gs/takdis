import { StyleSheet, View } from 'react-native';

import type { Investment } from '@/portfolio/types';
import { usePortfolio } from '@/state/portfolio-provider';
import { spacing } from '@/theme';

import { Button } from './button';
import { Notice } from './notice';
import { useAction } from './use-action';

/** Asks before investments are deleted, in the place of what was going to be deleted. */
export function ConfirmDelete({
  question,
  rounds,
  onClose,
}: {
  question: string;
  rounds: readonly Investment[];
  onClose: () => void;
}) {
  const { deleteInvestments } = usePortfolio();
  const { busy, result, run } = useAction();
  const remove = () =>
    run('delete', async () => {
      await deleteInvestments(rounds.map((round) => round.id));
      onClose();
    });
  return (
    <View testID="confirm-delete" style={styles.confirm}>
      <Notice tone="error">{question}</Notice>
      <Button title="Yes, delete" variant="danger" busy={busy !== null} onPress={remove} />
      <Button title="Keep it" variant="secondary" onPress={onClose} />
      {result?.kind === 'error' ? <Notice tone="error">{result.message}</Notice> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  confirm: { gap: spacing.sm, paddingVertical: spacing.md },
});
