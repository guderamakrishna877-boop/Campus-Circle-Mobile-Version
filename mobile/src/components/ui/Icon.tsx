/**
 * Cross-platform icon wrapper over Ionicons (bundled with Expo — works on
 * Android and iOS with a single glyph set).
 */
import { Ionicons } from '@expo/vector-icons';
import React from 'react';

import { useTheme } from '@/theme';

export type IconName = keyof typeof Ionicons.glyphMap;

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  /** Defaults to the current theme's secondary text color. */
  tone?: 'default' | 'primary' | 'muted' | 'danger' | 'success' | 'warning' | 'inverse';
}

export function Icon({ name, size = 22, color, tone = 'default' }: IconProps) {
  const theme = useTheme();
  const palette = {
    default: theme.colors.text,
    primary: theme.colors.primary,
    muted: theme.colors.textTertiary,
    danger: theme.colors.danger,
    success: theme.colors.success,
    warning: theme.colors.warning,
    inverse: theme.colors.textInverse,
  } as const;
  return <Ionicons name={name} size={size} color={color ?? palette[tone]} />;
}

export { Ionicons };
