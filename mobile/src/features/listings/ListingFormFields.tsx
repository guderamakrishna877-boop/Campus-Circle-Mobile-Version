import React, { useMemo, useState } from 'react';
import { Controller, UseFormReturn } from 'react-hook-form';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { useQuery } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { Chip } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { PickerModal } from '@/components/ui/PickerModal';
import { TextField } from '@/components/ui/TextField';
import { CONDITION_LABELS } from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

export interface ListingFormValues {
  title: string;
  description: string | null;
  price: number;
  category_id: string;
  condition: 'NEW' | 'LIKE_NEW' | 'GOOD' | 'FAIR';
  negotiable: boolean;
  location: string | null;
}

interface Props {
  form: UseFormReturn<ListingFormValues>;
  /** Server-side field errors mapped onto the inputs. */
  serverErrors?: Record<string, string>;
}

/** Shared create/edit listing fields — mirrors ListingFormFields on the web. */
export function ListingFormFields({ form, serverErrors = {} }: Props) {
  const theme = useTheme();
  const [categoryOpen, setCategoryOpen] = useState(false);

  const categories = useQuery({
    queryKey: queryKeys.categories,
    queryFn: ({ signal }) => endpoints.getCategories({ signal }),
    staleTime: 10 * 60_000,
  });

  const selectedCategoryId = form.watch('category_id');
  const selectedCategory = useMemo(
    () => categories.data?.find((c) => c.id === selectedCategoryId),
    [categories.data, selectedCategoryId],
  );

  return (
    <View style={styles.form}>
      <Controller
        control={form.control}
        name="title"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Item name"
            icon="pricetag-outline"
            placeholder="e.g. Scientific calculator"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={form.formState.errors.title?.message ?? serverErrors.title}
            maxLength={140}
            hint="3–120 characters"
          />
        )}
      />

      <Controller
        control={form.control}
        name="price"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Price (₹)"
            icon="cash-outline"
            placeholder="e.g. 1500"
            keyboardType="number-pad"
            value={value === 0 || Number.isNaN(value) ? '' : String(value)}
            onChangeText={(v) => onChange(v.replace(/\D/g, '') ? Number(v.replace(/\D/g, '')) : 0)}
            onBlur={onBlur}
            error={form.formState.errors.price?.message ?? serverErrors.price}
            maxLength={8}
          />
        )}
      />

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Category</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setCategoryOpen(true)}
          style={[
            styles.select,
            {
              backgroundColor: theme.colors.surfaceSunken,
              borderColor:
                form.formState.errors.category_id || serverErrors.category_id
                  ? theme.colors.danger
                  : theme.colors.border,
            },
          ]}
        >
          <Icon
            name="grid-outline"
            size={18}
            color={selectedCategory ? theme.colors.primary : theme.colors.textTertiary}
          />
          <Text
            style={[
              styles.selectText,
              { color: selectedCategory ? theme.colors.text : theme.colors.textTertiary },
            ]}
            numberOfLines={1}
          >
            {categories.isLoading
              ? 'Loading categories…'
              : (selectedCategory?.name ?? 'Choose a category')}
          </Text>
          <Icon name="chevron-down" size={18} color={theme.colors.textTertiary} />
        </Pressable>
        {(form.formState.errors.category_id?.message ?? serverErrors.category_id) ? (
          <Text style={[styles.error, { color: theme.colors.danger }]}>
            {form.formState.errors.category_id?.message ?? serverErrors.category_id}
          </Text>
        ) : null}
      </View>

      <View style={styles.group}>
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Condition</Text>
        <View style={styles.chips}>
          {(['NEW', 'LIKE_NEW', 'GOOD', 'FAIR'] as const).map((option) => (
            <Chip
              key={option}
              label={CONDITION_LABELS[option]}
              selected={form.watch('condition') === option}
              onPress={() => form.setValue('condition', option, { shouldValidate: true })}
            />
          ))}
        </View>
        {(form.formState.errors.condition?.message ?? serverErrors.condition) ? (
          <Text style={[styles.error, { color: theme.colors.danger }]}>
            {form.formState.errors.condition?.message ?? serverErrors.condition}
          </Text>
        ) : null}
      </View>

      <Controller
        control={form.control}
        name="description"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Description"
            icon="document-text-outline"
            placeholder="Add size, brand, defects, why you’re selling…"
            value={value ?? ''}
            onChangeText={onChange}
            onBlur={onBlur}
            error={form.formState.errors.description?.message ?? serverErrors.description}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
            maxLength={2100}
            hint={`${(value ?? '').length}/2000 characters`}
          />
        )}
      />

      <Controller
        control={form.control}
        name="location"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Location on campus (optional)"
            icon="location-outline"
            placeholder="e.g. Hostel Block C"
            value={value ?? ''}
            onChangeText={onChange}
            onBlur={onBlur}
            error={form.formState.errors.location?.message ?? serverErrors.location}
            maxLength={220}
          />
        )}
      />

      <Controller
        control={form.control}
        name="negotiable"
        render={({ field: { onChange, value } }) => (
          <View style={[styles.switchRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <View style={styles.flex}>
              <Text style={[styles.switchTitle, { color: theme.colors.text }]}>Price is negotiable</Text>
              <Text style={[styles.switchCopy, { color: theme.colors.textSecondary }]}>
                Buyers can send offers to chat about the price.
              </Text>
            </View>
            <Switch
              value={value}
              onValueChange={onChange}
              trackColor={{ true: theme.colors.primary, false: theme.colors.borderStrong }}
              thumbColor="#FFFFFF"
            />
          </View>
        )}
      />

      <PickerModal
        visible={categoryOpen}
        title="Choose a category"
        options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
        selectedValue={selectedCategoryId || null}
        loading={categories.isLoading}
        emptyMessage="No categories available yet."
        searchPlaceholder="Search categories…"
        onSelect={(value) => form.setValue('category_id', value, { shouldValidate: true })}
        onClose={() => setCategoryOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  flex: { flex: 1 },
  group: { gap: spacing.sm },
  label: { ...typography.label, marginLeft: 2 },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  selectText: { ...typography.body, flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { ...typography.caption, marginLeft: 2 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  switchTitle: { ...typography.bodyStrong },
  switchCopy: { ...typography.caption, marginTop: 2, fontSize: 12.5 },
});
