import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { ApiError, getErrorMessage } from '@/api/errors';
import { Avatar, Badge } from '@/components/ui/Avatar';
import { IconButton } from '@/components/ui/Button';
import { ErrorState, EmptyState, Skeleton } from '@/components/ui/States';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useAuth } from '@/features/auth/AuthProvider';
import { ListingCard } from '@/features/marketplace/ListingCard';
import { pluralize, relativeTime } from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import type { ListingCard as ListingCardModel } from '@/types/api';

/** Public student profile — what other students can see about a seller. */
export function SellerProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user: me } = useAuth();
  const params = useLocalSearchParams<{ id: string }>();
  const id = String(params.id ?? '');
  const [tab, setTab] = useState<'active' | 'past'>('active');
  const [reportOpen, setReportOpen] = useState(false);

  const profile = useQuery({
    queryKey: queryKeys.publicProfile(id),
    queryFn: ({ signal }) => endpoints.getPublicProfile(id, { signal }),
    enabled: Boolean(id),
    staleTime: 30_000,
  });

  const data = profile.data;
  const isMe = me?.id === id;

  if (profile.isLoading && !data) {
    return (
      <View style={[styles.root, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
        <View style={styles.headerBar}>
          <Skeleton width={40} height={40} radius={20} />
        </View>
        <View style={styles.loadingBody}>
          <Skeleton width={84} height={84} radius={42} />
          <Skeleton width="55%" height={24} />
          <Skeleton width="75%" height={16} />
          <View style={styles.loadingStats}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={64} radius={16} style={{ flex: 1 }} />
            ))}
          </View>
          <Skeleton height={220} radius={18} />
        </View>
      </View>
    );
  }

  if (profile.isError || !data) {
    const apiError = profile.error instanceof ApiError ? profile.error : null;
    return (
      <View style={[styles.root, styles.center, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
        <ErrorState
          icon={apiError?.isNotFound ? 'person-remove-outline' : 'cloud-offline-outline'}
          title={apiError?.isNotFound ? 'Student not found' : 'Couldn’t load this profile'}
          message={
            apiError?.isNotFound
              ? 'This profile may be from another campus or no longer exists.'
              : getErrorMessage(profile.error)
          }
          onRetry={apiError?.isNotFound ? undefined : () => void profile.refetch()}
        />
        <IconButton
          name="chevron-back"
          variant="soft"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          style={styles.floatBack}
          accessibilityLabel="Go back"
        />
      </View>
    );
  }

  const listings = tab === 'active' ? data.listings : data.past_listings;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={listings}
        numColumns={2}
        key={'seller-grid'}
        columnWrapperStyle={styles.column}
        contentContainerStyle={[styles.listContent, { paddingTop: insets.top + spacing.sm }]}
        refreshControl={
          <RefreshControl
            refreshing={profile.isRefetching && !profile.isLoading}
            onRefresh={() => void profile.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            <View style={styles.headerBar}>
              <IconButton
                name="chevron-back"
                variant="soft"
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
                accessibilityLabel="Go back"
              />
              {!isMe ? (
                <IconButton
                  name="flag-outline"
                  variant="soft"
                  color={theme.colors.danger}
                  onPress={() => setReportOpen(true)}
                  accessibilityLabel="Report this student"
                />
              ) : (
                <View style={{ width: 40 }} />
              )}
            </View>

            <View style={styles.hero}>
              <Avatar
                uri={data.profile_image_url}
                name={data.full_name}
                size={88}
                verified={data.is_verified}
              />
              <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>
                {data.full_name}
              </Text>
              <Text style={[styles.sub, { color: theme.colors.textSecondary }]} numberOfLines={2}>
                {[data.department_name, data.college_name].filter(Boolean).join(' · ')}
              </Text>
              {data.year_of_study ? (
                <Badge label={`Year ${data.year_of_study}`} tone="primary" style={styles.yearBadge} />
              ) : null}
              {data.is_verified ? (
                <Badge label="Verified student" tone="success" icon="shield-checkmark-outline" />
              ) : null}
              {data.bio ? (
                <Text style={[styles.bio, { color: theme.colors.textSecondary }]}>{data.bio}</Text>
              ) : null}
              <Text style={[styles.memberSince, { color: theme.colors.textTertiary }]}>
                Joined {relativeTime(data.member_since ?? '')}
              </Text>
            </View>

            <View style={styles.statsRow}>
              <StatBlock value={String(data.active_listings)} label="Active" />
              <StatBlock value={String(data.sold_listings)} label="Sold" />
              <StatBlock
                value={data.rating_average !== null ? data.rating_average.toFixed(1) : '—'}
                label={pluralize(data.ratings_count, 'rating')}
              />
            </View>

            <View style={[styles.tabs, { borderBottomColor: theme.colors.border }]}>
              {(['active', 'past'] as const).map((key) => (
                <Pressable
                  key={key}
                  onPress={() => setTab(key)}
                  style={[
                    styles.tab,
                    tab === key && {
                      borderBottomWidth: 2,
                      borderBottomColor: theme.colors.primary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      {
                        color: tab === key ? theme.colors.primary : theme.colors.textSecondary,
                        fontWeight: tab === key ? '700' : '500',
                      },
                    ]}
                  >
                    {key === 'active' ? 'Listings' : 'Sold'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon={tab === 'active' ? 'storefront-outline' : 'bag-check-outline'}
            title={tab === 'active' ? 'No active listings' : 'No past sales yet'}
            message={
              tab === 'active'
                ? 'This student hasn’t listed anything right now.'
                : 'Items marked sold will appear here.'
            }
          />
        }
        renderItem={({ item }) => (
          <View style={styles.cardCell}>
            <ListingCard listing={item as ListingCardModel} hideFavorite={isMe} />
          </View>
        )}
        keyExtractor={(item) => item.id}
      />

      <ConfirmDialog
        visible={reportOpen}
        title="Report this student?"
        message="The campus team reviews every report privately. Only submit reports for genuine concerns."
        confirmLabel="Continue"
        tone="danger"
        icon="flag-outline"
        onCancel={() => setReportOpen(false)}
        onConfirm={() => {
          setReportOpen(false);
          router.push({
            pathname: '/reports',
            params: { user: data.id, name: data.full_name },
          });
        }}
      />
    </View>
  );
}

function StatBlock({ value, label }: { value: string; label: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.statBlock, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <Text style={[styles.statValue, { color: theme.colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: theme.colors.textTertiary }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  floatBack: { position: 'absolute', top: 60, left: spacing.gutter },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  loadingBody: { alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xxl },
  loadingStats: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch' },
  listContent: { paddingHorizontal: spacing.gutter, paddingBottom: spacing.huge },
  hero: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
  name: { ...typography.title, fontSize: 23, marginTop: spacing.sm },
  sub: { ...typography.caption, fontSize: 13.5, textAlign: 'center' },
  yearBadge: { marginTop: 2 },
  bio: {
    ...typography.body,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 22,
    paddingHorizontal: spacing.sm,
  },
  memberSince: { ...typography.micro, fontWeight: '500' },
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  statBlock: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  statValue: { ...typography.h2 },
  statLabel: { ...typography.micro, fontWeight: '500' },
  tabs: {
    flexDirection: 'row',
    gap: spacing.xxl,
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
    justifyContent: 'center',
  },
  tab: { paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  tabText: { ...typography.label },
  column: { gap: spacing.md },
  cardCell: { flex: 1, marginBottom: spacing.md, maxWidth: '50%' },
});
