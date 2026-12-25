import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

import { useTheme } from '@/theme';

type AndroidSymbol = NonNullable<Extract<SymbolViewProps['name'], object>['android']>;

/** A Material symbol. Always decoration: the text or label next to it carries the meaning. */
export function Icon({
  name,
  color,
  size = 24,
}: {
  name: AndroidSymbol;
  color?: ColorValue;
  size?: number;
}) {
  const { colors } = useTheme();
  return (
    <SymbolView
      name={{ android: name, web: name }}
      size={size}
      tintColor={color ?? colors.text}
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    />
  );
}
