import React, { useEffect, useMemo } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { Button, IconButton } from './Button';
import { Icon, IconName } from './Icon';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

/** Animated pulsing skeleton block. */
export function Skeleton({
  width,
  height = 16,
  radius = 8,
  style,
}: {
  width?: number | string;
  height?: number;
  radius?: number;
  style?: object;
}) {
  const theme = useTheme();
  const pulse = useMemo(() => new Animated.Value(0.4), []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      accessibilityLabel="Loading"
      style={[
        {
          width: width ?? '100%',
          height,
          borderRadius: radius,
          backgroundColor: theme.colors.skeleton,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
}

/** Standard loading state for full screens. */
export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.center}>
      <Animated.View
        style={[styles.ring, { borderColor: theme.colors.border, borderTopColor: theme.colors.primary }]}
      />
      <Text style={[styles.centerText, { color: theme.colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

/** Friendly empty state with icon + copy + optional action. */
export function EmptyState({
  icon = 'sparkles-outline',
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.center}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.colors.primarySoft }]}>
        <Icon name={icon} size={30} color={theme.colors.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>{title}</Text>
      {message ? (
        <Text style={[styles.centerText, { color: theme.colors.textSecondary }]}>{message}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button
          title={actionLabel}
          onPress={onAction}
          fullWidth={false}
          style={{ marginTop: spacing.lg, paddingHorizontal: spacing.xxl }}
        />
      ) : null}
    </View>
  );
}

/** Error state with retry — never swallow API failures. */
export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  icon = 'cloud-offline-outline',
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  icon?: IconName;
}) {
  const theme = useTheme();
  return (
    <View style={styles.center}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.colors.dangerSoft }]}>
        <Icon name={icon} size={30} color={theme.colors.danger} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>{title}</Text>
      {message ? (
        <Text style={[styles.centerText, { color: theme.colors.textSecondary }]}>{message}</Text>
      ) : null}
      {onRetry ? (
        <Button
          title="Try again"
          icon="refresh"
          onPress={onRetry}
          fullWidth={false}
          style={{ marginTop: spacing.lg, paddingHorizontal: spacing.xxl }}
        />
      ) : null}
    </View>
  );
}

/** Compact inline banner (form-level errors etc). */
export function InlineBanner({
  message,
  tone = 'danger',
  onDismiss,
}: {
  message: string;
  tone?: 'danger' | 'warning' | 'info' | 'success';
  onDismiss?: () => void;
}) {
  const theme = useTheme();
  const tones = {
    danger: { bg: theme.colors.dangerSoft, fg: theme.colors.danger, icon: 'alert-circle' as IconName },
    warning: { bg: theme.colors.warningSoft, fg: theme.colors.warning, icon: 'warning' as IconName },
    info: { bg: theme.colors.infoSoft, fg: theme.colors.info, icon: 'information-circle' as IconName },
    success: { bg: theme.colors.successSoft, fg: theme.colors.success, icon: 'checkmark-circle' as IconName },
  };
  const t = tones[tone];

  return (
    <View style={[styles.banner, { backgroundColor: t.bg }]}>
      <Icon name={t.icon} size={18} color={t.fg} />
      <Text style={[styles.bannerText, { color: t.fg }]}>{message}</Text>
      {onDismiss ? (
        <IconButton
          name="close"
          size={16}
          color={t.fg}
          variant="plain"
          onPress={onDismiss}
          style={styles.bannerClose}
          accessibilityLabel="Dismiss"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.huge,
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  centerText: { ...typography.body, textAlign: 'center' },
  ring: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
    marginBottom: spacing.sm,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  emptyTitle: { ...typography.h2, textAlign: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 14,
  },
  bannerText: { ...typography.caption, flex: 1, fontSize: 13, lineHeight: 18 },
  bannerClose: { width: 28, height: 28 },
});
