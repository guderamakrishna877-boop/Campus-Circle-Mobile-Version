import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { getErrorMessage } from '@/api/errors';
import { Chip } from '@/components/ui/Avatar';
import { Button, IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { AppHeader } from '@/components/ui/Screen';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/Toast';
import { ListingCard } from '@/features/marketplace/ListingCard';
import { useHaptics } from '@/hooks/useHaptics';
import { formatCompactPrice, STATUS_LABELS } from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import type { ListingCard as ListingCardModel, ListingStatus } from '@/types/api';

type StatusFilter = 'ALL' | ListingStatus;

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'RESERVED', label: 'Reserved' },
  { key: 'SOLD', label: 'Sold' },
];

/** Seller workspace — my listings with overview stats and quick actions. */
export function MyListingsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [statusTarget, setStatusTarget] = useState<{
    id: string;
    status: ListingStatus;
    title: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const overview = useQuery({
    queryKey: queryKeys.myListingsOverview,
    queryFn: ({ signal }) => endpoints.getMyListingsOverview({ signal }),
    staleTime: 20_000,
  });

  const listings = useQuery({
    queryKey: queryKeys.myListings(filter === 'ALL' ? undefined : filter),
    queryFn: ({ signal }) =>
      endpoints.getMyListings(filter === 'ALL' ? undefined : filter, { signal }),
    staleTime: 20_000,
  });

  const refreshAll = async () => {
    await Promise.all([
      listings.refetch(),
      overview.refetch(),
      queryClient.invalidateQueries({ queryKey: ['listings'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: queryKeys.myListingsOverview }),
    ]);
  };

  const applyStatus = async () => {
    if (!statusTarget) return;
    setBusy(true);
    try {
      await endpoints.updateListing(statusTarget.id, { status: statusTarget.status });
      haptics.success();
      showToast(
        statusTarget.status === 'SOLD'
          ? `“${statusTarget.title}” marked as sold 🎉`
          : `“${statusTarget.title}” is now ${STATUS_LABELS[statusTarget.status]?.toLowerCase()}`,
        'success',
      );
      setStatusTarget(null);
      await refreshAll();
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not update the listing.'), 'error');
      setStatusTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const removeListing = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await endpoints.deleteListing(deleteTarget.id);
      haptics.success();
      showToast('Listing deleted', 'success');
      setDeleteTarget(null);
      await refreshAll();
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not delete the listing.'), 'error');
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const data = overview.data;
  const items = listings.data ?? [];
  const hasAny = (overview.data?.total ?? 0) > 0;

  const header = useMemo(
    () => (
      <View>
        {/* overview */}
        {overview.isLoading && !data ? (
          <View style={styles.overviewSkeleton}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={74} radius={16} style={{ flex: 1, minWidth: 100 }} />
            ))}
          </View>
        ) : data ? (
          <View style={styles.statsRow}>
            <StatTile label="Active" value={String(data.active)} tone="primary" />
            <StatTile label="Reserved" value={String(data.reserved)} tone="warning" />
            <StatTile label="Sold" value={String(data.sold)} tone="success" />
            <StatTile
              label="Value live"
              value={formatCompactPrice(data.active_value)}
              tone="neutral"
            />
          </View>
        ) : null}

        {data && data.total_views + data.total_saves > 0 ? (
          <View style={[styles.insightBar, { backgroundColor: theme.colors.primarySoft }]}>
            <Icon name="analytics-outline" size={16} color={theme.colors.primary} />
            <Text style={[styles.insightText, { color: theme.colors.primaryText }]}>
              {data.total_views} views · {data.total_saves} saves across your listings
            </Text>
          </View>
        ) : null}

        {/* filters */}
        <View style={styles.filters}>
          {FILTERS.map((f) => (
            <Chip
              key={f.key}
              label={f.label}
              selected={filter === f.key}
              onPress={() => setFilter(f.key)}
            />
          ))}
        </View>
      </View>
    ),
    [data, overview.isLoading, filter, theme],
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View style={{ paddingTop: insets.top + spacing.xs }}>
        <AppHeader
          title="My listings"
          subtitle={data ? `${data.total} total · ${formatCompactPrice(data.total_value)} lifetime` : undefined}
        />
      </View>
      <FlatList
        data={items}
        numColumns={2}
        key={`my-grid-${filter}`}
        columnWrapperStyle={styles.column}
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: spacing.sm, paddingBottom: spacing.huge },
        ]}
        ListHeaderComponent={header}
        refreshControl={
          <RefreshControl
            refreshing={(listings.isRefetching || overview.isRefetching) && !listings.isLoading}
            onRefresh={() => void refreshAll()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          listings.isLoading ? (
            <View style={styles.emptyWrap}>
              <Skeleton height={230} radius={18} />
              <Skeleton height={230} radius={18} />
            </View>
          ) : listings.isError ? (
            <ErrorState
              message={getErrorMessage(listings.error)}
              onRetry={() => void listings.refetch()}
            />
          ) : hasAny ? (
            <EmptyState
              icon="file-tray-outline"
              title={`No ${filter === 'ALL' ? '' : STATUS_LABELS[filter]?.toLowerCase() + ' '}listings`}
              message="Switch tabs or publish something new."
            />
          ) : (
            <EmptyState
              icon="storefront-outline"
              title="Start your campus shop"
              message="Publish your first listing — photos and a clear title go a long way."
              actionLabel="Sell an item"
              onAction={() => router.push('/(tabs)/sell')}
            />
          )
        }
        renderItem={({ item }) => {
          const listing = item as ListingCardModel;
          return (
            <View style={styles.cardCell}>
              <ListingCard listing={listing} hideFavorite />
              <View style={styles.cardActions}>
                <IconButton
                  name="create-outline"
                  size={17}
                  variant="soft"
                  onPress={() =>
                    router.push({ pathname: '/listing/[id]/edit', params: { id: listing.id } })
                  }
                  accessibilityLabel={`Edit ${listing.title}`}
                />
                {listing.status !== 'SOLD' ? (
                  <IconButton
                    name="bag-check-outline"
                    size={17}
                    variant="soft"
                    color={theme.colors.success}
                    onPress={() =>
                      setStatusTarget({ id: listing.id, status: 'SOLD', title: listing.title })
                    }
                    accessibilityLabel={`Mark ${listing.title} as sold`}
                  />
                ) : (
                  <IconButton
                    name="refresh-outline"
                    size={17}
                    variant="soft"
                    color={theme.colors.primary}
                    onPress={() =>
                      setStatusTarget({ id: listing.id, status: 'ACTIVE', title: listing.title })
                    }
                    accessibilityLabel={`Reactivate ${listing.title}`}
                  />
                )}
                <IconButton
                  name="trash-outline"
                  size={17}
                  variant="soft"
                  color={theme.colors.danger}
                  onPress={() => setDeleteTarget({ id: listing.id, title: listing.title })}
                  accessibilityLabel={`Delete ${listing.title}`}
                />
              </View>
            </View>
          );
        }}
        keyExtractor={(item) => item.id}
        ListFooterComponent={
          hasAny ? (
            <Button
              title="Sell another item"
              variant="secondary"
              icon="add"
              onPress={() => router.push('/(tabs)/sell')}
              style={styles.footerBtn}
            />
          ) : undefined
        }
      />

      <ConfirmDialog
        visible={statusTarget !== null}
        title={
          statusTarget?.status === 'SOLD'
            ? 'Mark as sold?'
            : statusTarget?.status === 'ACTIVE'
              ? 'Reactivate listing?'
              : 'Update availability?'
        }
        message={
          statusTarget
            ? `“${statusTarget.title}” will be marked as ${STATUS_LABELS[statusTarget.status]?.toLowerCase()}.`
            : undefined
        }
        confirmLabel="Confirm"
        tone={statusTarget?.status === 'ACTIVE' ? 'primary' : 'danger'}
        loading={busy}
        onConfirm={() => void applyStatus()}
        onCancel={() => setStatusTarget(null)}
      />

      <ConfirmDialog
        visible={deleteTarget !== null}
        title="Delete this listing?"
        message={
          deleteTarget
            ? `“${deleteTarget.title}” will be removed from the marketplace for everyone.`
            : undefined
        }
        confirmLabel="Delete"
        tone="danger"
        loading={busy}
        onConfirm={() => void removeListing()}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
}

function StatTile({ label, value, tone }: { label: string; value: string; tone: 'primary' | 'warning' | 'success' | 'neutral' }) {
  const theme = useTheme();
  const fg =
    tone === 'primary'
      ? theme.colors.primary
      : tone === 'warning'
        ? theme.colors.warning
        : tone === 'success'
          ? theme.colors.success
          : theme.colors.text;
  return (
    <View style={[styles.statTile, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <Text style={[styles.statValue, { color: fg }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: theme.colors.textTertiary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  listContent: { paddingHorizontal: spacing.gutter },
  overviewSkeleton: { flexDirection: 'row', gap: spacing.sm },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  statTile: {
    flex: 1,
    minWidth: 90,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 3,
  },
  statValue: { ...typography.h2, fontSize: 19 },
  statLabel: { ...typography.micro, fontWeight: '500' },
  insightBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    marginTop: spacing.md,
  },
  insightText: { ...typography.caption, flex: 1, fontWeight: '600' },
  filters: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
    flexWrap: 'wrap',
  },
  column: { gap: spacing.md },
  cardCell: { flex: 1, marginBottom: spacing.md, maxWidth: '50%' },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  emptyWrap: { gap: spacing.lg },
  footerBtn: { marginTop: spacing.sm },
});
