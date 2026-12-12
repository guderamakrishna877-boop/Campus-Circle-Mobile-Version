import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  Text,
  
  View,
  ViewStyle,
} from 'react-native';

import { Icon, IconName } from './Icon';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import { useHaptics } from '@/hooks/useHaptics';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  title: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  iconAfter?: IconName;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Subtle scale + haptic press feedback (default true). */
  haptic?: boolean;
}

export function Button({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  iconAfter,
  fullWidth = true,
  style,
  haptic = true,
  onPress,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const haptics = useHaptics();
  const isDisabled = disabled || loading;

  const heights: Record<Size, number> = { sm: 38, md: 48, lg: 54 };
  const fontSizes: Record<Size, number> = { sm: 14, md: 15, lg: 16 };
  const iconSizes: Record<Size, number> = { sm: 16, md: 18, lg: 19 };

  const schemes: Record<Variant, { bg: string; bgPressed: string; fg: string; border?: string }> = {
    primary: { bg: theme.colors.primary, bgPressed: theme.colors.primaryPressed, fg: '#FFFFFF' },
    secondary: {
      bg: theme.colors.primarySoft,
      bgPressed: theme.colors.surfaceSunken,
      fg: theme.colors.primaryText,
    },
    ghost: {
      bg: 'transparent',
      bgPressed: theme.colors.surfaceSunken,
      fg: theme.colors.textSecondary,
      border: theme.colors.border,
    },
    danger: { bg: theme.colors.danger, bgPressed: theme.colors.dangerPressed, fg: '#FFFFFF' },
    accent: { bg: theme.colors.accent, bgPressed: '#D97706', fg: '#1F1300' },
  };
  const scheme = schemes[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={(e) => {
        if (haptic) haptics.tap();
        onPress?.(e);
      }}
      style={({ pressed }) => [
        styles.base,
        {
          height: heights[size],
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.xl,
          borderRadius: radius.md,
          backgroundColor: pressed ? scheme.bgPressed : scheme.bg,
          borderColor: scheme.border ?? 'transparent',
          borderWidth: scheme.border ? StyleSheet.hairlineWidth : 0,
          opacity: isDisabled ? 0.55 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        pressed && !isDisabled ? styles.pressed : null,
        style,
      ]}
      {...rest}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={scheme.fg} size="small" />
        ) : (
          <>
            {icon ? <Icon name={icon} size={iconSizes[size]} color={scheme.fg} /> : null}
            <Text
              style={[
                styles.label,
                { color: scheme.fg, fontSize: fontSizes[size] },
                icon ? null : null,
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>
            {iconAfter ? <Icon name={iconAfter} size={iconSizes[size]} color={scheme.fg} /> : null}
          </>
        )}
      </View>
    </Pressable>
  );
}

interface IconButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  name: IconName;
  size?: number;
  tone?: 'default' | 'primary' | 'muted' | 'danger' | 'success' | 'warning' | 'inverse';
  variant?: 'plain' | 'soft' | 'outline';
  color?: string;
  backgroundColor?: string;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  name,
  size = 20,
  tone = 'default',
  variant = 'plain',
  color,
  backgroundColor,
  style,
  onPress,
  ...rest
}: IconButtonProps) {
  const theme = useTheme();
  const haptics = useHaptics();
  const resolvedColor =
    color ??
    (tone === 'primary'
      ? theme.colors.primary
      : tone === 'muted'
        ? theme.colors.textTertiary
        : tone === 'danger'
          ? theme.colors.danger
          : tone === 'success'
            ? theme.colors.success
            : tone === 'warning'
              ? theme.colors.warning
              : tone === 'inverse'
                ? theme.colors.textInverse
                : theme.colors.text);

  const bg =
    backgroundColor ??
    (variant === 'soft' ? theme.colors.surfaceSunken : 'transparent');

  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      onPress={(e) => {
        haptics.tap();
        onPress?.(e);
      }}
      style={({ pressed }) => [
        styles.iconButton,
        {
          backgroundColor: bg,
          borderRadius: radius.pill,
          opacity: pressed ? 0.65 : 1,
          borderWidth: variant === 'outline' ? StyleSheet.hairlineWidth : 0,
          borderColor: theme.colors.border,
        },
        style,
      ]}
      {...rest}
    >
      <Icon name={name} size={size} color={resolvedColor} />
    </Pressable>
  );
}

/** Full-width primary CTA with loading + disabled states. */
export function PrimaryButton(props: Omit<ButtonProps, 'variant'>) {
  return <Button {...props} variant="primary" />;
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pressed: {
    transform: [{ scale: 0.985 }],
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  label: {
    ...typography.bodyStrong,
    fontWeight: '700',
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
