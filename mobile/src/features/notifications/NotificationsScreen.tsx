import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { getErrorMessage } from '@/api/errors';
import { mediaUrl } from '@/api/media';
import { Avatar, Chip } from '@/components/ui/Avatar';
import { IconButton } from '@/components/ui/Button';
import { Icon, IconName } from '@/components/ui/Icon';
import { AppHeader } from '@/components/ui/Screen';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/Toast';
import { relativeTime } from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import type { AppNotification } from '@/types/api';

const PAGE_SIZE = 30;

type Filter = 'all' | 'unread' | 'new_message' | 'listing_favorited' | 'report_update';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'new_message', label: 'Messages' },
  { key: 'listing_favorited', label: 'Saves' },
  { key: 'report_update', label: 'Reports' },
];

const TYPE_META: Record<string, { icon: IconName; tone: 'primary' | 'success' | 'warning' | 'danger' | 'info' }> = {
  new_message: { icon: 'chatbubble-outline', tone: 'primary' },
  listing_favorited: { icon: 'heart', tone: 'danger' },
  report_update: { icon: 'shield-checkmark-outline', tone: 'success' },
};

/** Notification center — filters, deep links, mark read, delete. */
export function NotificationsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>('all');
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const notifications = useInfiniteQuery({
    queryKey: queryKeys.notifications({ filter }),
    queryFn: ({ pageParam, signal }) =>
      endpoints.listNotifications(
        {
          unread_only: filter === 'unread' || undefined,
          type: filter === 'all' || filter === 'unread' ? undefined : [filter],
          limit: PAGE_SIZE,
          offset: pageParam,
        },
        { signal },
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((n, page) => n + page.items.length, 0);
      return loaded < lastPage.total ? loaded : undefined;
    },
    staleTime: 10_000,
  });

  const items = useMemo(
    () => notifications.data?.pages.flatMap((page) => page.items) ?? [],
    [notifications.data],
  );
  const unread = notifications.data?.pages[0]?.unread ?? 0;

  const refreshCounts = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.unreadNotifications });
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
  };

  const markRead = useMutation({
    mutationFn: (id: string) => endpoints.markNotificationRead(id),
    onSuccess: (counts) => {
      queryClient.setQueryData(queryKeys.unreadNotifications, counts);
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      refreshCounts();
    },
    onError: (error) => showToast(getErrorMessage(error), 'error'),
  });

  const markAll = useMutation({
    mutationFn: () => endpoints.markAllNotificationsRead(),
    onSuccess: (counts) => {
      queryClient.setQueryData(queryKeys.unreadNotifications, counts);
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      refreshCounts();
      showToast('All notifications marked as read', 'success');
    },
    onError: (error) => showToast(getErrorMessage(error), 'error'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => endpoints.deleteNotification(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      refreshCounts();
    },
    onError: (error) => showToast(getErrorMessage(error), 'error'),
  });

  const openNotification = (notification: AppNotification) => {
    if (!notification.is_read) markRead.mutate(notification.id);
    if (notification.listing_id) {
      router.push({ pathname: '/listing/[id]', params: { id: notification.listing_id } });
    } else if (notification.conversation_id) {
      router.push({
        pathname: '/conversation/[id]',
        params: { id: notification.conversation_id },
      });
    } else if (notification.type === 'report_update') {
      router.push('/reports');
    }
  };

  const clearAll = async () => {
    setClearing(true);
    try {
      await endpoints.deleteAllNotifications();
      showToast('Notifications cleared', 'success');
      setClearOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      refreshCounts();
    } catch (error) {
      showToast(getErrorMessage(error), 'error');
      setClearOpen(false);
    } finally {
      setClearing(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View style={{ paddingTop: insets.top + spacing.xs }}>
        <AppHeader
          title="Notifications"
          subtitle={unread > 0 ? `${unread} unread` : 'You’re all caught up'}
          right={
            unread > 0 ? (
              <IconButton
                name="checkmark-done-outline"
                variant="soft"
                onPress={() => markAll.mutate()}
                disabled={markAll.isPending}
                accessibilityLabel="Mark all as read"
              />
            ) : items.length > 0 ? (
              <IconButton
                name="trash-outline"
                variant="soft"
                color={theme.colors.danger}
                onPress={() => setClearOpen(true)}
                accessibilityLabel="Clear all notifications"
              />
            ) : undefined
          }
        />
      </View>

      <FlatList
        data={items}
        contentContainerStyle={[styles.list, { paddingBottom: spacing.huge }]}
        refreshControl={
          <RefreshControl
            refreshing={notifications.isRefetching && !notifications.isLoading}
            onRefresh={() => void notifications.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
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
        }
        ListEmptyComponent={
          notifications.isLoading ? (
            <View style={styles.skeletons}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={styles.skeletonRow}>
                  <Skeleton width={44} height={44} radius={22} />
                  <View style={styles.flex}>
                    <Skeleton width="80%" height={14} />
                    <Skeleton width="50%" height={12} style={{ marginTop: 8 }} />
                  </View>
                </View>
              ))}
            </View>
          ) : notifications.isError ? (
            <ErrorState
              title="Couldn’t load notifications"
              message={getErrorMessage(notifications.error)}
              onRetry={() => void notifications.refetch()}
            />
          ) : (
            <EmptyState
              icon="notifications-outline"
              title={filter === 'unread' ? 'No unread notifications' : 'Nothing here yet'}
              message={
                filter === 'unread'
                  ? 'Every notification has been read.'
                  : 'Saves, messages and report updates will show up here.'
              }
            />
          )
        }
        renderItem={({ item }) => {
          const meta = TYPE_META[item.type] ?? { icon: 'notifications-outline' as IconName, tone: 'info' as const };
          return (
            <Pressable
              onPress={() => openNotification(item)}
              onLongPress={() => remove.mutate(item.id)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.row,
                {
                  backgroundColor: item.is_read ? theme.colors.surface : theme.colors.primarySoft,
                  borderColor: theme.colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <View style={[styles.rowIcon, { backgroundColor: theme.colors.surface }]}>
                {item.actor ? (
                  <Avatar
                    uri={item.actor.profile_image_url}
                    name={item.actor.full_name}
                    size={40}
                    verified={item.actor.is_verified}
                  />
                ) : (
                  <Icon
                    name={meta.icon}
                    size={19}
                    color={
                      meta.tone === 'danger'
                        ? theme.colors.danger
                        : meta.tone === 'success'
                          ? theme.colors.success
                          : theme.colors.primary
                    }
                  />
                )}
              </View>

              <View style={styles.flex}>
                <Text style={[styles.rowText, { color: theme.colors.text }]} numberOfLines={3}>
                  {item.message ?? 'You have a new notification'}
                </Text>
                <View style={styles.rowMeta}>
                  <Text style={[styles.rowTime, { color: theme.colors.textTertiary }]}>
                    {relativeTime(item.created_at)}
                  </Text>
                  {!item.is_read ? (
                    <View style={[styles.unreadDot, { backgroundColor: theme.colors.primary }]} />
                  ) : null}
                </View>
              </View>

              {item.listing?.primary_image_url ? (
                <View style={[styles.thumb, { backgroundColor: theme.colors.surfaceSunken }]}>
                  <ThumbImage url={item.listing.primary_image_url} />
                </View>
              ) : (
                <Icon name="chevron-forward" size={16} color={theme.colors.textTertiary} />
              )}
            </Pressable>
          );
        }}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (notifications.hasNextPage && !notifications.isFetchingNextPage) {
            void notifications.fetchNextPage();
          }
        }}
        ListFooterComponent={
          notifications.isFetchingNextPage ? (
            <View style={styles.footer}>
              <Skeleton height={72} radius={16} />
            </View>
          ) : undefined
        }
      />

      <ConfirmDialog
        visible={clearOpen}
        title="Clear all notifications?"
        message="This removes every notification from your list. Conversations and reports are not affected."
        confirmLabel="Clear all"
        tone="danger"
        loading={clearing}
        onConfirm={() => void clearAll()}
        onCancel={() => setClearOpen(false)}
      />
    </View>
  );
}

function ThumbImage({ url }: { url: string }) {
  const uri = mediaUrl(url);
  if (!uri) return null;
  return <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  list: { paddingHorizontal: spacing.gutter, gap: spacing.md },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xs },
  skeletons: { gap: spacing.lg, paddingTop: spacing.md },
  skeletonRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { ...typography.caption, fontSize: 13.5, lineHeight: 19, fontWeight: '500' },
  rowMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 4 },
  rowTime: { ...typography.micro, fontWeight: '500' },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
  thumb: { width: 40, height: 40, borderRadius: 10, overflow: 'hidden' },
  footer: { paddingTop: spacing.sm },
});
