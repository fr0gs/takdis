import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { spacing, TOUCH_SIZE, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

/** Opens the news about the companies. In the header of the investments. */
export function NewsButton() {
  const { colors } = useTheme();
  return (
    <Link href="/news" asChild>
      {/* `asChild` drops a style function, so the layout is on a view inside. */}
      <Pressable testID="open-news">
        {({ pressed }) => (
          <View style={[styles.button, pressed && styles.pressed]}>
            <Icon name="newspaper" size={20} color={colors.accent} />
            <AppText variant="strong" tone="accent">
              News
            </AppText>
          </View>
        )}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  pressed: { opacity: 0.6 },
});
