import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { Icon, IconName } from './Icon';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import { initials as toInitials } from '@/utils/formatters';
import { mediaUrl } from '@/api/media';

interface AvatarProps {
  uri?: string | null;
  name?: string | null;
  size?: number;
  verified?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Circular avatar with initials fallback and optional verified badge. */
export function Avatar({ uri, name, size = 44, verified = false, style }: AvatarProps) {
  const theme = useTheme();
  const resolved = mediaUrl(uri);
  const fontSize = Math.max(12, Math.round(size * 0.36));

  return (
    <View style={[{ width: size, height: size }, style]}>
      {resolved ? (
        <Image
          source={{ uri: resolved }}
          style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]}
          contentFit="cover"
          transition={150}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View
          style={[
            styles.fallback,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: theme.colors.primarySoft,
            },
          ]}
        >
          <Text style={[styles.initials, { color: theme.colors.primaryText, fontSize }]}>
            {toInitials(name)}
          </Text>
        </View>
      )}
      {verified ? (
        <View
          style={[
            styles.badge,
            {
              backgroundColor: theme.colors.primary,
              width: Math.max(14, size * 0.34),
              height: Math.max(14, size * 0.34),
              borderRadius: Math.max(14, size * 0.34) / 2,
            },
          ]}
        >
          <Icon name="checkmark" size={Math.max(9, size * 0.2)} color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );
}

/** Small status pill. */
export function Badge({
  label,
  tone = 'neutral',
  icon,
  style,
}: {
  label: string;
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const tones = {
    neutral: { bg: theme.colors.surfaceSunken, fg: theme.colors.textSecondary },
    primary: { bg: theme.colors.primarySoft, fg: theme.colors.primaryText },
    success: { bg: theme.colors.successSoft, fg: theme.colors.success },
    warning: { bg: theme.colors.warningSoft, fg: theme.colors.warning },
    danger: { bg: theme.colors.dangerSoft, fg: theme.colors.danger },
    info: { bg: theme.colors.infoSoft, fg: theme.colors.info },
  } as const;
  const t = tones[tone];

  return (
    <View style={[styles.pill, { backgroundColor: t.bg }, style]}>
      {icon ? <Icon name={icon} size={12} color={t.fg} /> : null}
      <Text style={[styles.pillText, { color: t.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Selectable chip (filters, categories). */
export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  count,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  count?: number;
}) {
  const theme = useTheme();
  const content = (
    <>
      {icon ? (
        <Icon name={icon} size={15} color={selected ? '#FFFFFF' : theme.colors.textSecondary} />
      ) : null}
      <Text
        style={[
          styles.chipText,
          { color: selected ? '#FFFFFF' : theme.colors.text },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {count !== undefined ? (
        <Text
          style={[
            styles.chipCount,
            { color: selected ? 'rgba(255,255,255,0.85)' : theme.colors.textTertiary },
          ]}
        >
          {count}
        </Text>
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View
        style={[
          styles.chip,
          {
            backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
            borderColor: selected ? theme.colors.primary : theme.colors.border,
          },
        ]}
      >
        {content}
      </View>
    );
  }

  return (
    <PressableChip
      label={label}
      selected={selected}
      onPress={onPress}
      icon={icon}
      count={count}
    />
  );
}

// Separate pressable to keep styles stable across state changes
function PressableChip({
  label,
  selected,
  onPress,
  icon,
  count,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
  count?: number;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon ? (
        <Icon name={icon} size={15} color={selected ? '#FFFFFF' : theme.colors.textSecondary} />
      ) : null}
      <Text style={[styles.chipText, { color: selected ? '#FFFFFF' : theme.colors.text }]}>
        {label}
      </Text>
      {count !== undefined ? (
        <Text
          style={[
            styles.chipCount,
            { color: selected ? 'rgba(255,255,255,0.85)' : theme.colors.textTertiary },
          ]}
        >
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  image: { backgroundColor: '#EDEFF5' },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  initials: { ...typography.label, fontWeight: '800' },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  pillText: { ...typography.micro, fontWeight: '700' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 36,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipText: { ...typography.label },
  chipCount: { ...typography.micro },
});
