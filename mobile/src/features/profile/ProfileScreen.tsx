import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { getErrorMessage } from '@/api/errors';
import { Avatar, Badge } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon, IconName } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/Toast';
import { useAuth } from '@/features/auth/AuthProvider';
import { formatPhone, pluralize } from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

const VERIFICATION_META: Record<
  string,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  VERIFIED: { label: 'Verified student', tone: 'success' },
  PENDING: { label: 'Verification pending', tone: 'warning' },
  REJECTED: { label: 'ID not approved', tone: 'danger' },
  UNVERIFIED: { label: 'Unverified', tone: 'neutral' },
};

/** Profile tab — identity, stats, quick actions, account controls. */
export function ProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { user, refreshUser, logout, setUser } = useAuth();
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const summary = useQuery({
    queryKey: queryKeys.profileSummary,
    queryFn: ({ signal }) => endpoints.getProfileSummary({ signal }),
    staleTime: 20_000,
  });

  const changePhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast('Photo library access is needed to change your photo.', 'error');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setUploading(true);
      setUploadProgress(0);
      const updated = await endpoints.uploadProfilePhoto(
        {
          uri: asset.uri,
          name: asset.fileName ?? `profile-${Date.now()}.jpg`,
          type: asset.mimeType ?? 'image/jpeg',
        },
        { onUploadProgress: setUploadProgress },
      );
      setUser(updated);
      showToast('Profile photo updated', 'success');
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not update your photo.'), 'error');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const removePhoto = async () => {
    try {
      const updated = await endpoints.removeProfilePhoto();
      setUser(updated);
      showToast('Profile photo removed', 'success');
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not remove your photo.'), 'error');
    }
  };

  if (!user) return <View style={[styles.root, { backgroundColor: theme.colors.background }]} />;

  const verification = VERIFICATION_META[user.verification_status] ?? VERIFICATION_META.UNVERIFIED;
  const stats = summary.data;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md }]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={(summary.isRefetching && !summary.isLoading) || false}
          onRefresh={() => {
            void summary.refetch();
            void refreshUser();
          }}
          tintColor={theme.colors.primary}
          colors={[theme.colors.primary]}
        />
      }
    >
      {/* ---- hero ---- */}
      <View style={styles.hero}>
        <Pressable
          onPress={() => void changePhoto()}
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
          style={styles.avatarWrap}
        >
          <Avatar uri={user.profile_image_url} name={user.full_name} size={96} />
          <View style={[styles.cameraBadge, { backgroundColor: theme.colors.primary, borderColor: theme.colors.background }]}>
            <Icon name="camera" size={15} color="#FFFFFF" />
          </View>
        </Pressable>

        <Text style={[styles.name, { color: theme.colors.text }]}>{user.full_name}</Text>
        <Text style={[styles.handle, { color: theme.colors.textSecondary }]}>@{user.username}</Text>

        <View style={styles.badgeRow}>
          <Badge label={verification.label} tone={verification.tone} icon="shield-checkmark-outline" />
          {user.college ? (
            <Badge label={user.college.name} tone="primary" icon="school-outline" />
          ) : null}
        </View>

        {uploading ? (
          <View style={styles.uploadRow}>
            <ProgressBar progress={uploadProgress} showLabel />
          </View>
        ) : null}

        <View style={styles.heroActions}>
          <Button
            title="Edit profile"
            icon="create-outline"
            variant="secondary"
            fullWidth={false}
            onPress={() => router.push('/settings/edit-profile')}
            style={styles.heroBtn}
          />
          <Button
            title="Verification"
            icon="shield-checkmark-outline"
            variant="ghost"
            fullWidth={false}
            onPress={() => router.push('/verification')}
            style={styles.heroBtn}
          />
        </View>
        {user.profile_image_url ? (
          <Pressable onPress={() => void removePhoto()} hitSlop={8}>
            <Text style={[styles.removePhoto, { color: theme.colors.textTertiary }]}>
              Remove photo
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* ---- stats ---- */}
      {summary.isLoading && !stats ? (
        <View style={styles.statsSkeleton}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={72} radius={16} style={{ flex: 1 }} />
          ))}
        </View>
      ) : stats ? (
        <View style={styles.statsRow}>
          <StatBlock value={String(stats.total_listings)} label="Listings" />
          <StatBlock value={String(stats.active_listings)} label="Active" />
          <StatBlock value={String(stats.sold_listings)} label="Sold" />
          <StatBlock value={String(stats.saved_items)} label="Saved" />
        </View>
      ) : summary.isError ? (
        <View style={[styles.summaryError, { backgroundColor: theme.colors.dangerSoft }]}>
          <Text style={[styles.summaryErrorText, { color: theme.colors.danger }]}>
            {getErrorMessage(summary.error, 'Couldn’t load your stats.')}
          </Text>
        </View>
      ) : null}

      {/* ---- account info ---- */}
      <View style={[styles.infoCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <InfoRow icon="call-outline" label="Mobile" value={formatPhone(user.phone)} />
        <InfoRow
          icon="mail-outline"
          label="Email"
          value={user.email ?? 'Not added yet'}
          accent={!user.email}
        />
        <InfoRow
          icon="school-outline"
          label="College"
          value={user.college?.name ?? 'No college linked'}
        />
        {user.department ? (
          <InfoRow icon="library-outline" label="Department" value={user.department.name} />
        ) : null}
        {user.year_of_study ? (
          <InfoRow icon="calendar-outline" label="Year of study" value={`Year ${user.year_of_study}`} />
        ) : null}
        {user.hall_ticket_number ? (
          <InfoRow icon="card-outline" label="Hall ticket" value={user.hall_ticket_number} />
        ) : null}
      </View>

      {/* ---- quick actions ---- */}
      <View style={styles.actionsGrid}>
        <ActionTile
          icon="layers-outline"
          label="My listings"
          onPress={() => router.push('/my-listings')}
        />
        <ActionTile
          icon="heart-outline"
          label="Favorites"
          onPress={() => router.push('/favorites')}
        />
        <ActionTile
          icon="notifications-outline"
          label="Notifications"
          onPress={() => router.push('/notifications')}
        />
        <ActionTile
          icon="settings-outline"
          label="Settings"
          onPress={() => router.push('/settings')}
        />
        <ActionTile
          icon="shield-checkmark-outline"
          label="Safety"
          onPress={() => router.push('/safety')}
        />
        <ActionTile
          icon="flag-outline"
          label="My reports"
          onPress={() => router.push('/reports')}
        />
        {user.is_admin ? (
          <ActionTile
            icon="construct-outline"
            label="Moderation"
            onPress={() => router.push('/admin/reports')}
          />
        ) : null}
      </View>

      {/* ---- latest listings ---- */}
      {stats && stats.latest_listings.length > 0 ? (
        <View>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Your latest listings</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {stats.latest_listings.map((listing) => (
              <Pressable
                key={listing.id}
                onPress={() => router.push({ pathname: '/listing/[id]', params: { id: listing.id } })}
                style={[styles.miniCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
              >
                <View style={[styles.miniThumb, { backgroundColor: theme.colors.surfaceSunken }]}>
                  <Icon name="cube-outline" size={20} color={theme.colors.textTertiary} />
                </View>
                <Text style={[styles.miniTitle, { color: theme.colors.text }]} numberOfLines={2}>
                  {listing.title}
                </Text>
                <Text style={[styles.miniStatus, { color: theme.colors.textTertiary }]}>
                  {listing.status} · {pluralize(stats.total_listings, 'total').split(' ')[0]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {summary.isError && !stats ? (
        <ErrorState
          message={getErrorMessage(summary.error)}
          onRetry={() => void summary.refetch()}
        />
      ) : null}

      <Button
        title="Log out"
        icon="log-out-outline"
        variant="ghost"
        onPress={() => setLogoutOpen(true)}
        style={styles.logout}
      />
      <Text style={[styles.version, { color: theme.colors.textTertiary }]}>
        Campus Circle · student marketplace
      </Text>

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
    </ScrollView>
  );
}

function StatBlock({ value, label }: { value: string; label: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.statBlock, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <Text style={[styles.statValue, { color: theme.colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: theme.colors.textTertiary }]}>{label}</Text>
    </View>
  );
}

function InfoRow({
  icon,
  label,
  value,
  accent = false,
}: {
  icon: IconName;
  label: string;
  value: string;
  accent?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.infoRow}>
      <View style={[styles.infoIcon, { backgroundColor: theme.colors.surfaceSunken }]}>
        <Icon name={icon} size={16} color={theme.colors.textSecondary} />
      </View>
      <Text style={[styles.infoLabel, { color: theme.colors.textSecondary }]}>{label}</Text>
      <Text
        style={[styles.infoValue, { color: accent ? theme.colors.primary : theme.colors.text }]}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

function ActionTile({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.actionTile,
        {
          backgroundColor: pressed ? theme.colors.primarySoft : theme.colors.surface,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <View style={[styles.actionIcon, { backgroundColor: theme.colors.primarySoft }]}>
        <Icon name={icon} size={20} color={theme.colors.primary} />
      </View>
      <Text style={[styles.actionLabel, { color: theme.colors.text }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: spacing.gutter, paddingBottom: spacing.huge, gap: spacing.lg },
  hero: { alignItems: 'center', gap: spacing.sm },
  avatarWrap: { position: 'relative' },
  cameraBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
  },
  name: { ...typography.title, marginTop: spacing.sm, textAlign: 'center' },
  handle: { ...typography.caption, fontSize: 13.5 },
  badgeRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' },
  uploadRow: { alignSelf: 'stretch', paddingHorizontal: spacing.xl },
  heroActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  heroBtn: { paddingHorizontal: spacing.lg },
  removePhoto: { ...typography.caption, textDecorationLine: 'underline', fontSize: 12 },
  statsSkeleton: { flexDirection: 'row', gap: spacing.sm },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  statBlock: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 3,
  },
  statValue: { ...typography.h2, fontSize: 20 },
  statLabel: { ...typography.micro, fontWeight: '500' },
  summaryError: { padding: spacing.md, borderRadius: radius.md },
  summaryErrorText: { ...typography.caption, fontWeight: '600' },
  infoCard: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  infoIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoLabel: { ...typography.caption, width: 104, fontSize: 13 },
  infoValue: { ...typography.bodyStrong, flex: 1, fontWeight: '600', textAlign: 'right' },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actionTile: {
    width: '31.5%',
    flexGrow: 1,
    minWidth: 104,
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { ...typography.micro, fontWeight: '700', fontSize: 11.5 },
  sectionTitle: { ...typography.h3 },
  rail: { gap: spacing.md, paddingVertical: 2, paddingRight: spacing.sm },
  miniCard: {
    width: 150,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  miniThumb: {
    height: 74,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniTitle: { ...typography.caption, fontWeight: '600', lineHeight: 17 },
  miniStatus: { ...typography.micro, fontWeight: '500' },
  logout: { marginTop: spacing.sm },
  version: { ...typography.micro, textAlign: 'center', fontWeight: '500' },
});
