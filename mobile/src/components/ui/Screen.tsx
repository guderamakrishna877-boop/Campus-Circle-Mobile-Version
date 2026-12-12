import { router } from 'expo-router';
import React from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from './Icon';
import { IconButton } from './Button';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import { useHaptics } from '@/hooks/useHaptics';

interface ScreenProps {
  children: React.ReactNode;
  /** Renders a scrollable body with pull-to-refresh support. */
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  background?: 'default' | 'surface';
  paddingBottom?: number;
}

/** Base screen container: themed background + safe-area handling. */
export function Screen({
  children,
  scroll = false,
  refreshing,
  onRefresh,
  edges = ['top', 'left', 'right'],
  style,
  contentStyle,
  background = 'default',
  paddingBottom = spacing.xxl,
}: ScreenProps) {
  const theme = useTheme();
  const bg = background === 'surface' ? theme.colors.surface : theme.colors.background;

  if (scroll) {
    return (
      <SafeAreaView edges={edges} style={[styles.safe, { backgroundColor: bg }, style]}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, { paddingBottom }, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={Boolean(refreshing)}
                onRefresh={onRefresh}
                tintColor={theme.colors.primary}
                colors={[theme.colors.primary]}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={edges} style={[styles.safe, { backgroundColor: bg }, style]}>
      <View style={[styles.flex, contentStyle]}>{children}</View>
    </SafeAreaView>
  );
}

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  right?: React.ReactNode;
  /** Large centered-less header used on tab roots. */
  large?: boolean;
  children?: React.ReactNode;
  bordered?: boolean;
}

/** Standard in-app header with back affordance. */
export function AppHeader({
  title,
  subtitle,
  showBack = true,
  onBack,
  right,
  large = false,
  children,
  bordered = false,
}: AppHeaderProps) {
  const theme = useTheme();
  const haptics = useHaptics();

  return (
    <View
      style={[
        styles.header,
        {
          borderBottomWidth: bordered ? StyleSheet.hairlineWidth : 0,
          borderBottomColor: theme.colors.border,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.headerSide}>
          {showBack ? (
            <IconButton
              name="chevron-back"
              variant="soft"
              onPress={() => {
                haptics.tap();
                if (onBack) onBack();
                else if (router.canGoBack()) router.back();
              }}
              accessibilityLabel="Go back"
            />
          ) : null}
        </View>
        <View style={styles.headerTitle}>
          {!large && title ? (
            <Text style={[styles.headerTitleText, { color: theme.colors.text }]} numberOfLines={1}>
              {title}
            </Text>
          ) : null}
        </View>
        <View style={[styles.headerSide, styles.headerSideRight]}>{right}</View>
      </View>
      {large && title ? (
        <View style={styles.largeTitleWrap}>
          <Text style={[styles.largeTitle, { color: theme.colors.text }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.largeSubtitle, { color: theme.colors.textSecondary }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      ) : null}
      {subtitle && !large ? (
        <Text style={[styles.headerSubtitle, { color: theme.colors.textSecondary }]} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

/** Section heading used across dashboard / profile screens. */
export function SectionTitle({
  title,
  actionLabel,
  onAction,
  style,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.sectionRow, style]}>
      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          accessibilityRole="button"
          style={styles.sectionAction}
        >
          <Text style={[styles.sectionActionText, { color: theme.colors.primary }]}>
            {actionLabel}
          </Text>
          <Icon name="chevron-forward" size={15} color={theme.colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Rounded surface used for cards, rows and grouped content. */
export function Card({
  children,
  style,
  padded = true,
  onPress,
  elevated = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  onPress?: () => void;
  elevated?: boolean;
}) {
  const theme = useTheme();
  const base: ViewStyle = {
    backgroundColor: theme.colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
    padding: padded ? spacing.lg : 0,
    ...(elevated
      ? {
          shadowColor: '#12141C',
          shadowOpacity: theme.colors.background === '#F5F6FA' ? 0.08 : 0,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 6 },
          elevation: 4,
        }
      : {}),
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [base, style, pressed ? { opacity: 0.85 } : null]}
        accessibilityRole="button"
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[base, style]}>{children}</View>;
}

/** Hairline divider. */
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View
      style={[
        { height: StyleSheet.hairlineWidth, backgroundColor: theme.colors.border },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
  header: {
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.sm,
    paddingTop: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: spacing.sm,
  },
  headerSide: { width: 92, justifyContent: 'center' },
  headerSideRight: { alignItems: 'flex-end', flexDirection: 'row', justifyContent: 'flex-end' },
  headerTitle: { flex: 1, alignItems: 'center' },
  headerTitleText: { ...typography.h3, textAlign: 'center' },
  headerSubtitle: { ...typography.caption, textAlign: 'center', marginTop: 2 },
  largeTitleWrap: { paddingTop: spacing.md, paddingBottom: spacing.xs, gap: 2 },
  largeTitle: { ...typography.title },
  largeSubtitle: { ...typography.body },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionTitle: { ...typography.h2 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sectionActionText: { ...typography.label },
});
