import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import * as endpoints from '@/api/endpoints';
import { ApiError, getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { InlineBanner } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { AuthShell } from '@/features/auth/AuthShell';
import { useHaptics } from '@/hooks/useHaptics';
import { isValidIndianPhone, normalizeIndianPhone } from '@/validation/schemas';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

/** Password reset step 1 — request an OTP for the mobile number. */
export default function ForgotPassword() {
  const theme = useTheme();
  const haptics = useHaptics();
  const [phone, setPhone] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setFormError('');
    if (!isValidIndianPhone(phone)) {
      setFieldError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setFieldError('');
    setSubmitting(true);
    try {
      const normalized = normalizeIndianPhone(phone)!;
      // The backend always returns the same generic message (no enumeration).
      await endpoints.sendPasswordResetOtp(normalized);
      haptics.tap();
      router.push({ pathname: '/(auth)/forgot-password-otp', params: { phone: normalized } });
    } catch (error) {
      const apiError = error instanceof ApiError ? error : null;
      if (apiError?.retryAfterSeconds) {
        router.push({
          pathname: '/(auth)/forgot-password-otp',
          params: { phone: normalizeIndianPhone(phone) ?? phone, wait: String(apiError.retryAfterSeconds) },
        });
        return;
      }
      setFormError(getErrorMessage(error, 'Could not send the code. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      description="Enter the mobile number registered with your account. We’ll send you a verification code."
      onBack={() => router.replace('/(auth)/login')}
    >
      {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}
      <TextField
        label="Mobile number"
        icon="call-outline"
        placeholder="98765 43210"
        keyboardType="phone-pad"
        autoComplete="tel"
        autoFocus
        maxLength={16}
        value={phone}
        onChangeText={(v) => {
          setPhone(v);
          if (fieldError) setFieldError('');
        }}
        error={fieldError || undefined}
      />
      <Button
        title="Send verification code"
        size="lg"
        loading={submitting}
        iconAfter="arrow-forward"
        onPress={() => submit()}
      />
      <Text style={[styles.hint, { color: theme.colors.textTertiary }]}>
        For your security, the same message is shown whether or not the number is registered.
      </Text>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  hint: { ...typography.caption, textAlign: 'center', marginTop: -spacing.sm },
});
