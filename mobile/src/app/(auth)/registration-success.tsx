import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Screen } from '@/components/ui/Screen';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

/** Success screen after account creation. */
export default function RegistrationSuccess() {
  const theme = useTheme();
  const { status } = useLocalSearchParams<{ status?: string }>();
  const pending = status === 'PENDING';

  return (
    <Screen edges={['top', 'left', 'right']}>
      <View style={styles.root}>
        <View style={[styles.iconWrap, { backgroundColor: theme.colors.successSoft }]}>
          <Icon name="checkmark-circle" size={44} color={theme.colors.success} />
        </View>
        <Text style={[styles.title, { color: theme.colors.text }]}>
          Welcome to Campus Circle!
        </Text>
        <Text style={[styles.copy, { color: theme.colors.textSecondary }]}>
          {pending
            ? 'Your account is created and your college ID is submitted for review. You can start exploring right away — the Verified badge appears once the campus team approves it.'
            : 'Your account is ready. Sign in to start buying and selling on your campus.'}
        </Text>

        <Button
          title="Continue to login"
          size="lg"
          iconAfter="arrow-forward"
          onPress={() => router.replace('/(auth)/login')}
          style={styles.cta}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
  },
  iconWrap: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  title: { ...typography.title, textAlign: 'center' },
  copy: { ...typography.body, textAlign: 'center', lineHeight: 24 },
  cta: { marginTop: spacing.xl, alignSelf: 'stretch' },
});
