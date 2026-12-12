import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useQuery } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { InlineBanner } from '@/components/ui/States';
import { PickerModal } from '@/components/ui/PickerModal';
import { TextField } from '@/components/ui/TextField';
import { AuthShell } from '@/features/auth/AuthShell';
import { useRegistration } from '@/features/auth/RegistrationProvider';
import { RegistrationGuard } from '@/features/auth/RegistrationGuard';
import { useHaptics } from '@/hooks/useHaptics';
import { fullNameSchema, hallTicketSchema } from '@/validation/schemas';
import { z } from 'zod';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

const accountSchema = z.object({
  fullName: fullNameSchema,
  hallTicketNumber: hallTicketSchema,
  collegeId: z.string().min(1, 'Please select a valid college.'),
});

type AccountForm = z.infer<typeof accountSchema>;

function AccountSetupInner() {
  const theme = useTheme();
  const haptics = useHaptics();
  const { fullName, hallTicketNumber, collegeId, setStudentDetails } = useRegistration();
  const [collegePickerOpen, setCollegePickerOpen] = useState(false);
  const [formError, setFormError] = useState('');

  const colleges = useQuery({
    queryKey: queryKeys.colleges,
    queryFn: ({ signal }) => endpoints.getColleges({ signal }),
    staleTime: 10 * 60_000,
  });

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<AccountForm>({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      fullName,
      hallTicketNumber,
      collegeId,
    },
  });

  const selectedCollegeId = watch('collegeId');
  const selectedCollege = useMemo(
    () => colleges.data?.find((c) => c.id === selectedCollegeId),
    [colleges.data, selectedCollegeId],
  );

  const onSubmit = handleSubmit((values) => {
    setFormError('');
    setStudentDetails({
      fullName: values.fullName,
      hallTicketNumber: values.hallTicketNumber,
      collegeId: values.collegeId,
    });
    haptics.tap();
    router.push('/(auth)/college-id');
  });

  return (
    <AuthShell
      step={3}
      title="Tell us about you"
      description="These details help buyers and sellers trust each other on campus."
      onBack={() => router.replace('/(auth)/verify-otp')}
    >
      {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}

      <Controller
        control={control}
        name="fullName"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Full name"
            icon="person-outline"
            placeholder="e.g. Aarav Menon"
            autoCapitalize="words"
            autoComplete="name"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.fullName?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="hallTicketNumber"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Hall ticket number"
            icon="card-outline"
            placeholder="e.g. 22B81A0501"
            autoCapitalize="characters"
            autoCorrect={false}
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.hallTicketNumber?.message}
            hint="As printed on your college ID"
          />
        )}
      />

      <View style={styles.fieldGroup}>
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>College</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setCollegePickerOpen(true)}
          style={[
            styles.select,
            {
              backgroundColor: theme.colors.surfaceSunken,
              borderColor: errors.collegeId ? theme.colors.danger : theme.colors.border,
              borderWidth: errors.collegeId ? 1.5 : StyleSheet.hairlineWidth,
            },
          ]}
        >
          <Icon
            name="school-outline"
            size={18}
            color={selectedCollege ? theme.colors.primary : theme.colors.textTertiary}
          />
          <Text
            style={[
              styles.selectText,
              { color: selectedCollege ? theme.colors.text : theme.colors.textTertiary },
            ]}
            numberOfLines={1}
          >
            {colleges.isLoading
              ? 'Loading colleges…'
              : (selectedCollege?.name ?? 'Select your college')}
          </Text>
          <Icon name="chevron-down" size={18} color={theme.colors.textTertiary} />
        </Pressable>
        {errors.collegeId ? (
          <Text style={[styles.error, { color: theme.colors.danger }]}>
            {errors.collegeId.message}
          </Text>
        ) : colleges.data?.length === 0 ? (
          <Text style={[styles.error, { color: theme.colors.warning }]}>
            No colleges are available yet. Ask your campus admin to import the college list.
          </Text>
        ) : null}
      </View>

      <Button
        title="Continue"
        size="lg"
        iconAfter="arrow-forward"
        onPress={() => {
          void onSubmit();
        }}
      />
      <Text style={[styles.note, { color: theme.colors.textTertiary }]}>
        Your hall ticket is only visible to you and the campus verification team.
      </Text>

      <PickerModal
        visible={collegePickerOpen}
        title="Choose your college"
        options={(colleges.data ?? []).map((c) => ({
          value: c.id,
          label: c.name,
          hint: c.short_name ?? undefined,
        }))}
        selectedValue={selectedCollegeId || null}
        loading={colleges.isLoading}
        emptyMessage="No colleges available yet."
        searchPlaceholder="Search colleges…"
        onSelect={(value) => setValue('collegeId', value, { shouldValidate: true })}
        onClose={() => setCollegePickerOpen(false)}
      />
    </AuthShell>
  );
}

export default function AccountSetup() {
  return (
    <RegistrationGuard>
      <AccountSetupInner />
    </RegistrationGuard>
  );
}

const styles = StyleSheet.create({
  fieldGroup: { gap: spacing.sm },
  label: { ...typography.label, marginLeft: 2 },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  selectText: { ...typography.body, flex: 1 },
  error: { ...typography.caption, marginLeft: 2 },
  note: { ...typography.caption, textAlign: 'center', marginTop: -spacing.sm },
});
