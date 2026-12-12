import { Image } from 'expo-image';
import { router } from 'expo-router';
import React from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { getErrorMessage } from '@/api/errors';
import { mediaUrl } from '@/api/media';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';
import { relativeTime } from '@/utils/formatters';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import type { Conversation } from '@/types/api';

const LIST_POLL_MS = 20_000;

/** Conversation list — polled every 20 s while signed in (web parity). */
export function MessagesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const conversations = useQuery({
    queryKey: queryKeys.conversations,
    queryFn: ({ signal }) => endpoints.listConversations({ signal }),
    refetchInterval: LIST_POLL_MS,
    staleTime: 10_000,
  });

  const items = conversations.data ?? [];

  const preview = (conversation: Conversation) => {
    const last = conversation.last_message;
    if (!last || last.is_deleted || last.text === null) {
      return last?.is_deleted ? 'Message unsent' : 'Say hi 👋';
    }
    const mine = last.sender_id === user?.id;
    return `${mine ? 'You: ' : ''}${last.text}`;
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View style={{ paddingTop: insets.top + spacing.xs }}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: theme.colors.text }]}>Messages</Text>
            <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
              {conversations.isLoading
                ? 'Loading conversations…'
                : items.length
                  ? `${items.length} conversation${items.length === 1 ? '' : 's'}`
                  : 'Chats about your listings live here'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Explore marketplace"
            onPress={() => router.push('/(tabs)/explore')}
            style={[styles.headerBtn, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
          >
            <Icon name="search-outline" size={20} color={theme.colors.text} />
          </Pressable>
        </View>
      </View>

      <FlatList
        data={items}
        contentContainerStyle={[styles.list, { paddingBottom: spacing.huge }]}
        refreshControl={
          <RefreshControl
            refreshing={conversations.isRefetching && !conversations.isLoading}
            onRefresh={() => void conversations.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          conversations.isLoading ? (
            <View style={styles.skeletons}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={styles.skeletonRow}>
                  <Skeleton width={52} height={52} radius={26} />
                  <View style={styles.flex}>
                    <Skeleton width="45%" height={15} />
                    <Skeleton width="75%" height={13} style={{ marginTop: 8 }} />
                  </View>
                </View>
              ))}
            </View>
          ) : conversations.isError ? (
            <ErrorState
              title="Couldn’t load conversations"
              message={getErrorMessage(conversations.error)}
              onRetry={() => void conversations.refetch()}
            />
          ) : (
            <EmptyState
              icon="chatbubbles-outline"
              title="No conversations yet"
              message="Contact a seller from any listing and the chat will appear here."
              actionLabel="Browse marketplace"
              onAction={() => router.push('/(tabs)/explore')}
            />
          )
        }
        renderItem={({ item }) => {
          const unread = item.unread_count > 0;
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/conversation/[id]', params: { id: item.id } })}
              accessibilityRole="button"
              accessibilityLabel={`Conversation with ${item.other_user.full_name}`}
              style={({ pressed }) => [
                styles.row,
                {
                  backgroundColor: unread ? theme.colors.primarySoft : theme.colors.surface,
                  borderColor: theme.colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Avatar
                uri={item.other_user.profile_image_url}
                name={item.other_user.full_name}
                size={52}
                verified={item.other_user.is_verified}
              />
              <View style={styles.flex}>
                <View style={styles.rowTop}>
                  <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>
                    {item.other_user.full_name}
                  </Text>
                  <Text style={[styles.time, { color: theme.colors.textTertiary }]}>
                    {relativeTime(item.updated_at)}
                  </Text>
                </View>
                <View style={styles.rowBottom}>
                  <Text
                    style={[
                      styles.preview,
                      {
                        color: unread ? theme.colors.text : theme.colors.textSecondary,
                        fontWeight: unread ? '600' : '400',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {item.listing ? `${item.listing.title} · ` : ''}
                    {preview(item)}
                  </Text>
                  {unread ? (
                    <View style={[styles.unreadDot, { backgroundColor: theme.colors.primary }]}>
                      <Text style={styles.unreadText}>
                        {item.unread_count > 9 ? '9+' : item.unread_count}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.tagRow}>
                  {item.is_muted ? (
                    <View style={[styles.tag, { backgroundColor: theme.colors.surfaceSunken }]}>
                      <Icon name="notifications-off-outline" size={11} color={theme.colors.textTertiary} />
                      <Text style={[styles.tagText, { color: theme.colors.textTertiary }]}>Muted</Text>
                    </View>
                  ) : null}
                  {item.is_blocked_by_me ? (
                    <View style={[styles.tag, { backgroundColor: theme.colors.dangerSoft }]}>
                      <Icon name="ban-outline" size={11} color={theme.colors.danger} />
                      <Text style={[styles.tagText, { color: theme.colors.danger }]}>You blocked them</Text>
                    </View>
                  ) : null}
                  {item.blocked_me ? (
                    <View style={[styles.tag, { backgroundColor: theme.colors.warningSoft }]}>
                      <Icon name="hand-left-outline" size={11} color={theme.colors.warning} />
                      <Text style={[styles.tagText, { color: theme.colors.warning }]}>Unavailable</Text>
                    </View>
                  ) : null}
                </View>
              </View>
              {item.listing?.primary_image_url ? (
                <Image
                  source={{ uri: mediaUrl(item.listing.primary_image_url) ?? undefined }}
                  style={styles.listingThumb}
                  contentFit="cover"
                />
              ) : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  title: { ...typography.title },
  subtitle: { ...typography.caption, fontSize: 13, marginTop: 3 },
  headerBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  list: { paddingHorizontal: spacing.gutter, gap: spacing.md, paddingTop: spacing.sm },
  skeletons: { gap: spacing.lg, paddingTop: spacing.md },
  skeletonRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  name: { ...typography.bodyStrong, fontWeight: '700', flex: 1 },
  time: { ...typography.micro, fontWeight: '500' },
  rowBottom: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 3 },
  preview: { ...typography.caption, fontSize: 13, flex: 1 },
  unreadDot: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  tagRow: { flexDirection: 'row', gap: 6, marginTop: 5, flexWrap: 'wrap' },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  tagText: { ...typography.micro, fontSize: 10, fontWeight: '600' },
  listingThumb: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#EDEFF5',
  },
});
