import { Text, type TextProps } from 'react-native';

import { type as typeScale, useTheme } from '@/theme';

export interface AppTextProps extends TextProps {
  variant?: keyof typeof typeScale;
  tone?: 'text' | 'mutedText' | 'accent' | 'onAccent' | 'positive' | 'negative' | 'onNegative';
}

export function AppText({ variant = 'body', tone = 'text', style, ...props }: AppTextProps) {
  const { colors } = useTheme();
  return <Text {...props} style={[typeScale[variant], { color: colors[tone] }, style]} />;
}
