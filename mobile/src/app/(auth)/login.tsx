import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, getErrorMessage } from '@/api/errors';
import * as endpoints from '@/api/endpoints';
import { InlineBanner } from '@/components/ui/States';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/feedback/Toast';
import { useAuth } from '@/features/auth/AuthProvider';
import { useHaptics } from '@/hooks/useHaptics';
import { loginSchema, normalizeIndianPhone } from '@/validation/schemas';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

interface LoginForm {
  phone: string;
  password: string;
}

export default function Login() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { showToast } = useToast();
  const { login, sessionExpired, clearSessionExpired } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: '', password: '' },
  });

  // Countdown for 429 rate-limit retry_after
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const t = setTimeout(() => setLockoutSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [lockoutSeconds]);

  useEffect(() => {
    if (sessionExpired) {
      showToast('Your session expired. Please sign in again.', 'info');
      clearSessionExpired();
    }
  }, [sessionExpired, clearSessionExpired, showToast]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setSubmitting(true);
    try {
      const phone = normalizeIndianPhone(values.phone);
      if (!phone) throw new ApiError({ status: null, message: 'Please enter a valid mobile number.' });
      const tokens = await endpoints.login(phone, values.password);
      await login(tokens.access_token);
      haptics.success();
      router.replace('/(tabs)');
    } catch (error) {
      haptics.error();
      const apiError = error instanceof ApiError ? error : null;
      if (apiError?.isRateLimited && apiError.retryAfterSeconds) {
        setLockoutSeconds(apiError.retryAfterSeconds);
        setFormError(`Too many attempts. Try again in ${apiError.retryAfterSeconds}s.`);
      } else if (apiError?.code === 'invalid_credentials') {
        setFormError('These login details don’t match our records. Please try again.');
      } else {
        setFormError(getErrorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Screen edges={['top', 'left', 'right']} background="default">
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xl }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.logo, { backgroundColor: theme.colors.primarySoft }]}>
            <Icon name="people" size={26} color={theme.colors.primary} />
          </View>
          <Text style={[styles.title, { color: theme.colors.text }]}>Welcome back</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Sign in to your campus circle
          </Text>

          {formError ? <InlineBanner message={formError} onDismiss={() => setFormError(null)} /> : null}

          <View style={styles.form}>
            <Controller
              control={control}
              name="phone"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextField
                  label="Mobile number"
                  icon="call-outline"
                  placeholder="98765 43210"
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  textContentType="telephoneNumber"
                  returnKeyType="next"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.phone?.message}
                  hint={!errors.phone ? 'Used during registration' : undefined}
                  maxLength={16}
                />
              )}
            />
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextField
                  label="Password"
                  icon="lock-closed-outline"
                  placeholder="Your password"
                  secureTextEntry
                  autoComplete="current-password"
                  textContentType="password"
                  returnKeyType="done"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.password?.message}
                  onSubmitEditing={() => onSubmit()}
                />
              )}
            />

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/(auth)/forgot-password')}
              style={styles.forgot}
            >
              <Text style={[styles.forgotText, { color: theme.colors.primary }]}>
                Forgot password?
              </Text>
            </Pressable>

            <Button
              title={lockoutSeconds > 0 ? `Try again in ${lockoutSeconds}s` : 'Log in'}
              size="lg"
              loading={submitting}
              disabled={lockoutSeconds > 0}
              onPress={() => onSubmit()}
            />
          </View>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: theme.colors.textSecondary }]}>
              New to Campus Circle?{' '}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace('/(auth)/signup')}
              hitSlop={8}
            >
              <Text style={[styles.footerLink, { color: theme.colors.primary }]}>
                Create an account
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.huge,
    gap: spacing.md,
  },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  title: { ...typography.display, fontSize: 30 },
  subtitle: { ...typography.body, fontSize: 16, marginBottom: spacing.sm },
  form: { gap: spacing.lg, marginTop: spacing.sm },
  forgot: { alignSelf: 'flex-end', paddingVertical: 2 },
  forgotText: { ...typography.label },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xxl,
    flexWrap: 'wrap',
  },
  footerText: { ...typography.body },
  footerLink: { ...typography.bodyStrong, fontWeight: '700' },
});
