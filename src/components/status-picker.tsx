import { StyleSheet, View } from 'react-native';

import { STATUS_LABELS, STATUSES, type Status } from '@/portfolio/types';
import { spacing } from '@/theme';

import { AppText } from './app-text';
import { Chip } from './chip';

export function StatusPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (status: Status) => void;
}) {
  return (
    <View style={styles.status}>
      <AppText variant="small" tone="mutedText">
        {label}
      </AppText>
      <View style={styles.chips} role="radiogroup" aria-label="Status">
        {STATUSES.map((status) => (
          <Chip
            key={status}
            role="radio"
            label={STATUS_LABELS[status]}
            selected={value === status}
            onPress={() => onChange(status)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  status: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
