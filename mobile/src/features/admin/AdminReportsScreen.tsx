import { router } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { getErrorMessage } from '@/api/errors';
import { Badge } from '@/components/ui/Avatar';
import { Button, IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { AppHeader } from '@/components/ui/Screen';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/Toast';
import { fullTime } from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import type { AdminReport, ReportStatus } from '@/types/api';

const PAGE_SIZE = 30;

const STATUS_TABS: { key: ReportStatus | 'ALL'; label: string }[] = [
  { key: 'PENDING', label: 'Open' },
  { key: 'UNDER_REVIEW', label: 'In review' },
  { key: 'RESOLVED', label: 'Resolved' },
  { key: 'DISMISSED', label: 'Dismissed' },
  { key: 'ALL', label: 'All' },
];

const STATUS_TONE: Record<ReportStatus, 'primary' | 'warning' | 'success' | 'neutral'> = {
  PENDING: 'primary',
  UNDER_REVIEW: 'warning',
  RESOLVED: 'success',
  DISMISSED: 'neutral',
};

const CATEGORY_LABELS: Record<string, string> = {
  SCAM: 'Scam / Fraud',
  SCAM_FAKE_LISTING: 'Scam / Fake listing',
  FAKE_LISTING: 'Fake listing',
  HARASSMENT: 'Harassment',
  PROHIBITED_ITEM: 'Prohibited item',
  NO_SHOW_UNSAFE_MEETUP: 'No-show / Unsafe meetup',
  BUG: 'Product issue',
  OTHER: 'Other safety concern',
  SPAM: 'Spam',
  FRAUD: 'Fraud',
  INCORRECT_INFORMATION: 'Incorrect information',
};

/**
 * Admin moderation queue — GET /admin/reports + PATCH decisions.
 * Admin-only route (RequireAdmin); students never see this.
 */
export function AdminReportsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<ReportStatus | 'ALL'>('PENDING');
  const [action, setAction] = useState<{
    report: AdminReport;
    status: 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
    removeListing: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const reports = useInfiniteQuery({
    queryKey: queryKeys.adminReports({ status: statusFilter }),
    queryFn: ({ pageParam, signal }) =>
      endpoints.adminListReports(
        {
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          limit: PAGE_SIZE,
          offset: pageParam,
        },
        { signal },
      ),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0);
      return loaded < last.total ? loaded : undefined;
    },
    staleTime: 15_000,
  });

  const items = reports.data?.pages.flatMap((p) => p.items) ?? [];

  const decide = async () => {
    if (!action) return;
    setBusy(true);
    try {
      await endpoints.adminUpdateReport(action.report.id, {
        status: action.status,
        remove_listing: action.removeListing,
      });
      showToast(
        action.status === 'RESOLVED'
          ? 'Report resolved'
          : action.status === 'DISMISSED'
            ? 'Report dismissed'
            : 'Marked as under review',
        'success',
      );
      setAction(null);
      await queryClient.invalidateQueries({ queryKey: ['reports', 'admin'] });
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not update the report.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="Moderation queue"
        subtitle={`${items.length}${reports.data?.pages[0] ? ` of ${reports.data.pages[0].total}` : ''} reports`}
        right={
          <IconButton
            name="refresh"
            variant="soft"
            onPress={() => void reports.refetch()}
            accessibilityLabel="Refresh queue"
          />
        }
      />

      <FlatList
        data={items}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.huge }]}
        refreshControl={
          <RefreshControl
            refreshing={reports.isRefetching && !reports.isLoading}
            onRefresh={() => void reports.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View style={styles.filters}>
            {STATUS_TABS.map((tab) => {
              const selected = statusFilter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setStatusFilter(tab.key)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
                      borderColor: selected ? theme.colors.primary : theme.colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      { color: selected ? '#FFFFFF' : theme.colors.textSecondary },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        }
        ListEmptyComponent={
          reports.isLoading ? (
            <View style={{ gap: spacing.md }}>
              <Skeleton height={130} radius={16} />
              <Skeleton height={130} radius={16} />
            </View>
          ) : reports.isError ? (
            <ErrorState
              title="Couldn’t load the queue"
              message={getErrorMessage(reports.error)}
              onRetry={() => void reports.refetch()}
            />
          ) : (
            <EmptyState
              icon="checkmark-done-outline"
              title="Queue clear"
              message={`No ${statusFilter === 'ALL' ? '' : statusFilter.toLowerCase().replace('_', ' ') + ' '}reports right now.`}
            />
          )
        }
        renderItem={({ item }) => {
          const categoryLabel =
            item.safety_category != null
              ? (CATEGORY_LABELS[item.safety_category] ?? item.safety_category)
              : (CATEGORY_LABELS[item.reason] ?? item.reason);
          return (
            <View
              style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
            >
              <View style={styles.cardTop}>
                <View style={[styles.categoryRow, { backgroundColor: theme.colors.surfaceSunken }]}>
                  <Icon name="flag-outline" size={13} color={theme.colors.danger} />
                  <Text style={[styles.category, { color: theme.colors.text }]} numberOfLines={1}>
                    {categoryLabel}
                  </Text>
                </View>
                <Badge label={item.status.replace('_', ' ')} tone={STATUS_TONE[item.status]} />
              </View>

              <View style={styles.metaGrid}>
                <MetaCell label="Reporter" value={item.reporter_name ?? 'Unknown student'} />
                <MetaCell
                  label="Target"
                  value={item.reported_user_name ?? item.listing_title ?? '—'}
                />
                <MetaCell label="Filed" value={fullTime(item.created_at)} />
              </View>

              {item.description ? (
                <Text style={[styles.description, { color: theme.colors.textSecondary }]} numberOfLines={4}>
                  {item.description}
                </Text>
              ) : null}

              {item.target_reference ? (
                <View style={styles.refRow}>
                  <Icon name="link-outline" size={13} color={theme.colors.textTertiary} />
                  <Text style={[styles.refText, { color: theme.colors.textTertiary }]} numberOfLines={2}>
                    {item.target_reference}
                  </Text>
                </View>
              ) : null}

              <View style={styles.tagsRow}>
                {item.has_evidence ? (
                  <View style={[styles.tag, { backgroundColor: theme.colors.primarySoft }]}>
                    <Icon name="image" size={11} color={theme.colors.primary} />
                    <Text style={[styles.tagText, { color: theme.colors.primary }]}>Evidence</Text>
                  </View>
                ) : null}
                {item.listing_status ? (
                  <View style={[styles.tag, { backgroundColor: theme.colors.warningSoft }]}>
                    <Icon name="cube-outline" size={11} color={theme.colors.warning} />
                    <Text style={[styles.tagText, { color: theme.colors.warning }]}>
                      Listing {item.listing_status}
                    </Text>
                  </View>
                ) : null}
                {item.reviewed_at ? (
                  <View style={[styles.tag, { backgroundColor: theme.colors.successSoft }]}>
                    <Icon name="time-outline" size={11} color={theme.colors.success} />
                    <Text style={[styles.tagText, { color: theme.colors.success }]}>
                      Reviewed {fullTime(item.reviewed_at)}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.actions}>
                {item.listing_id ? (
                  <Button
                    title="View listing"
                    variant="ghost"
                    size="sm"
                    icon="open-outline"
                    fullWidth={false}
                    onPress={() =>
                      router.push({ pathname: '/listing/[id]', params: { id: item.listing_id! } })
                    }
                    style={{ flex: 1 }}
                  />
                ) : null}
                {item.status === 'PENDING' ? (
                  <Button
                    title="Take review"
                    variant="secondary"
                    size="sm"
                    icon="eye-outline"
                    fullWidth={false}
                    onPress={() =>
                      setAction({ report: item, status: 'UNDER_REVIEW', removeListing: false })
                    }
                    style={{ flex: 1 }}
                  />
                ) : null}
                {item.status !== 'RESOLVED' ? (
                  <Button
                    title="Resolve"
                    variant="primary"
                    size="sm"
                    icon="checkmark-circle-outline"
                    fullWidth={false}
                    onPress={() =>
                      setAction({ report: item, status: 'RESOLVED', removeListing: false })
                    }
                    style={{ flex: 1 }}
                  />
                ) : null}
                {item.status !== 'DISMISSED' ? (
                  <Button
                    title="Dismiss"
                    variant="ghost"
                    size="sm"
                    icon="close-circle-outline"
                    fullWidth={false}
                    onPress={() =>
                      setAction({ report: item, status: 'DISMISSED', removeListing: false })
                    }
                    style={{ flex: 1 }}
                  />
                ) : null}
              </View>

              {item.status !== 'RESOLVED' && item.status !== 'DISMISSED' && item.listing_id ? (
                <Pressable
                  onPress={() =>
                    setAction({ report: item, status: 'RESOLVED', removeListing: true })
                  }
                  style={styles.removeRow}
                >
                  <Icon name="trash-outline" size={14} color={theme.colors.danger} />
                  <Text style={[styles.removeText, { color: theme.colors.danger }]}>
                    Resolve & remove the reported listing
                  </Text>
                </Pressable>
              ) : null}
            </View>
          );
        }}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (reports.hasNextPage && !reports.isFetchingNextPage) void reports.fetchNextPage();
        }}
        ListFooterComponent={
          reports.isFetchingNextPage ? (
            <View style={{ paddingTop: spacing.sm }}>
              <Skeleton height={130} radius={16} />
            </View>
          ) : undefined
        }
      />

      <ConfirmDialog
        visible={action !== null}
        title={
          action?.removeListing
            ? 'Remove the listing too?'
            : action?.status === 'RESOLVED'
              ? 'Mark as resolved?'
              : action?.status === 'DISMISSED'
                ? 'Dismiss this report?'
                : 'Take this report into review?'
        }
        message={
          action?.removeListing
            ? 'The listing will be pulled from the marketplace and the seller notified. The report will be marked resolved.'
            : action
              ? `Reporter: ${action.report.reporter_name ?? 'unknown'} · ${action.report.safety_category ?? action.report.reason}`
              : undefined
        }
        confirmLabel={
          action?.removeListing
            ? 'Remove & resolve'
            : action?.status === 'UNDER_REVIEW'
              ? 'Start review'
              : action?.status === 'DISMISSED'
                ? 'Dismiss'
                : 'Resolve'
        }
        tone={action?.removeListing || action?.status === 'DISMISSED' ? 'danger' : 'primary'}
        loading={busy}
        onConfirm={() => void decide()}
        onCancel={() => setAction(null)}
      />
    </View>
  );
}

function MetaCell({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.metaCell}>
      <Text style={[styles.metaLabel, { color: theme.colors.textTertiary }]}>{label}</Text>
      <Text style={[styles.metaValue, { color: theme.colors.text }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { paddingHorizontal: spacing.gutter, gap: spacing.md, paddingTop: spacing.sm },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xs },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  filterText: { ...typography.micro, fontWeight: '700' },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: spacing.md, gap: spacing.sm },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: 999,
    flex: 1,
  },
  category: { ...typography.micro, fontWeight: '800' },
  metaGrid: { flexDirection: 'row', gap: spacing.sm },
  metaCell: { flex: 1, gap: 1 },
  metaLabel: { ...typography.micro, fontWeight: '600', fontSize: 9.5, textTransform: 'uppercase' },
  metaValue: { ...typography.micro, fontWeight: '700', fontSize: 12 },
  description: { ...typography.caption, fontSize: 13, lineHeight: 19 },
  refRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  refText: { ...typography.micro, fontWeight: '500', flex: 1, lineHeight: 16 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 999,
  },
  tagText: { ...typography.micro, fontWeight: '700', fontSize: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  removeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#FFDAD8',
  },
  removeText: { ...typography.micro, fontWeight: '800' },
});
