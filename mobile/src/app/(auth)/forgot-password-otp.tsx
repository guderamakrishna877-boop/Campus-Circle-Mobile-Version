import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import * as endpoints from '@/api/endpoints';
import { ApiError, getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { InlineBanner } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { AuthShell } from '@/features/auth/AuthShell';
import { useHaptics } from '@/hooks/useHaptics';
import { setResetToken } from '@/api/session';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

/** Password reset step 2 — verify the OTP and receive a reset token. */
export default function ForgotPasswordOtp() {
  const theme = useTheme();
  const haptics = useHaptics();
  const { phone, wait } = useLocalSearchParams<{ phone?: string; wait?: string }>();

  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(Number(wait) || 0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  const onChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    setFieldError('');
    setFormError('');
    if (digits.length === 6) void verify(digits);
  };

  const verify = async (digits?: string) => {
    const candidate = digits ?? code;
    if (!/^\d{6}$/.test(candidate)) {
      setFieldError('Enter the 6-digit code');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const result = await endpoints.verifyPasswordResetOtp(String(phone ?? ''), candidate);
      // Reset token stays in memory only (never persisted).
      setResetToken(result.reset_token);
      haptics.success();
      router.push('/(auth)/new-password');
    } catch (error) {
      haptics.error();
      const apiError = error instanceof ApiError ? error : null;
      if (apiError?.code && ['otp_invalid', 'otp_expired', 'otp_locked'].includes(apiError.code)) {
        setFormError(apiError.message);
        setCode('');
      } else if (apiError?.retryAfterSeconds) {
        setSecondsLeft(apiError.retryAfterSeconds);
        setFormError('Too many attempts. Please wait a moment.');
      } else {
        setFormError(getErrorMessage(error, 'Verification failed. Please try again.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    setFormError('');
    try {
      await endpoints.sendPasswordResetOtp(String(phone ?? ''));
      setSecondsLeft(30);
      setCode('');
      haptics.tap();
    } catch (error) {
      const apiError = error instanceof ApiError ? error : null;
      if (apiError?.retryAfterSeconds) setSecondsLeft(apiError.retryAfterSeconds);
      setFormError(getErrorMessage(error, 'Could not resend the code.'));
    }
  };

  return (
    <AuthShell
      title="Enter the code"
      description={`We sent a 6-digit code to ${phone ?? 'your mobile number'}. It expires in 10 minutes.`}
      onBack={() => router.back()}
    >
      {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}

      <TextField
        label="Verification code"
        icon="keypad-outline"
        placeholder="123456"
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={6}
        autoFocus
        value={code}
        onChangeText={onChange}
        error={fieldError || undefined}
      />

      <Button
        title="Verify code"
        size="lg"
        loading={submitting}
        disabled={code.length !== 6}
        onPress={() => verify()}
      />

      <View style={styles.resendRow}>
        {secondsLeft > 0 ? (
          <Text style={[styles.muted, { color: theme.colors.textTertiary }]}>
            Resend code in {secondsLeft}s
          </Text>
        ) : (
          <Pressable onPress={() => resend()} hitSlop={8} accessibilityRole="button">
            <Text style={[styles.link, { color: theme.colors.primary }]}>Resend code</Text>
          </Pressable>
        )}
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  resendRow: { alignItems: 'center', paddingVertical: spacing.sm },
  muted: { ...typography.label },
  link: { ...typography.label, fontWeight: '700' },
});
