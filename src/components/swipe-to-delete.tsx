import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

/**
 * A row that shows a delete button when it is swiped to the left. The button is behind the row,
 * so the row needs a background of its own. Screen readers find the button without swiping.
 */
export function SwipeToDelete({
  label,
  onDelete,
  children,
}: PropsWithChildren<{ label: string; onDelete: () => void }>) {
  const { colors } = useTheme();
  return (
    <ReanimatedSwipeable
      overshootRight={false}
      renderRightActions={() => (
        <Pressable
          role="button"
          aria-label={label}
          onPress={onDelete}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: colors.negative },
            pressed && styles.pressed,
          ]}
        >
          <Icon name="delete" color={colors.onNegative} />
          <AppText variant="small" tone="onNegative">
            Delete
          </AppText>
        </Pressable>
      )}
    >
      {children}
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  action: {
    width: 96,
    // Just inside the row, or its edges show around the row while it is closed.
    margin: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  pressed: { opacity: 0.7 },
});
