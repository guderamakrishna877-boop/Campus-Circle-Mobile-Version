import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from './Icon';
import { TextField } from './TextField';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

export interface PickerOption {
  value: string;
  label: string;
  hint?: string;
}

interface PickerModalProps {
  visible: boolean;
  title: string;
  options: PickerOption[];
  selectedValue?: string | null;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  loading?: boolean;
  onSelect: (value: string) => void;
  onClose: () => void;
}

/**
 * Reusable selection sheet — colleges, categories, conditions, etc.
 * Renders as a bottom-anchored modal with optional search.
 */
export function PickerModal({
  visible,
  title,
  options,
  selectedValue,
  searchable = true,
  searchPlaceholder = 'Search…',
  emptyMessage = 'Nothing here yet.',
  loading = false,
  onSelect,
  onClose,
}: PickerModalProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || o.hint?.toLowerCase().includes(q),
    );
  }, [options, query]);

  const close = () => {
    setQuery('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={close}>
      <Pressable style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]} onPress={close}>
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.surfaceRaised,
              paddingBottom: insets.bottom + spacing.lg,
            },
          ]}
          onPress={() => {}}
        >
          <View style={[styles.grabber, { backgroundColor: theme.colors.borderStrong }]} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.colors.text }]}>{title}</Text>
            <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
              <Icon name="close" size={22} color={theme.colors.textSecondary} />
            </Pressable>
          </View>

          {searchable ? (
            <TextField
              placeholder={searchPlaceholder}
              value={query}
              onChangeText={setQuery}
              icon="search-outline"
              autoCorrect={false}
              returnKeyType="search"
              containerStyle={styles.search}
            />
          ) : null}

          <FlatList
            data={filtered}
            keyExtractor={(item) => item.value}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <Text style={[styles.empty, { color: theme.colors.textTertiary }]}>
                {loading ? 'Loading…' : emptyMessage}
              </Text>
            }
            renderItem={({ item }) => {
              const selected = item.value === selectedValue;
              return (
                <Pressable
                  onPress={() => {
                    onSelect(item.value);
                    close();
                  }}
                  style={({ pressed }) => [
                    styles.row,
                    {
                      backgroundColor: selected ? theme.colors.primarySoft : 'transparent',
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <View style={styles.rowText}>
                    <Text
                      style={[styles.rowLabel, { color: theme.colors.text }]}
                      numberOfLines={2}
                    >
                      {item.label}
                    </Text>
                    {item.hint ? (
                      <Text style={[styles.rowHint, { color: theme.colors.textTertiary }]} numberOfLines={1}>
                        {item.hint}
                      </Text>
                    ) : null}
                  </View>
                  {selected ? (
                    <Icon name="checkmark-circle" size={20} color={theme.colors.primary} />
                  ) : null}
                </Pressable>
              );
            }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    maxHeight: '82%',
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: { ...typography.h2 },
  search: { marginBottom: spacing.sm },
  list: { flexGrow: 0 },
  listContent: { paddingBottom: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    gap: spacing.sm,
  },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { ...typography.bodyStrong },
  rowHint: { ...typography.caption },
  empty: { ...typography.body, textAlign: 'center', paddingVertical: spacing.xxl },
});
