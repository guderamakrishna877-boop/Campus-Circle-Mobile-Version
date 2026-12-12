import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';

import * as endpoints from '@/api/endpoints';
import { ApiError, getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { AppHeader } from '@/components/ui/Screen';
import { InlineBanner } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/feedback/Toast';
import { useAuth } from '@/features/auth/AuthProvider';
import { emailSchema, otpSchema } from '@/validation/schemas';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

const emailStepSchema = z.object({ email: emailSchema });
const codeStepSchema = z.object({ code: otpSchema });

type EmailValues = z.infer<typeof emailStepSchema>;
type CodeValues = z.infer<typeof codeStepSchema>;

const DEFAULT_RESEND_SECONDS = 30;

/**
 * Add / verify college email — mirrors web Settings → Account →
 * "college email OTP" dialog (send-otp → verify-otp → UserMe update).
 */
export function CollegeEmailScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { user, setUser } = useAuth();

  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  // One-second countdown, driven by state (self-cleaning, no refs).
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const emailForm = useForm<EmailValues>({
    resolver: zodResolver(emailStepSchema),
    defaultValues: { email: user?.email ?? '' },
    mode: 'onTouched',
  });

  const codeForm = useForm<CodeValues>({
    resolver: zodResolver(codeStepSchema),
    defaultValues: { code: '' },
    mode: 'onTouched',
  });

  const startCooldown = (seconds: number) => setCooldown(seconds);

  const sendCode = emailForm.handleSubmit(async (values) => {
    setFormError('');
    setBusy(true);
    try {
      const result = await endpoints.sendCollegeEmailOtp(values.email);
      setEmail(values.email);
      setStep('code');
      startCooldown(result.resend_after_seconds ?? DEFAULT_RESEND_SECONDS);
      showToast(result.message || 'Verification code sent.', 'success');
    } catch (error) {
      setFormError(
        getErrorMessage(error, 'Could not send the code. Check the email address and try again.'),
      );
    } finally {
      setBusy(false);
    }
  });

  const resend = async () => {
    if (cooldown > 0 || !email) return;
    setBusy(true);
    setFormError('');
    try {
      const result = await endpoints.sendCollegeEmailOtp(email);
      startCooldown(result.resend_after_seconds ?? DEFAULT_RESEND_SECONDS);
      showToast(result.message || 'Verification code sent.', 'success');
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const verify = codeForm.handleSubmit(async (values) => {
    setFormError('');
    setBusy(true);
    try {
      const updated = await endpoints.verifyCollegeEmailOtp(email, values.code);
      setUser(updated);
      showToast('College email verified and linked.', 'success');
      router.back();
    } catch (error) {
      const message = getErrorMessage(error, 'That code didn’t work.');
      if (error instanceof ApiError && error.code === 'otp_invalid') {
        codeForm.setError('code', { message });
      } else {
        setFormError(message);
      }
    } finally {
      setBusy(false);
    }
  });

  const verified = user?.college_email_verified && step === 'email';

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.xs, paddingBottom: insets.bottom + spacing.huge },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <AppHeader
        title="College email"
        subtitle="Used for announcements and account recovery — never shared with students"
      />

      <View
        style={[
          styles.status,
          {
            backgroundColor: user?.college_email_verified ? theme.colors.successSoft : theme.colors.surface,
            borderColor: user?.college_email_verified ? theme.colors.success : theme.colors.border,
          },
        ]}
      >
        <Icon
          name={user?.college_email_verified ? 'checkmark-circle' : 'mail-outline'}
          size={20}
          color={user?.college_email_verified ? theme.colors.success : theme.colors.primary}
        />
        <View style={styles.flex}>
          <Text style={[styles.statusTitle, { color: theme.colors.text }]}>
            {verified ? 'Verified ✓' : user?.email ? user.email : 'No email linked yet'}
          </Text>
          <Text style={[styles.statusBody, { color: theme.colors.textSecondary }]}>
            {user?.college_email_verified
              ? 'Your college email is confirmed on this account.'
              : step === 'code'
                ? `We sent a 6-digit code to ${email}`
                : 'Enter your college email and confirm the code we send you.'}
          </Text>
        </View>
      </View>

      {formError ? <InlineBanner message={formError} onDismiss={() => setFormError('')} /> : null}

      {step === 'email' ? (
        <View style={{ gap: spacing.lg }}>
          <Controller
            control={emailForm.control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                label="College email"
                icon="mail-outline"
                placeholder="you@college.edu"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={emailForm.formState.errors.email?.message}
              />
            )}
          />
          <Button
            title="Send verification code"
            icon="paper-plane-outline"
            size="lg"
            loading={busy}
            onPress={() => void sendCode()}
          />
        </View>
      ) : (
        <View style={{ gap: spacing.lg }}>
          <Controller
            control={codeForm.control}
            name="code"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextField
                label="Verification code"
                icon="keypad-outline"
                placeholder="6-digit code"
                keyboardType="number-pad"
                maxLength={6}
                value={value}
                onChangeText={(v) => onChange(v.replace(/\D/g, ''))}
                onBlur={onBlur}
                error={codeForm.formState.errors.code?.message}
              />
            )}
          />
          <Button
            title="Verify email"
            icon="checkmark-circle-outline"
            size="lg"
            loading={busy}
            onPress={() => void verify()}
          />
          <View style={styles.resendRow}>
            <Text style={[styles.resendHint, { color: theme.colors.textTertiary }]}>
              Didn’t get it? Check spam, or
            </Text>
            <Button
              title={cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              variant="ghost"
              size="sm"
              fullWidth={false}
              disabled={cooldown > 0 || busy}
              onPress={() => void resend()}
            />
          </View>
          <Button
            title="Use a different email"
            variant="ghost"
            icon="arrow-back"
            onPress={() => {
              setStep('email');
              setFormError('');
              codeForm.reset({ code: '' });
            }}
          />
        </View>
      )}

      <Text style={[styles.note, { color: theme.colors.textTertiary }]}>
        We only use this address for account recovery, verification notices, and important
        platform updates. Other students never see it.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.gutter, gap: spacing.lg },
  status: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  statusTitle: { ...typography.bodyStrong, fontWeight: '700' },
  statusBody: { ...typography.caption, fontSize: 12.5, marginTop: 2 },
  resendRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  resendHint: { ...typography.caption, fontSize: 12.5 },
  note: { ...typography.micro, fontWeight: '500', textAlign: 'center', lineHeight: 16 },
});
