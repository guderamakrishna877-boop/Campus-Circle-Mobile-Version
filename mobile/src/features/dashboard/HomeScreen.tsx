import { router } from 'expo-router';
import React, { useCallback, useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { getErrorMessage } from '@/api/errors';
import { Avatar } from '@/components/ui/Avatar';
import { Icon, IconName } from '@/components/ui/Icon';
import { Skeleton, ErrorState } from '@/components/ui/States';
import { SectionTitle } from '@/components/ui/Screen';
import { useAuth } from '@/features/auth/AuthProvider';
import { ListingCard } from '@/features/marketplace/ListingCard';
import { useUnreadCounts } from '@/hooks/useUnreadCounts';
import { pluralize, relativeTime } from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import type { TrendingMetric } from '@/types/api';

const CATEGORY_ICONS: Record<string, IconName> = {
  electronics: 'laptop-outline',
  books: 'book-outline',
  furniture: 'bed-outline',
  sports: 'basketball-outline',
  clothing: 'shirt-outline',
  stationery: 'pencil-outline',
  'lab equipment': 'flask-outline',
  bicycles: 'bicycle-outline',
  'hostel items': 'home-outline',
  mobiles: 'phone-portrait-outline',
};

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Authenticated home — every value comes from GET /dashboard. */
export function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user, isStaleProfile, refreshUser } = useAuth();
  const { notifications } = useUnreadCounts();

  const dashboard = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: ({ signal }) => endpoints.getDashboard({ signal }),
    staleTime: 15_000,
    refetchInterval: 60_000,
  });

  const data = dashboard.data;

  const firstName = useMemo(() => {
    const name = user?.full_name || data?.user.full_name || '';
    return name.split(/\s+/)[0] || 'there';
  }, [user, data]);

  const onRefresh = useCallback(() => {
    void dashboard.refetch();
    if (isStaleProfile) void refreshUser();
  }, [dashboard, isStaleProfile, refreshUser]);

  if (dashboard.isLoading && !data) {
    return (
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={styles.flex}>
            <Skeleton width={120} height={14} />
            <Skeleton width={190} height={26} style={{ marginTop: 8 }} />
          </View>
          <Skeleton width={44} height={44} radius={22} />
        </View>
        <Skeleton height={52} radius={16} style={{ marginTop: spacing.xl }} />
        <Skeleton height={120} radius={18} style={{ marginTop: spacing.xl }} />
        <View style={styles.railSkeleton}>
          {[0, 1].map((i) => (
            <Skeleton key={i} width={160} height={210} radius={18} />
          ))}
        </View>
        <Skeleton height={140} radius={18} style={{ marginTop: spacing.xl }} />
      </ScrollView>
    );
  }

  if (dashboard.isError && !data) {
    return (
      <View style={[styles.root, styles.center]}>
        <ErrorState
          title="Couldn’t load your home"
          message={getErrorMessage(dashboard.error)}
          onRetry={() => void dashboard.refetch()}
        />
      </View>
    );
  }

  if (!data) return <View style={styles.root} />;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md }]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={dashboard.isRefetching && !dashboard.isLoading}
          onRefresh={onRefresh}
          tintColor={theme.colors.primary}
          colors={[theme.colors.primary]}
        />
      }
    >
      {/* ---- header ---- */}
      <View style={styles.headerRow}>
        <View style={styles.flex}>
          <Text style={[styles.greeting, { color: theme.colors.textSecondary }]}>
            {greeting()},
          </Text>
          <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>
            {firstName} 👋
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          onPress={() => router.push('/notifications')}
          style={[styles.bell, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
        >
          <Icon name="notifications-outline" size={22} color={theme.colors.text} />
          {notifications > 0 ? (
            <View style={[styles.bellDot, { backgroundColor: theme.colors.danger }]}>
              <Text style={styles.bellDotText}>{notifications > 9 ? '9+' : notifications}</Text>
            </View>
          ) : null}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Your profile"
          onPress={() => router.push('/(tabs)/profile')}
        >
          <Avatar
            uri={user?.profile_image_url ?? data.user.profile_image_url}
            name={data.user.full_name}
            size={44}
            verified={data.user.is_verified}
          />
        </Pressable>
      </View>

      {isStaleProfile ? (
        <View style={[styles.offlineBanner, { backgroundColor: theme.colors.warningSoft }]}>
          <Icon name="cloud-offline-outline" size={16} color={theme.colors.warning} />
          <Text style={[styles.offlineText, { color: theme.colors.warning }]}>
            Offline — showing your saved profile. Pull to retry.
          </Text>
        </View>
      ) : null}

      {/* ---- search entry ---- */}
      <Pressable
        accessibilityRole="search"
        onPress={() => router.push('/(tabs)/explore')}
        style={[styles.search, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
      >
        <Icon name="search-outline" size={19} color={theme.colors.textTertiary} />
        <Text style={[styles.searchText, { color: theme.colors.textTertiary }]}>
          Search books, laptops, hostel gear…
        </Text>
        <View style={[styles.searchHint, { backgroundColor: theme.colors.surfaceSunken }]}>
          <Icon name="options-outline" size={16} color={theme.colors.textSecondary} />
        </View>
      </Pressable>

      {/* ---- verification banner ---- */}
      {user && user.verification_status !== 'VERIFIED' ? (
        <Pressable
          onPress={() => router.push('/verification')}
          style={[
            styles.verifyBanner,
            {
              backgroundColor:
                user.verification_status === 'REJECTED' ? theme.colors.dangerSoft : theme.colors.primarySoft,
            },
          ]}
        >
          <View
            style={[
              styles.verifyIcon,
              {
                backgroundColor:
                  user.verification_status === 'REJECTED'
                    ? theme.colors.danger
                    : theme.colors.primary,
              },
            ]}
          >
            <Icon
              name={user.verification_status === 'REJECTED' ? 'alert' : 'time'}
              size={16}
              color="#FFFFFF"
            />
          </View>
          <View style={styles.flex}>
            <Text
              style={[
                styles.verifyTitle,
                {
                  color:
                    user.verification_status === 'REJECTED'
                      ? theme.colors.danger
                      : theme.colors.primaryText,
                },
              ]}
            >
              {user.verification_status === 'PENDING'
                ? 'Verification under review'
                : user.verification_status === 'REJECTED'
                  ? 'ID verification needs attention'
                  : 'Get your Verified Student badge'}
            </Text>
            <Text
              style={[
                styles.verifyCopy,
                {
                  color:
                    user.verification_status === 'REJECTED'
                      ? theme.colors.danger
                      : theme.colors.textSecondary,
                },
              ]}
            >
              {user.verification_status === 'PENDING'
                ? 'The campus team is reviewing your ID.'
                : 'Verify your college ID to build trust.'}
            </Text>
          </View>
          <Icon name="chevron-forward" size={18} color={theme.colors.textSecondary} />
        </Pressable>
      ) : null}

      {/* ---- profile completion ---- */}
      {!data.profile_completion.is_complete ? (
        <View style={[styles.completionCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.flex}>
            <Text style={[styles.completionTitle, { color: theme.colors.text }]}>
              Complete your profile
            </Text>
            <Text style={[styles.completionCopy, { color: theme.colors.textSecondary }]}>
              {data.profile_completion.completed_fields} of {data.profile_completion.total_fields}{' '}
              steps done — sellers with full profiles sell faster.
            </Text>
          </View>
          <View style={styles.completionRing}>
            <Text style={[styles.completionPct, { color: theme.colors.primary }]}>
              {data.profile_completion.percentage}%
            </Text>
          </View>
        </View>
      ) : null}

      {/* ---- categories ---- */}
      {data.categories.length > 0 ? (
        <>
          <SectionTitle
            title="Browse categories"
            actionLabel="See all"
            onAction={() => router.push('/(tabs)/explore')}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.rail}
          >
            {data.categories.map((category) => {
              const icon =
                CATEGORY_ICONS[category.name.toLowerCase()] ?? 'pricetag-outline';
              return (
                <Pressable
                  key={category.id}
                  onPress={() =>
                    router.push({ pathname: '/(tabs)/explore', params: { category: category.id } })
                  }
                  style={({ pressed }) => [
                    styles.categoryTile,
                    {
                      backgroundColor: pressed ? theme.colors.primarySoft : theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <View style={[styles.categoryIcon, { backgroundColor: theme.colors.primarySoft }]}>
                    <Icon name={icon} size={22} color={theme.colors.primary} />
                  </View>
                  <Text style={[styles.categoryName, { color: theme.colors.text }]} numberOfLines={1}>
                    {category.name}
                  </Text>
                  <Text style={[styles.categoryCount, { color: theme.colors.textTertiary }]}>
                    {pluralize(category.listing_count, 'item')}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}

      {/* ---- featured ---- */}
      {data.featured_listings.length > 0 ? (
        <>
          <SectionTitle title="Featured on campus" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {data.featured_listings.map((listing) => (
              <View key={listing.id} style={styles.railCard}>
                <ListingCard listing={listing} />
              </View>
            ))}
          </ScrollView>
        </>
      ) : null}

      {/* ---- stats row ---- */}
      <View style={styles.statsRow}>
        <StatTile
          icon="storefront-outline"
          label="Active listings"
          value={String(data.campus_stats.active_listings)}
        />
        <StatTile
          icon="people-outline"
          label="Students"
          value={String(data.campus_stats.students)}
        />
        <StatTile
          icon="layers-outline"
          label="Categories"
          value={String(data.campus_stats.active_categories)}
        />
      </View>

      {data.my_stats.active_listings + data.my_stats.sold_listings > 0 ? (
        <Pressable
          onPress={() => router.push('/my-listings')}
          style={[styles.myStats, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
        >
          <View style={[styles.myStatsIcon, { backgroundColor: theme.colors.accentSoft }]}>
            <Icon name="cube-outline" size={20} color={theme.colors.warning} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.myStatsTitle, { color: theme.colors.text }]}>
              Your shop · {data.my_stats.active_listings} active
            </Text>
            <Text style={[styles.myStatsCopy, { color: theme.colors.textSecondary }]}>
              {data.my_stats.sold_listings} sold so far · open your seller workspace
            </Text>
          </View>
          <Icon name="chevron-forward" size={18} color={theme.colors.textSecondary} />
        </Pressable>
      ) : null}

      {/* ---- saved items ---- */}
      <SectionTitle
        title="Saved for later"
        actionLabel={data.saved_items_total > 4 ? 'See all' : undefined}
        onAction={data.saved_items_total > 4 ? () => router.push('/favorites') : undefined}
      />
      {data.saved_items.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
          {data.saved_items.slice(0, 6).map((listing) => (
            <View key={listing.id} style={styles.railCard}>
              <ListingCard listing={listing} />
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={[styles.savedEmpty, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Icon name="heart-outline" size={24} color={theme.colors.textTertiary} />
          <Text style={[styles.savedEmptyText, { color: theme.colors.textSecondary }]}>
            Tap the heart on any listing to keep it here.
          </Text>
        </View>
      )}

      {/* ---- trending ---- */}
      <SectionTitle title="Trending on campus" />
      <View style={styles.trendGrid}>
        <TrendTile metric={data.trending.most_saved} icon="heart-outline" tone="danger" />
        <TrendTile metric={data.trending.recently_added} icon="sparkles-outline" tone="primary" />
        <TrendTile metric={data.trending.selling_fast} icon="flash-outline" tone="warning" />
        <TrendTile metric={data.trending.best_deals} icon="pricetags-outline" tone="success" />
      </View>

      {/* ---- recent activity ---- */}
      {data.recent_activity.length > 0 ? (
        <>
          <SectionTitle title="Recent activity" />
          <View style={[styles.activityCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            {data.recent_activity.slice(0, 5).map((item, i) => (
              <Pressable
                key={item.id}
                onPress={() =>
                  item.listing_id
                    ? router.push({ pathname: '/listing/[id]', params: { id: item.listing_id } })
                    : undefined
                }
                style={[
                  styles.activityRow,
                  i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border },
                ]}
              >
                <View style={[styles.activityDot, { backgroundColor: theme.colors.primarySoft }]}>
                  <Icon name="pulse-outline" size={15} color={theme.colors.primary} />
                </View>
                <View style={styles.flex}>
                  <Text style={[styles.activityText, { color: theme.colors.text }]} numberOfLines={2}>
                    {item.message}
                  </Text>
                  <Text style={[styles.activityTime, { color: theme.colors.textTertiary }]}>
                    {relativeTime(item.created_at)}
                  </Text>
                </View>
                {item.listing_id ? (
                  <Icon name="chevron-forward" size={16} color={theme.colors.textTertiary} />
                ) : null}
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      <Text style={[styles.footerNote, { color: theme.colors.textTertiary }]}>
        {data.campus_stats.college_name
          ? `${data.campus_stats.college_name} · campus marketplace`
          : 'Campus Circle'}
      </Text>
    </ScrollView>
  );
}

function StatTile({
  icon,
  label,
  value,
}: {
  icon: IconName;
  label: string;
  value: string;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.statTile, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <View style={[styles.statIcon, { backgroundColor: theme.colors.primarySoft }]}>
        <Icon name={icon} size={17} color={theme.colors.primary} />
      </View>
      <Text style={[styles.statValue, { color: theme.colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: theme.colors.textTertiary }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function TrendTile({
  metric,
  icon,
  tone,
}: {
  metric: TrendingMetric;
  icon: IconName;
  tone: 'danger' | 'primary' | 'warning' | 'success';
}) {
  const theme = useTheme();
  const toneStyle = {
    danger: { bg: theme.colors.dangerSoft, fg: theme.colors.danger },
    primary: { bg: theme.colors.primarySoft, fg: theme.colors.primary },
    warning: { bg: theme.colors.warningSoft, fg: theme.colors.warning },
    success: { bg: theme.colors.successSoft, fg: theme.colors.success },
  }[tone];

  return (
    <View style={[styles.trendTile, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <View style={[styles.trendIcon, { backgroundColor: toneStyle.bg }]}>
        <Icon name={icon} size={17} color={toneStyle.fg} />
      </View>
      {metric.available && metric.value !== null ? (
        <>
          <Text style={[styles.trendValue, { color: theme.colors.text }]}>{metric.value}</Text>
          <Text style={[styles.trendLabel, { color: theme.colors.textSecondary }]} numberOfLines={2}>
            {metric.label}
          </Text>
        </>
      ) : (
        <>
          <Text style={[styles.trendValue, { color: theme.colors.textTertiary }]}>—</Text>
          <Text style={[styles.trendLabel, { color: theme.colors.textTertiary }]} numberOfLines={2}>
            {metric.label} · coming soon
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing.gutter, paddingBottom: spacing.huge },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  greeting: { ...typography.caption, fontSize: 13 },
  name: { ...typography.title, marginTop: 2 },
  bell: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  bellDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  bellDotText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    marginTop: spacing.lg,
  },
  offlineText: { ...typography.caption, flex: 1, fontWeight: '600' },
  search: {
    marginTop: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchText: { ...typography.body, flex: 1 },
  searchHint: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    marginTop: spacing.lg,
  },
  verifyIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyTitle: { ...typography.label, fontWeight: '700' },
  verifyCopy: { ...typography.caption, marginTop: 1 },
  completionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.lg,
  },
  completionTitle: { ...typography.bodyStrong },
  completionCopy: { ...typography.caption, marginTop: 2, lineHeight: 17 },
  completionRing: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 4,
    borderColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  completionPct: { ...typography.label, fontWeight: '800' },
  rail: { gap: spacing.md, paddingVertical: 2, paddingRight: spacing.sm },
  railCard: { width: 172 },
  railSkeleton: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  categoryTile: {
    width: 108,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  categoryIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  categoryName: { ...typography.label, fontWeight: '700' },
  categoryCount: { ...typography.micro, fontWeight: '500' },
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  statTile: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  statIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  statValue: { ...typography.h2, fontSize: 19 },
  statLabel: { ...typography.micro, fontWeight: '500' },
  myStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.lg,
  },
  myStatsIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myStatsTitle: { ...typography.bodyStrong },
  myStatsCopy: { ...typography.caption, marginTop: 1 },
  savedEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  savedEmptyText: { ...typography.caption, flex: 1, fontSize: 13 },
  trendGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  trendTile: {
    width: '48.5%',
    flexGrow: 1,
    minWidth: 150,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  trendIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  trendValue: { ...typography.h2, fontSize: 20 },
  trendLabel: { ...typography.micro, fontWeight: '500', lineHeight: 15 },
  activityCard: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  activityDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityText: { ...typography.caption, fontSize: 13, lineHeight: 18 },
  activityTime: { ...typography.micro, fontWeight: '500', marginTop: 2 },
  footerNote: { ...typography.micro, textAlign: 'center', marginTop: spacing.xxl, fontWeight: '500' },
});
