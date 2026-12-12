import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { getErrorMessage } from '@/api/errors';
import { Avatar, Badge } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon, IconName } from '@/components/ui/Icon';
import { AppHeader } from '@/components/ui/Screen';
import { EmptyState, Skeleton } from '@/components/ui/States';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/Toast';
import { useAuth } from '@/features/auth/AuthProvider';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import type { NotificationPreferences, UserMe } from '@/types/api';

type Section = 'notifications' | 'account' | 'privacy' | 'blocked';

const SECTIONS: { key: Section; label: string; icon: IconName }[] = [
  { key: 'notifications', label: 'Notifications', icon: 'notifications-outline' },
  { key: 'account', label: 'Account', icon: 'person-circle-outline' },
  { key: 'privacy', label: 'Privacy & safety', icon: 'shield-checkmark-outline' },
  { key: 'blocked', label: 'Blocked', icon: 'ban-outline' },
];

/** Server preference flags (GET/PATCH /users/me/preferences). */
const PREF_FIELDS: { key: keyof NotificationPreferences; label: string; hint: string }[] = [
  { key: 'message_notifications', label: 'New messages', hint: 'Someone messages you about a listing' },
  { key: 'offer_notifications', label: 'Offers & activity', hint: 'Offers and activity on your listings' },
  { key: 'social_notifications', label: 'Saves & follows', hint: 'A student saves or follows your listings' },
  { key: 'email_notifications', label: 'Email updates', hint: 'Important account and report updates by email' },
  { key: 'marketing_notifications', label: 'Tips & product news', hint: 'Occasional Campus Circle announcements' },
];

/** Settings — mirrors the web four-tab settings page. */
export function SettingsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const [section, setSection] = useState<Section>('notifications');
  const [logoutOpen, setLogoutOpen] = useState(false);

  const prefs = useQuery({
    queryKey: queryKeys.preferences,
    queryFn: ({ signal }) => endpoints.getNotificationPreferences({ signal }),
    enabled: section === 'notifications',
    staleTime: 60_000,
  });

  const updatePref = useMutation({
    mutationFn: (patch: Partial<NotificationPreferences>) =>
      endpoints.updateNotificationPreferences(patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.preferences, updated);
      showToast('Preference saved', 'success');
    },
    onError: (error) => {
      showToast(getErrorMessage(error, 'Could not save that preference.'), 'error');
      void queryClient.invalidateQueries({ queryKey: queryKeys.preferences });
    },
  });

  const unblock = useMutation({
    mutationFn: (id: string) => endpoints.unblockUser(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.blockedUsers });
      showToast('Unblocked', 'success');
    },
    onError: (error) => showToast(getErrorMessage(error), 'error'),
  });

  const blocks = useQuery({
    queryKey: queryKeys.blockedUsers,
    queryFn: ({ signal }) => endpoints.listBlockedUsers({ signal }),
    enabled: section === 'blocked',
    staleTime: 30_000,
  });

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="Settings"
        subtitle={user ? `Signed in as ${user.phone}` : undefined}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.huge }]}
        showsVerticalScrollIndicator={false}
      >
        {/* segmented tabs */}
        <View style={[styles.tabs, { backgroundColor: theme.colors.surfaceSunken }]}>
          {SECTIONS.map((s) => {
            const selected = section === s.key;
            return (
              <Pressable
                key={s.key}
                onPress={() => setSection(s.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                style={[
                  styles.tab,
                  selected && { backgroundColor: theme.colors.surfaceRaised },
                ]}
              >
                <Icon
                  name={s.icon}
                  size={15}
                  color={selected ? theme.colors.primary : theme.colors.textSecondary}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    {
                      color: selected ? theme.colors.text : theme.colors.textSecondary,
                      fontWeight: selected ? '800' : '600',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {s.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* ---------------- notifications ---------------- */}
        {section === 'notifications' ? (
          prefs.isLoading ? (
            <View style={styles.loading}>
              <Skeleton height={64} radius={14} />
              <Skeleton height={64} radius={14} />
              <Skeleton height={64} radius={14} />
            </View>
          ) : prefs.isError || !prefs.data ? (
            <View style={styles.errorBox}>
              <Text style={[styles.errorText, { color: theme.colors.danger }]}>
                {getErrorMessage(prefs.error, 'Couldn’t load notification preferences.')}
              </Text>
              <Button title="Try again" variant="ghost" fullWidth={false} onPress={() => void prefs.refetch()} />
            </View>
          ) : (
            <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              {PREF_FIELDS.map((field, index) => {
                const enabled = prefs.data[field.key];
                return (
                  <View
                    key={field.key}
                    style={[
                      styles.prefRow,
                      index < PREF_FIELDS.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: theme.colors.border,
                      },
                    ]}
                  >
                    <View style={styles.flex}>
                      <Text style={[styles.prefLabel, { color: theme.colors.text }]}>
                        {field.label}
                      </Text>
                      <Text style={[styles.prefHint, { color: theme.colors.textTertiary }]}>
                        {field.hint}
                      </Text>
                    </View>
                    <Switch
                      value={enabled}
                      onValueChange={(value) => updatePref.mutate({ [field.key]: value })}
                      trackColor={{ true: theme.colors.primary, false: theme.colors.borderStrong }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                );
              })}
              <Text style={[styles.prefFootnote, { color: theme.colors.textTertiary }]}>
                In-app notification badges are always on for important events (new messages, report
                updates). These switches control email and secondary delivery.
              </Text>
            </View>
          )
        ) : null}

        {/* ---------------- account ---------------- */}
        {section === 'account' ? (
          <View style={{ gap: spacing.lg }}>
            <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <View style={styles.accountRow}>
                <View style={styles.flex}>
                  <Text style={[styles.prefLabel, { color: theme.colors.text }]}>
                    College email
                  </Text>
                  <Text style={[styles.prefHint, { color: theme.colors.textTertiary }]}>
                    {user?.email ?? 'Not added yet'}
                  </Text>
                </View>
                {user?.college_email_verified ? (
                  <Badge label="Verified" tone="success" icon="checkmark-circle" />
                ) : user?.email ? (
                  <Badge label="Unverified" tone="warning" icon="time-outline" />
                ) : null}
              </View>
              {user && !user.college_email_verified ? (
                <View style={styles.inlineActions}>
                  <Button
                    title={user.email ? 'Verify with OTP' : 'Add college email'}
                    variant="secondary"
                    size="sm"
                    icon="mail-open-outline"
                    onPress={() => router.push('/settings/college-email')}
                    style={{ flex: 1 }}
                  />
                </View>
              ) : null}
              <Text style={[styles.prefFootnote, { color: theme.colors.textTertiary }]}>
                Your college email is used for announcements and account recovery only. It’s never
                shared with other students.
              </Text>
            </View>

            <LinkRow
              icon="shield-checkmark-outline"
              label="Verification status"
              hint={verificationHint(user)}
              onPress={() => router.push('/verification')}
            />
            <LinkRow
              icon="download-outline"
              label="Download account data"
              hint="Email yourself a copy of your profile, listings, messages and reports"
              onPress={() => void downloadData()}
            />
            <LinkRow
              icon="log-out-outline"
              label="Log out"
              hint="Sign out on this device"
              tone="danger"
              onPress={() => setLogoutOpen(true)}
            />
          </View>
        ) : null}

        {/* ---------------- privacy & safety ---------------- */}
        {section === 'privacy' ? (
          <View style={{ gap: spacing.sm }}>
            <LinkRow
              icon="shield-half-outline"
              label="Safety center"
              hint="Trading tips, scam red flags, how verification works"
              onPress={() => router.push('/safety')}
            />
            <LinkRow
              icon="flag-outline"
              label="Report a problem"
              hint="Listings, students, bugs — reports go to the moderation team"
              onPress={() => router.push('/reports')}
            />
            <LinkRow
              icon="document-text-outline"
              label="Privacy policy"
              hint="What we store and why"
              onPress={() => router.push({ pathname: '/info/[page]', params: { page: 'privacy' } })}
            />
            <LinkRow
              icon="help-circle-outline"
              label="Help & contact"
              hint="FAQs and how to reach the campus team"
              onPress={() => router.push({ pathname: '/info/[page]', params: { page: 'help' } })}
            />
            <View style={[styles.privacyNote, { backgroundColor: theme.colors.surfaceSunken }]}>
              <Text style={[styles.prefFootnote, { color: theme.colors.textSecondary, marginBottom: 0 }]}>
                Campus Circle never sells your data, never shows your phone number publicly, and
                only shares your identity with moderators handling a report you’re part of.
              </Text>
            </View>
          </View>
        ) : null}

        {/* ---------------- blocked ---------------- */}
        {section === 'blocked' ? (
          blocks.isLoading ? (
            <View style={styles.loading}>
              <Skeleton height={70} radius={14} />
              <Skeleton height={70} radius={14} />
            </View>
          ) : blocks.isError ? (
            <View style={styles.errorBox}>
              <Text style={[styles.errorText, { color: theme.colors.danger }]}>
                {getErrorMessage(blocks.error)}
              </Text>
            </View>
          ) : (blocks.data ?? []).length === 0 ? (
            <EmptyState
              icon="ban-outline"
              title="No one is blocked"
              message="Students you block from a conversation or profile will appear here."
            />
          ) : (
            <View style={{ gap: spacing.sm }}>
              {(blocks.data ?? []).map((blocked) => (
                <View
                  key={blocked.id}
                  style={[styles.blockRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                >
                  <Avatar uri={blocked.profile_image_url} name={blocked.full_name} size={44} />
                  <View style={styles.flex}>
                    <Text style={[styles.prefLabel, { color: theme.colors.text }]}>
                      {blocked.full_name}
                    </Text>
                    <Text style={[styles.prefHint, { color: theme.colors.textTertiary }]}>
                      @{blocked.username}
                    </Text>
                  </View>
                  <Button
                    title="Unblock"
                    variant="secondary"
                    size="sm"
                    fullWidth={false}
                    loading={unblock.isPending && unblock.variables === blocked.id}
                    onPress={() => unblock.mutate(blocked.id)}
                  />
                </View>
              ))}
            </View>
          )
        ) : null}
      </ScrollView>

      <ConfirmDialog
        visible={logoutOpen}
        title="Log out?"
        message="You’ll need your mobile number and password to sign back in."
        confirmLabel="Log out"
        tone="danger"
        icon="log-out-outline"
        onConfirm={() => {
          setLogoutOpen(false);
          void logout().then(() => router.replace('/(auth)/login'));
        }}
        onCancel={() => setLogoutOpen(false)}
      />
    </View>
  );

  async function downloadData() {
    try {
      const data = await endpoints.exportAccountData();
      const { Share } = await import('react-native');
      await Share.share({
        title: 'Campus Circle account data',
        message: JSON.stringify(data, null, 2),
      });
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not export your data.'), 'error');
    }
  }
}

function verificationHint(user: UserMe | null): string {
  switch (user?.verification_status) {
    case 'VERIFIED':
      return 'Your student ID is verified ✓';
    case 'PENDING':
      return 'Your ID card is with the moderators';
    case 'REJECTED':
      return 'Your ID was not approved — you can re-submit';
    default:
      return 'Verify with your college ID card to trade confidently';
  }
}

function LinkRow({
  icon,
  label,
  hint,
  tone = 'default',
  onPress,
}: {
  icon: IconName;
  label: string;
  hint: string;
  tone?: 'default' | 'danger';
  onPress: () => void;
}) {
  const theme = useTheme();
  const color = tone === 'danger' ? theme.colors.danger : theme.colors.text;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.linkRow,
        {
          backgroundColor: pressed ? theme.colors.primarySoft : theme.colors.surface,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <View style={[styles.linkIcon, { backgroundColor: theme.colors.surfaceSunken }]}>
        <Icon name={icon} size={19} color={tone === 'danger' ? theme.colors.danger : theme.colors.primary} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.prefLabel, { color }]}>{label}</Text>
        <Text style={[styles.prefHint, { color: theme.colors.textTertiary }]} numberOfLines={2}>
          {hint}
        </Text>
      </View>
      <Icon name="chevron-forward" size={17} color={theme.colors.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm, gap: spacing.lg },
  tabs: {
    flexDirection: 'row',
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
  tabLabel: { ...typography.micro, fontSize: 11, fontWeight: '700' },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  loading: { gap: spacing.md },
  errorBox: { alignItems: 'center', gap: spacing.sm, padding: spacing.lg },
  errorText: { ...typography.caption, textAlign: 'center', fontWeight: '600' },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  prefLabel: { ...typography.bodyStrong, fontWeight: '700' },
  prefHint: { ...typography.caption, fontSize: 12.5, marginTop: 2 },
  prefFootnote: {
    ...typography.micro,
    fontWeight: '500',
    padding: spacing.md,
    paddingTop: 0,
    lineHeight: 15,
  },
  inlineActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  linkIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privacyNote: { padding: spacing.md, borderRadius: radius.lg, marginTop: spacing.sm },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
