import { useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { findCountry, searchCountries } from '@/portfolio/countries';
import { MAX_WIDTH, radius, spacing, TOUCH_SIZE, type, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { Icon } from './icon';

function Row({
  flag,
  name,
  selected,
  onPress,
}: {
  flag?: string;
  name: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={name}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        selected && { backgroundColor: colors.accentSurface },
        pressed && styles.pressed,
      ]}
    >
      <AppText style={styles.flag}>{flag}</AppText>
      <AppText tone={selected ? 'accent' : 'text'} style={styles.name}>
        {name}
      </AppText>
      {selected ? <Icon name="check" size={18} color={colors.accent} /> : null}
    </Pressable>
  );
}

/** Too many to show in a menu, so the list has a screen to itself, with a search. */
function CountryList({
  title,
  value,
  onChoose,
  onClose,
}: {
  title: string;
  value: string;
  onChoose: (name: string) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const current = findCountry(value);
  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[styles.fill, { backgroundColor: colors.background, paddingTop: top }]}
    >
      <View style={styles.header}>
        <View style={styles.title}>
          <AppText variant="title" role="heading" style={styles.name}>
            {title}
          </AppText>
          <Button title="Close" variant="secondary" onPress={onClose} />
        </View>
        <TextInput
          value={query}
          onChangeText={setQuery}
          aria-label="Search countries"
          placeholder="Search countries"
          placeholderTextColor={colors.mutedText}
          autoCorrect={false}
          returnKeyType="search"
          style={[type.body, styles.search, { color: colors.text, backgroundColor: colors.surface }]}
        />
      </View>
      <FlatList
        data={searchCountries(query)}
        keyExtractor={(country) => country.code}
        renderItem={({ item }) => (
          <Row
            flag={item.flag}
            name={item.name}
            selected={item.code === current?.code}
            onPress={() => onChoose(item.name)}
          />
        )}
        ListHeaderComponent={
          query ? undefined : <Row name="Not set" selected={value === ''} onPress={() => onChoose('')} />
        }
        ListEmptyComponent={
          <AppText tone="mutedText" style={styles.row}>
            No country has that name.
          </AppText>
        }
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.list, { paddingBottom: spacing.lg + bottom }]}
      />
    </KeyboardAvoidingView>
  );
}

/**
 * A dropdown of all countries, each with its flag. The value is the country's name. A text from a
 * file that is no country in the list stays as it is until another is chosen.
 */
export function CountryPicker({
  label,
  value,
  hint,
  onChange,
}: {
  label: string;
  value: string;
  hint?: string;
  onChange: (country: string) => void;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const flag = findCountry(value)?.flag;
  const close = () => setOpen(false);
  return (
    <View style={styles.field}>
      <AppText variant="small" tone="mutedText">
        {label}
      </AppText>
      <Pressable
        role="combobox"
        aria-label={label}
        aria-valuetext={value || 'Not set'}
        aria-expanded={open}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.surface },
          pressed && styles.pressed,
        ]}
      >
        <AppText tone={value ? 'text' : 'mutedText'} style={styles.name}>
          {flag ? `${flag}  ${value}` : value || 'Not set'}
        </AppText>
        <Icon name="arrow_drop_down" color={colors.mutedText} />
      </Pressable>
      {hint ? (
        <AppText variant="caption" tone="mutedText">
          {hint}
        </AppText>
      ) : null}
      <Modal
        visible={open}
        animationType="slide"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={close}
      >
        <CountryList
          title={label}
          value={value}
          onClose={close}
          onChoose={(country) => {
            onChange(country);
            close();
          }}
        />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  button: {
    minHeight: TOUCH_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radius.md,
  },
  fill: { flex: 1 },
  header: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    padding: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.md,
  },
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  search: { minHeight: TOUCH_SIZE, paddingHorizontal: spacing.md, borderRadius: radius.md },
  list: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  row: {
    minHeight: TOUCH_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  // Every name starts at the same place, with or without a flag.
  flag: { width: 28 },
  name: { flex: 1 },
  pressed: { opacity: 0.7 },
});
