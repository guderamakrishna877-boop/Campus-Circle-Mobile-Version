import { router } from 'expo-router';
import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/Button';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import { useHaptics } from '@/hooks/useHaptics';

interface AuthShellProps {
  step?: number;
  totalSteps?: number;
  title: string;
  description?: string;
  onBack?: () => void;
  children: React.ReactNode;
  scroll?: boolean;
  footer?: React.ReactNode;
}

/** Consistent registration/reset layout: progress, heading, content, actions. */
export function AuthShell({
  step,
  totalSteps = 4,
  title,
  description,
  onBack,
  children,
  scroll = true,
  footer,
}: AuthShellProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <IconButton
          name="chevron-back"
          variant="soft"
          accessibilityLabel="Go back"
          onPress={() => {
            haptics.tap();
            if (onBack) onBack();
            else if (router.canGoBack()) router.back();
          }}
        />
        {step ? (
          <View style={styles.steps} accessibilityLabel={`Step ${step} of ${totalSteps}`}>
            {Array.from({ length: totalSteps }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.stepDot,
                  {
                    backgroundColor:
                      i < step ? theme.colors.primary : theme.colors.surfaceSunken,
                    width: i === step - 1 ? 22 : 8,
                  },
                ]}
              />
            ))}
          </View>
        ) : (
          <View />
        )}
        <View style={styles.topSpacer} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={12}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + spacing.xxl }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={scroll}
        >
          <Text style={[styles.heading, { color: theme.colors.text }]}>{title}</Text>
          {description ? (
            <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
              {description}
            </Text>
          ) : null}
          <View style={styles.content}>{children}</View>
          {footer}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Labeled icon tile used across auth steps. */
export function AuthStepIcon({ name, tone = 'primary' }: { name: IconName; tone?: 'primary' | 'success' }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.stepIcon,
        { backgroundColor: tone === 'success' ? theme.colors.successSoft : theme.colors.primarySoft },
      ]}
    >
      <Icon
        name={name}
        size={26}
        color={tone === 'success' ? theme.colors.success : theme.colors.primary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.sm,
  },
  steps: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  stepDot: { height: 8, borderRadius: 4 },
  topSpacer: { width: 40 },
  scroll: {
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.md,
  },
  heading: { ...typography.title },
  title: { ...typography.title },
  description: { ...typography.body, fontSize: 15.5, marginTop: spacing.sm },
  content: { marginTop: spacing.xxl, gap: spacing.lg },
  stepIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
