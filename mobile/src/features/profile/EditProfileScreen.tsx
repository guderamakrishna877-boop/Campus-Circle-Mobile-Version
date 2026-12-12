import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';

import { useQuery } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { ApiError, getErrorMessage, getFieldErrors } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { PickerModal } from '@/components/ui/PickerModal';
import { AppHeader } from '@/components/ui/Screen';
import { InlineBanner } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/feedback/Toast';
import { useAuth } from '@/features/auth/AuthProvider';
import { bioSchema, emailSchema, fullNameSchema, yearOfStudySchema } from '@/validation/schemas';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

const editProfileSchema = z.object({
  full_name: fullNameSchema,
  email: emailSchema.nullable(),
  department_id: z.string().nullable(),
  year_of_study: yearOfStudySchema.nullable(),
  bio: bioSchema,
});

type FormValues = z.infer<typeof editProfileSchema>;

/** Edit profile — PATCH /users/me with server field validation surfaced. */
export function EditProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { user, setUser } = useAuth();
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [deptOpen, setDeptOpen] = useState(false);

  const departments = useQuery({
    queryKey: queryKeys.departments,
    queryFn: ({ signal }) => endpoints.getDepartments({ signal }),
    staleTime: 10 * 60_000,
    enabled: Boolean(user),
  });

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      full_name: user?.full_name ?? '',
      email: user?.email ?? null,
      department_id: user?.department?.id ?? null,
      year_of_study: user?.year_of_study ?? null,
      bio: user?.bio ?? null,
    },
    mode: 'onTouched',
  });

  const selectedDepartmentId = watch('department_id');
  const selectedDepartment = departments.data?.find((d) => d.id === selectedDepartmentId);

  const submit = handleSubmit(async (values) => {
    setFormError('');
    setServerErrors({});
    setSaving(true);
    try {
      const updated = await endpoints.updateCurrentUser({
        full_name: values.full_name,
        email: values.email,
        department_id: values.department_id,
        year_of_study: values.year_of_study,
        bio: values.bio,
      });
      setUser(updated);
      showToast('Profile updated', 'success');
      router.back();
    } catch (error) {
      const fields = getFieldErrors(error);
      if (Object.keys(fields).length > 0) {
        setServerErrors(fields);
        setFormError('Please fix the highlighted fields.');
      } else if (error instanceof ApiError && error.code === 'email_taken') {
        setServerErrors({ email: 'This email is already linked to another account.' });
        setFormError('Please fix the highlighted fields.');
      } else {
        setFormError(getErrorMessage(error, 'Could not save your profile.'));
      }
    } finally {
      setSaving(false);
    }
  });

  const serverMessage = (field: string) => serverErrors[field];

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Edit profile" subtitle="Visible to other students on campus" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing.huge },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}

        <Controller
          control={control}
          name="full_name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Full name"
              icon="person-outline"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.full_name?.message ?? serverMessage('full_name')}
              autoCapitalize="words"
            />
          )}
        />

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Email"
              icon="mail-outline"
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              value={value ?? ''}
              onChangeText={(v) => onChange(v.trim() ? v.trim() : null)}
              onBlur={onBlur}
              error={errors.email?.message ?? serverMessage('email')}
              hint={
                user?.college_email_verified
                  ? 'Your college email is verified ✓'
                  : 'Add an email for account recovery and updates'
              }
            />
          )}
        />

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Department</Text>
          <Button
            title={selectedDepartment?.name ?? 'Choose your department'}
            variant="ghost"
            icon="library-outline"
            iconAfter="chevron-down"
            onPress={() => setDeptOpen(true)}
            style={styles.select}
          />
          {errors.department_id?.message ?? serverMessage('department_id') ? (
            <Text style={[styles.error, { color: theme.colors.danger }]}>
              {errors.department_id?.message ?? serverMessage('department_id')}
            </Text>
          ) : null}
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.colors.textSecondary }]}>Year of study</Text>
          <Controller
            control={control}
            name="year_of_study"
            render={({ field: { value, onChange } }) => (
              <View style={styles.yearRow}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((year) => {
                  const selected = value === year;
                  return (
                    <Button
                      key={year}
                      title={String(year)}
                      variant={selected ? 'primary' : 'ghost'}
                      fullWidth={false}
                      size="sm"
                      onPress={() => onChange(selected ? null : year)}
                      style={styles.yearBtn}
                    />
                  );
                })}
              </View>
            )}
          />
          <Text style={[styles.hint, { color: theme.colors.textTertiary }]}>
            Tap the selected year again to clear it.
          </Text>
        </View>

        <Controller
          control={control}
          name="bio"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Bio"
              icon="information-circle-outline"
              placeholder="A line about you, your dept, what you usually sell…"
              value={value ?? ''}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.bio?.message ?? serverMessage('bio')}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              maxLength={520}
              hint={`${(value ?? '').length}/500 characters`}
            />
          )}
        />

        <Button
          title={isDirty ? 'Save changes' : 'No changes yet'}
          size="lg"
          icon="save-outline"
          loading={saving}
          disabled={!isDirty}
          onPress={() => void submit()}
        />
        <Text style={[styles.note, { color: theme.colors.textTertiary }]}>
          Your phone number and hall ticket can’t be changed here — keep them accurate for
          verification.
        </Text>
      </ScrollView>

      <PickerModal
        visible={deptOpen}
        title="Choose your department"
        options={(departments.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
        selectedValue={selectedDepartmentId}
        loading={departments.isLoading}
        emptyMessage="No departments available for your college yet."
        onSelect={(value) => setValue('department_id', value, { shouldValidate: true })}
        onClose={() => setDeptOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.md, gap: spacing.lg },
  group: { gap: spacing.sm },
  label: { ...typography.label, marginLeft: 2 },
  select: { alignSelf: 'stretch', justifyContent: 'flex-start', paddingHorizontal: spacing.lg },
  yearRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  yearBtn: { minWidth: 44, paddingHorizontal: spacing.md },
  hint: { ...typography.micro, fontWeight: '500', marginLeft: 2 },
  error: { ...typography.caption, marginLeft: 2 },
  note: { ...typography.caption, textAlign: 'center' },
});
