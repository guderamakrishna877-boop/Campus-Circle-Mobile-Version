import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { TextField } from '@/components/ui/TextField';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

export interface MarketplaceFilters {
  condition: string | null;
  minPrice: string;
  maxPrice: string;
}

export const emptyFilters: MarketplaceFilters = { condition: null, minPrice: '', maxPrice: '' };

const CONDITION_OPTIONS = [
  { value: 'NEW', label: 'New' },
  { value: 'LIKE_NEW', label: 'Like new' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
];

interface FilterSheetProps {
  visible: boolean;
  filters: MarketplaceFilters;
  categoryId?: string | null;
  onApply: (filters: MarketplaceFilters) => void;
  onClose: () => void;
}

/** Bottom sheet with condition + price filters (all applied server-side). */
export function FilterSheet({ visible, filters, onApply, onClose }: FilterSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [condition, setCondition] = useState<string | null>(filters.condition);
  const [minPrice, setMinPrice] = useState(filters.minPrice);
  const [maxPrice, setMaxPrice] = useState(filters.maxPrice);
  const [priceError, setPriceError] = useState('');

  // Re-sync whenever the sheet is (re)opened — "adjust state during render"
  // instead of an effect so opening never triggers a cascading render pass.
  const [syncedOpen, setSyncedOpen] = useState(visible);
  if (visible !== syncedOpen) {
    setSyncedOpen(visible);
    if (visible) {
      setCondition(filters.condition);
      setMinPrice(filters.minPrice);
      setMaxPrice(filters.maxPrice);
      setPriceError('');
    }
  }

  const apply = () => {
    const min = minPrice.trim();
    const max = maxPrice.trim();
    if (min && max && Number(min) > Number(max)) {
      setPriceError('Minimum price can’t be higher than the maximum.');
      return;
    }
    if ((min && Number(min) < 0) || (max && Number(max) < 0)) {
      setPriceError('Prices can’t be negative.');
      return;
    }
    onApply({ condition, minPrice: min, maxPrice: max });
  };

  const reset = () => {
    setCondition(null);
    setMinPrice('');
    setMaxPrice('');
    setPriceError('');
  };

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]} onPress={onClose}>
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
            <Text style={[styles.title, { color: theme.colors.text }]}>Filters</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close filters">
              <Icon name="close" size={22} color={theme.colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Condition</Text>
            <View style={styles.chipGrid}>
              {CONDITION_OPTIONS.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  selected={condition === option.value}
                  onPress={() => setCondition((c) => (c === option.value ? null : option.value))}
                />
              ))}
            </View>

            <Text style={[styles.label, { color: theme.colors.textSecondary, marginTop: spacing.xl }]}>
              Price range (₹)
            </Text>
            <View style={styles.priceRow}>
              <TextField
                placeholder="Min"
                keyboardType="number-pad"
                value={minPrice}
                onChangeText={(v) => {
                  setMinPrice(v.replace(/\D/g, ''));
                  setPriceError('');
                }}
                containerStyle={styles.priceField}
                returnKeyType="done"
              />
              <View style={[styles.dash, { backgroundColor: theme.colors.borderStrong }]} />
              <TextField
                placeholder="Max"
                keyboardType="number-pad"
                value={maxPrice}
                onChangeText={(v) => {
                  setMaxPrice(v.replace(/\D/g, ''));
                  setPriceError('');
                }}
                containerStyle={styles.priceField}
                returnKeyType="done"
              />
            </View>
            {priceError ? (
              <Text style={[styles.priceError, { color: theme.colors.danger }]}>{priceError}</Text>
            ) : null}
          </ScrollView>

          <View style={styles.actions}>
            <Button title="Reset" variant="ghost" onPress={reset} style={styles.actionBtn} />
            <Button title="Show results" onPress={apply} style={styles.actionBtn} />
          </View>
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
    maxHeight: '85%',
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
    marginBottom: spacing.lg,
  },
  title: { ...typography.h2 },
  label: { ...typography.label, marginBottom: spacing.md },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  priceField: { flex: 1 },
  dash: { width: 16, height: 2, borderRadius: 1 },
  priceError: { ...typography.caption, marginTop: spacing.sm, marginLeft: 4 },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  actionBtn: { flex: 1 },
});
