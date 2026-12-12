import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import * as endpoints from '@/api/endpoints';
import { ApiError, getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { InlineBanner } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { AuthShell } from '@/features/auth/AuthShell';
import { useRegistration } from '@/features/auth/RegistrationProvider';
import { RegistrationGuard } from '@/features/auth/RegistrationGuard';
import { useHaptics } from '@/hooks/useHaptics';
import { PASSWORD_MISMATCH_ERROR, passwordSchema, passwordStrength } from '@/validation/schemas';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

const createPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .superRefine((values, ctx) => {
    if (values.confirmPassword !== values.password) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmPassword'],
        message: PASSWORD_MISMATCH_ERROR,
      });
    }
  });

type CreatePasswordForm = z.infer<typeof createPasswordSchema>;

function CreatePasswordStep() {
  const theme = useTheme();
  const haptics = useHaptics();
  const { registrationToken, fullName, hallTicketNumber, collegeId, reset } = useRegistration();
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CreatePasswordForm>({
    resolver: zodResolver(createPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const password = watch('password');
  const strength = passwordStrength(password);

  const onSubmit = handleSubmit(async (values) => {
    setFormError('');
    if (!registrationToken) {
      setFormError('Your registration session expired. Please start again.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await endpoints.completeRegistration(registrationToken, {
        full_name: fullName,
        hall_ticket_number: hallTicketNumber,
        college_id: collegeId,
        password: values.password,
        confirm_password: values.confirmPassword,
      });
      haptics.success();
      reset();
      router.replace({
        pathname: '/(auth)/registration-success',
        params: { status: result.verification_status },
      });
    } catch (error) {
      haptics.error();
      const apiError = error instanceof ApiError ? error : null;
      if (apiError?.status === 401) {
        setFormError('Your registration session expired. Please start again.');
      } else if (apiError?.fieldErrors && Object.keys(apiError.fieldErrors).length > 0) {
        setFormError(Object.values(apiError.fieldErrors)[0]);
      } else {
        setFormError(getErrorMessage(error, 'Could not create your account. Please try again.'));
      }
    } finally {
      setSubmitting(false);
    }
  });

  const strengthTone =
    strength.level >= 3
      ? theme.colors.success
      : strength.level >= 2
        ? theme.colors.warning
        : theme.colors.danger;

  return (
    <AuthShell
      step={4}
      title="Secure your account"
      description="Choose a strong password — you’ll use it every time you sign in."
      onBack={() => router.replace('/(auth)/college-id')}
    >
      {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}

      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Password"
            icon="lock-closed-outline"
            placeholder="Create a password"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.password?.message}
          />
        )}
      />

      {password ? (
        <View style={styles.strengthRow}>
          <View style={styles.strengthTrack}>
            {[0, 1, 2].map((i) => (
              <View
                key={i}
                style={[
                  styles.strengthSeg,
                  {
                    backgroundColor:
                      i < strength.level ? strengthTone : theme.colors.surfaceSunken,
                  },
                ]}
              />
            ))}
          </View>
          <Text style={[styles.strengthLabel, { color: strengthTone }]}>{strength.label}</Text>
        </View>
      ) : null}

      <Controller
        control={control}
        name="confirmPassword"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Confirm password"
            icon="lock-closed-outline"
            placeholder="Repeat the password"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.confirmPassword?.message}
            onSubmitEditing={() => onSubmit()}
          />
        )}
      />

      <View style={styles.rules}>
        <Text style={[styles.rulesTitle, { color: theme.colors.textSecondary }]}>
          Password must include:
        </Text>
        <View style={styles.ruleGrid}>
          {[
            { label: '8+ characters', ok: password.length >= 8 },
            { label: 'Uppercase', ok: /[A-Z]/.test(password) },
            { label: 'Lowercase', ok: /[a-z]/.test(password) },
            { label: 'A number', ok: /\d/.test(password) },
            { label: 'A special character', ok: /[^A-Za-z0-9]/.test(password) },
          ].map((rule) => (
            <View key={rule.label} style={styles.rule}>
              <Icon
                name={rule.ok ? 'checkmark-circle' : 'ellipse-outline'}
                size={15}
                color={rule.ok ? theme.colors.success : theme.colors.textTertiary}
              />
              <Text
                style={[
                  styles.ruleText,
                  { color: rule.ok ? theme.colors.text : theme.colors.textSecondary },
                ]}
              >
                {rule.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <Button
        title="Create account"
        size="lg"
        loading={submitting}
        onPress={() => onSubmit()}
      />
    </AuthShell>
  );
}

export default function CreatePassword() {
  return (
    <RegistrationGuard>
      <CreatePasswordStep />
    </RegistrationGuard>
  );
}

const styles = StyleSheet.create({
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: -spacing.sm },
  strengthTrack: { flex: 1, flexDirection: 'row', gap: 6 },
  strengthSeg: { flex: 1, height: 5, borderRadius: 3 },
  strengthLabel: { ...typography.micro },
  rules: { gap: spacing.sm },
  rulesTitle: { ...typography.label },
  ruleGrid: { gap: 6 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ruleText: { ...typography.caption, fontSize: 13 },
});
