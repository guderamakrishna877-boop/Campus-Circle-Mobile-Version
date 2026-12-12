import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import * as endpoints from '@/api/endpoints';
import { ApiError, getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { InlineBanner } from '@/components/ui/States';
import { AuthShell } from '@/features/auth/AuthShell';
import { useRegistration } from '@/features/auth/RegistrationProvider';
import { useHaptics } from '@/hooks/useHaptics';
import { OTP_LENGTH, otpSchema } from '@/validation/schemas';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

/** Step 2 — 6-digit OTP verification with resend cooldown. */
export default function VerifyOtp() {
  const theme = useTheme();
  const haptics = useHaptics();
  const { phone, resendAfterSeconds, setResendAfter, setVerified, hasValidToken } =
    useRegistration();

  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(resendAfterSeconds);
  const [justResent, setJustResent] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Registration already verified? Skip straight to account setup.
  useEffect(() => {
    if (hasValidToken) router.replace('/(auth)/account-setup');
  }, [hasValidToken]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft]);

  const onChangeCode = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, OTP_LENGTH);
    setCode(digits);
    if (fieldError) setFieldError('');
    if (formError) setFormError('');
    if (digits.length === OTP_LENGTH) void verify(digits);
  };

  const verify = async (digits?: string) => {
    const candidate = digits ?? code;
    const parsed = otpSchema.safeParse(candidate);
    if (!parsed.success) {
      setFieldError('Enter the 6-digit code');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const result = await endpoints.verifyRegistrationOtp(phone, candidate);
      setVerified(phone, result.registration_token, result.expires_in);
      haptics.success();
      router.push('/(auth)/account-setup');
    } catch (error) {
      haptics.error();
      const apiError = error instanceof ApiError ? error : null;
      if (apiError?.code && ['otp_invalid', 'otp_expired', 'otp_locked'].includes(apiError.code)) {
        // Server messages are specific (incorrect / expired / locked) — show them.
        setFormError(apiError.message);
        setCode('');
      } else if (apiError?.isRateLimited && apiError.retryAfterSeconds) {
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
    setFieldError('');
    try {
      const result = await endpoints.sendRegistrationOtp(phone);
      setResendAfter(result.resend_after_seconds);
      setSecondsLeft(result.resend_after_seconds);
      setJustResent(true);
      setCode('');
      haptics.tap();
    } catch (error) {
      const apiError = error instanceof ApiError ? error : null;
      if (apiError?.retryAfterSeconds) {
        setSecondsLeft(apiError.retryAfterSeconds);
        setFormError(getErrorMessage(error));
      } else {
        setFormError(getErrorMessage(error, 'Could not resend the code.'));
      }
    }
  };

  const cells = useMemo(
    () => Array.from({ length: OTP_LENGTH }, (_, i) => code[i] ?? ''),
    [code],
  );

  return (
    <AuthShell
      step={2}
      title="Enter verification code"
      description={`We sent a 6-digit code to ${phone || 'your mobile number'}.`}
      onBack={() => router.replace('/(auth)/signup')}
    >
      {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}
      {justResent && !formError ? (
        <InlineBanner message="A new code is on its way." tone="success" onDismiss={() => setJustResent(false)} />
      ) : null}

      {/* Hidden input drives the visible cell UI (native paste + SMS hints). */}
      <View>
        <TextInput
          ref={inputRef}
          value={code}
          onChangeText={onChangeCode}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={OTP_LENGTH}
          autoFocus
          caretHidden
          style={styles.hiddenInput}
          accessibilityLabel="6-digit verification code"
        />
        <Pressable style={styles.cells} onPress={() => inputRef.current?.focus()}>
          {cells.map((digit, i) => {
            const focused = i === code.length;
            return (
              <View
                key={i}
                style={[
                  styles.cell,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: fieldError
                      ? theme.colors.danger
                      : focused || digit
                        ? theme.colors.primary
                        : theme.colors.border,
                    borderWidth: focused || digit || fieldError ? 1.6 : 1,
                  },
                ]}
              >
                <Text style={[styles.cellText, { color: theme.colors.text }]}>{digit}</Text>
              </View>
            );
          })}
        </Pressable>
        {fieldError ? (
          <Text style={[styles.error, { color: theme.colors.danger }]}>{fieldError}</Text>
        ) : null}
      </View>

      <Button
        title="Verify"
        size="lg"
        loading={submitting}
        disabled={code.length !== OTP_LENGTH}
        onPress={() => verify()}
      />

      <View style={styles.resendRow}>
        {secondsLeft > 0 ? (
          <Text style={[styles.resendMuted, { color: theme.colors.textTertiary }]}>
            Resend code in {secondsLeft}s
          </Text>
        ) : (
          <Pressable onPress={() => resend()} accessibilityRole="button" hitSlop={8}>
            <Text style={[styles.resendLink, { color: theme.colors.primary }]}>
              Resend code
            </Text>
          </Pressable>
        )}
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  hiddenInput: {
    position: 'absolute',
    opacity: 0.01,
    width: '100%',
    height: 60,
  },
  cells: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  cell: {
    flex: 1,
    height: 60,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellText: { ...typography.title, fontSize: 24 },
  error: { ...typography.caption, marginTop: spacing.sm, marginLeft: 4 },
  resendRow: { alignItems: 'center', paddingVertical: spacing.sm },
  resendMuted: { ...typography.label },
  resendLink: { ...typography.label, fontWeight: '700' },
});
