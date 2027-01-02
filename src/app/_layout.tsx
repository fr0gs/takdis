import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { FiltersProvider } from '@/state/filters-provider';
import { LockProvider } from '@/state/lock-provider';
import { PortfolioProvider, usePortfolioState } from '@/state/portfolio-provider';
import { spacing, useTheme } from '@/theme';
import { useUpdateOnForeground } from '@/updates/use-update-on-foreground';

export const unstable_settings = { anchor: '(tabs)' };

function Screens() {
  const { colors } = useTheme();
  const state = usePortfolioState();

  if (state.status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accent} aria-label="Loading" />
      </View>
    );
  }
  if (state.status === 'error') {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <AppText variant="title" role="heading">
          Your data could not be opened
        </AppText>
        <AppText tone="mutedText">{state.message}</AppText>
        <Button title="Try again" onPress={state.retry} />
      </View>
    );
  }
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="company/[company]" options={{ title: '' }} />
      <Stack.Screen name="edit" options={{ title: 'Edit round' }} />
      <Stack.Screen name="value" options={{ title: 'New value' }} />
      <Stack.Screen name="filters" options={{ title: 'Filters', presentation: 'modal' }} />
      <Stack.Screen name="import" options={{ title: 'Import' }} />
      <Stack.Screen name="news" options={{ title: 'News' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const { isDark, colors } = useTheme();
  useUpdateOnForeground();

  const base = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
    },
  };
  return (
    // Without it, Android doesn't notice swipes.
    <GestureHandlerRootView>
      <ThemeProvider value={navigationTheme}>
        <LockProvider>
          <PortfolioProvider>
            <FiltersProvider>
              <Screens />
            </FiltersProvider>
          </PortfolioProvider>
        </LockProvider>
        <StatusBar style="auto" />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
});
