import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import * as endpoints from '@/api/endpoints';
import { ApiError, getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { InlineBanner } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { AuthShell } from '@/features/auth/AuthShell';
import { useRegistration } from '@/features/auth/RegistrationProvider';
import { useHaptics } from '@/hooks/useHaptics';
import { isValidIndianPhone, normalizeIndianPhone } from '@/validation/schemas';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

/** Step 1 — mobile number → registration OTP. */
export default function Signup() {
  const theme = useTheme();
  const haptics = useHaptics();
  const { phone: savedPhone, setPhone, setResendAfter } = useRegistration();

  const [phone, setLocalPhone] = useState(savedPhone);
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
      const result = await endpoints.sendRegistrationOtp(normalized);
      setPhone(normalized);
      setResendAfter(result.resend_after_seconds);
      haptics.success();
      router.push('/(auth)/verify-otp');
    } catch (error) {
      const apiError = error instanceof ApiError ? error : null;
      // Cooldown / hourly limit: go to the OTP screen anyway — it shows the
      // countdown and lets the user continue when the window opens (web parity).
      if (
        (apiError?.code === 'otp_cooldown' || apiError?.code === 'otp_hourly_limit') &&
        apiError.retryAfterSeconds
      ) {
        setPhone(normalizeIndianPhone(phone) ?? phone);
        setResendAfter(apiError.retryAfterSeconds);
        router.push('/(auth)/verify-otp');
        return;
      }
      setFormError(getErrorMessage(error, 'Could not send the verification code. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      step={1}
      title="Let’s get you started"
      description="Enter your mobile number to create your Campus Circle account."
      onBack={() => router.replace('/(auth)/welcome')}
    >
      {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}
      <TextField
        label="Mobile number"
        icon="call-outline"
        placeholder="98765 43210"
        keyboardType="phone-pad"
        autoFocus
        autoComplete="tel"
        maxLength={16}
        value={phone}
        onChangeText={(v) => {
          setLocalPhone(v);
          if (fieldError) setFieldError('');
        }}
        error={fieldError || undefined}
        hint="We’ll text you a 6-digit verification code"
      />
      <Button
        title="Send verification code"
        size="lg"
        loading={submitting}
        iconAfter="arrow-forward"
        onPress={() => submit()}
      />
      <View style={styles.loginRow}>
        <Text style={[styles.loginText, { color: theme.colors.textSecondary }]}>
          Already have an account?{' '}
        </Text>
        <Text
          onPress={() => router.replace('/(auth)/login')}
          style={[styles.loginLink, { color: theme.colors.primary }]}
          accessibilityRole="link"
        >
          Log in
        </Text>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: spacing.sm,
  },
  loginText: { ...typography.body },
  loginLink: { ...typography.bodyStrong, fontWeight: '700' },
});
