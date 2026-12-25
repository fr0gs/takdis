import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { radius, spacing, TOUCH_SIZE, type, useTheme } from '@/theme';

import { AppText } from './app-text';

/** A text input with its label, and what is wrong with the text in it. */
export function Field({
  label,
  hint,
  error,
  ...input
}: TextInputProps & { label: string; hint?: string; error?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="small" tone="mutedText">
        {label}
      </AppText>
      <TextInput
        {...input}
        aria-label={label}
        aria-invalid={error !== undefined}
        placeholderTextColor={colors.mutedText}
        autoCorrect={false}
        style={[
          type.body,
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error ? colors.negative : colors.surface,
          },
        ]}
      />
      {error ? (
        <AppText variant="small" tone="negative" role="alert">
          {error}
        </AppText>
      ) : null}
      {hint ? (
        <AppText variant="caption" tone="mutedText">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  input: {
    minHeight: TOUCH_SIZE,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
});
