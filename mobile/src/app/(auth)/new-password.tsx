import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import * as endpoints from '@/api/endpoints';
import { ApiError, getErrorMessage } from '@/api/errors';
import { getResetToken, setResetToken } from '@/api/session';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { InlineBanner } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { AuthShell } from '@/features/auth/AuthShell';
import { useHaptics } from '@/hooks/useHaptics';
import {
  PASSWORD_MISMATCH_ERROR,
  passwordSchema,
} from '@/validation/schemas';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

const newPasswordSchema = z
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

type NewPasswordForm = z.infer<typeof newPasswordSchema>;

/** Password reset step 3 — set the new password with the reset token. */
export default function NewPassword() {
  const theme = useTheme();
  const haptics = useHaptics();
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<NewPasswordForm>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const password = watch('password');

  const onSubmit = handleSubmit(async (values) => {
    const resetToken = getResetToken();
    if (!resetToken) {
      setFormError('This reset session expired. Please start again.');
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      await endpoints.resetPassword(resetToken, values.password, values.confirmPassword);
      setResetToken(null);
      haptics.success();
      router.replace('/(auth)/login');
      // Give the navigation a beat before the toast renders on the login screen.
      setTimeout(() => {}, 0);
    } catch (error) {
      haptics.error();
      const apiError = error instanceof ApiError ? error : null;
      if (apiError?.status === 401) {
        setFormError('This reset session expired. Please start again.');
      } else if (apiError?.fieldErrors && Object.keys(apiError.fieldErrors).length > 0) {
        setFormError(Object.values(apiError.fieldErrors)[0]);
      } else {
        setFormError(getErrorMessage(error, 'Could not update your password.'));
      }
    } finally {
      setSubmitting(false);
    }
  });

  const rules = [
    { label: '8+ characters', ok: password.length >= 8 },
    { label: 'Uppercase letter', ok: /[A-Z]/.test(password) },
    { label: 'Lowercase letter', ok: /[a-z]/.test(password) },
    { label: 'One number', ok: /\d/.test(password) },
    { label: 'Special character', ok: /[^A-Za-z0-9]/.test(password) },
  ];

  return (
    <AuthShell
      title="Set a new password"
      description="Choose a password you haven’t used before. All existing sessions are signed out."
      onBack={() => router.back()}
    >
      {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}

      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="New password"
            icon="lock-closed-outline"
            placeholder="Enter a new password"
            secureTextEntry
            autoComplete="new-password"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.password?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="confirmPassword"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label="Confirm new password"
            icon="lock-closed-outline"
            placeholder="Repeat the new password"
            secureTextEntry
            autoComplete="new-password"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.confirmPassword?.message}
            onSubmitEditing={() => onSubmit()}
          />
        )}
      />

      <View style={styles.rules}>
        {rules.map((rule) => (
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

      <Button
        title="Update password"
        size="lg"
        loading={submitting}
        onPress={() => onSubmit()}
      />
      <Text style={[styles.note, { color: theme.colors.textTertiary }]}>
        For security, every device signed in to your account will be logged out.
      </Text>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  rules: { gap: 6 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ruleText: { ...typography.caption, fontSize: 13 },
  note: { ...typography.caption, textAlign: 'center', marginTop: -spacing.sm },
});
