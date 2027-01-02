import { Host, Row, Switch, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, toggleable, weight } from '@expo/ui/jetpack-compose/modifiers';

import { type, useTheme } from '@/theme';

export interface ToggleProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

/** Android's own switch. The whole row can be tapped. */
export function Toggle({ label, value, onChange }: ToggleProps) {
  const { colors } = useTheme();
  return (
    <Host matchContents={{ vertical: true }} style={{ width: '100%' }}>
      <Row
        verticalAlignment="center"
        horizontalArrangement={{ spacedBy: 16 }}
        modifiers={[fillMaxWidth(), toggleable(value, () => onChange(!value), { role: 'switch' })]}
      >
        <Text color={colors.text} style={{ fontSize: type.body.fontSize }} modifiers={[weight(1)]}>
          {label}
        </Text>
        <Switch
          value={value}
          colors={{
            checkedThumbColor: colors.onAccent,
            checkedTrackColor: colors.accent,
            checkedBorderColor: colors.accent,
            uncheckedThumbColor: colors.mutedText,
            uncheckedTrackColor: colors.surface,
            uncheckedBorderColor: colors.mutedText,
          }}
        />
      </Row>
    </Host>
  );
}
