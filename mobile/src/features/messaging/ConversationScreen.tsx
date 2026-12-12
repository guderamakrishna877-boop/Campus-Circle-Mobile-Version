import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { getErrorMessage } from '@/api/errors';
import { downloadPrivateMedia, mediaUrl } from '@/api/media';
import { Avatar } from '@/components/ui/Avatar';
import { Button, IconButton } from '@/components/ui/Button';
import { Icon, IconName } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/States';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/Toast';
import { useHaptics } from '@/hooks/useHaptics';
import { clockTime, formatPrice, relativeTime } from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import type { ConversationInfo, Message } from '@/types/api';

const POLL_MS = 4000;
const MESSAGE_MAX = 2000;

/** In-app chat thread — cursor polling (the backend has no websockets). */
export function ConversationScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id: string }>();
  const id = String(params.id ?? '');

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [messageTarget, setMessageTarget] = useState<Message | null>(null);
  const [confirmKind, setConfirmKind] = useState<'unsend' | 'hide' | null>(null);
  const [busy, setBusy] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const cursorRef = useRef<string | null>(null);
  const listRef = useRef<FlatList<Message>>(null);

  const conversation = useQuery({
    queryKey: queryKeys.conversation(id),
    queryFn: ({ signal }) => endpoints.getConversation(id, { signal }),
    enabled: Boolean(id),
    staleTime: 15_000,
  });

  const messages = useQuery({
    queryKey: queryKeys.messages(id),
    queryFn: async ({ signal }) => {
      const rows = await endpoints.listMessages(id, undefined, { signal });
      // Arm the polling cursor at the newest timestamp we have.
      cursorRef.current = latestTimestamp(rows);
      return rows;
    },
    enabled: Boolean(id),
    staleTime: Infinity, // the polling loop owns freshness
  });

  const data = conversation.data;
  const rows = useMemo(() => messages.data ?? [], [messages.data]);

  // ---- cursor polling: merge created/changed messages into the cache -------
  const merge = useCallback(
    (fresh: Message[]) => {
      if (fresh.length === 0) return;
      queryClient.setQueryData<Message[]>(queryKeys.messages(id), (prev) => {
        const byId = new Map<string, Message>();
        (prev ?? []).forEach((m) => byId.set(m.id, m));
        fresh.forEach((m) => byId.set(m.id, m));
        return [...byId.values()].sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
        );
      });
      cursorRef.current = latestTimestamp([...fresh]);
      // A brand-new inbound message should refresh read state + list previews.
      if (fresh.some((m) => !m.is_mine && !m.is_deleted)) {
        void endpoints.markConversationRead(id).then((unread) => {
          queryClient.setQueryData(queryKeys.unreadMessages, unread);
          void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
        });
      }
    },
    [id, queryClient],
  );

  useEffect(() => {
    if (!id) return;
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      try {
        const fresh = await endpoints.listMessages(id, cursorRef.current ?? undefined);
        if (!stopped && fresh.length) merge(fresh);
      } catch {
        /* transient poll failure — next tick retries; no crash */
      }
    };
    const timer = setInterval(() => void tick(), POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [id, merge]);

  // ---- mark read on open ---------------------------------------------------
  useEffect(() => {
    if (!id || !data) return;
    if (data.unread_count > 0) {
      void endpoints.markConversationRead(id).then((unread) => {
        queryClient.setQueryData(queryKeys.unreadMessages, unread);
        void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, data?.unread_count]);

  // Keep the view pinned to the newest message.
  const lastMessageId = rows.length > 0 ? rows[rows.length - 1]?.id : null;
  useEffect(() => {
    if (lastMessageId) {
      const t = setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 60);
      return () => clearTimeout(t);
    }
  }, [lastMessageId]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending || text.length > MESSAGE_MAX) return;
    setSending(true);
    try {
      const created = await endpoints.sendMessage(id, text);
      setDraft('');
      haptics.tap();
      merge([created]);
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversation(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
    } catch (error) {
      haptics.error();
      showToast(getErrorMessage(error, 'Message not sent.'), 'error');
    } finally {
      setSending(false);
    }
  };

  const attachPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast('Photo library access is needed to send images.', 'error');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setUploadProgress(0);
      const created = await endpoints.sendMessageAttachment(
        id,
        {
          uri: asset.uri,
          name: asset.fileName ?? `chat-${Date.now()}.jpg`,
          type: asset.mimeType ?? 'image/jpeg',
        },
        'image',
        { onUploadProgress: setUploadProgress },
      );
      haptics.success();
      merge([created]);
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversation(id) });
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not send the photo.'), 'error');
    } finally {
      setUploadProgress(null);
    }
  };

  const runMessageAction = async () => {
    if (!messageTarget || !confirmKind) return;
    setBusy(true);
    try {
      const updated = await endpoints.deleteMessage(
        id,
        messageTarget.id,
        confirmKind === 'unsend' ? 'everyone' : 'me',
      );
      if (updated) merge([updated]);
      else {
        // tombstone for "everyone" scope may be dropped for non-senders
        queryClient.setQueryData<Message[]>(queryKeys.messages(id), (prev) =>
          (prev ?? []).filter((m) => m.id !== messageTarget.id),
        );
      }
      haptics.success();
      showToast(confirmKind === 'unsend' ? 'Message unsent' : 'Message removed', 'success');
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not update the message.'), 'error');
    } finally {
      setBusy(false);
      setConfirmKind(null);
      setMessageTarget(null);
    }
  };

  const blocked = data?.blocked_me ?? false;
  const iBlocked = data?.is_blocked_by_me ?? false;
  const inputDisabled = blocked || iBlocked || Boolean(uploadProgress !== null);

  if (conversation.isLoading && !data) {
    return (
      <View style={[styles.root, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Skeleton width={40} height={40} radius={20} />
          <Skeleton width={140} height={18} />
        </View>
        <View style={styles.loadingThread}>
          <Skeleton width="65%" height={54} radius={18} />
          <Skeleton width="55%" height={54} radius={18} style={{ alignSelf: 'flex-end' }} />
          <Skeleton width="70%" height={54} radius={18} />
        </View>
      </View>
    );
  }

  if (!data) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
        <Icon name="chatbubble-ellipses-outline" size={40} color={theme.colors.textTertiary} />
        <Text style={[styles.errorTitle, { color: theme.colors.text }]}>
          Conversation unavailable
        </Text>
        <Text style={[styles.errorCopy, { color: theme.colors.textSecondary }]}>
          {messages.isError || conversation.isError
            ? getErrorMessage(messages.error ?? conversation.error)
            : 'It may have been deleted.'}
        </Text>
        <Button
          title="Back to messages"
          variant="ghost"
          fullWidth={false}
          onPress={() => router.replace('/(tabs)/messages')}
          style={{ marginTop: spacing.lg }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {/* ---- header ---- */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm, borderBottomColor: theme.colors.border }]}>
        <IconButton
          name="chevron-back"
          variant="soft"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/messages'))}
          accessibilityLabel="Go back"
        />
        <Pressable
          style={styles.headerUser}
          onPress={() =>
            router.push({ pathname: '/user/[id]', params: { id: data.other_user.id } })
          }
        >
          <Avatar
            uri={data.other_user.profile_image_url}
            name={data.other_user.full_name}
            size={36}
            verified={data.other_user.is_verified}
          />
          <View style={styles.flex}>
            <Text style={[styles.headerName, { color: theme.colors.text }]} numberOfLines={1}>
              {data.other_user.full_name}
            </Text>
            <Text style={[styles.headerSub, { color: theme.colors.textTertiary }]}>
              {data.is_muted ? 'Muted · ' : ''}Tap for profile
            </Text>
          </View>
        </Pressable>
        <IconButton
          name="information-circle-outline"
          variant="soft"
          onPress={() => setInfoOpen(true)}
          accessibilityLabel="Conversation info"
        />
      </View>

      {/* ---- listing context ---- */}
      {data.listing ? (
        <Pressable
          onPress={() =>
            router.push({ pathname: '/listing/[id]', params: { id: data.listing!.id } })
          }
          style={[styles.listingBar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
        >
          {data.listing.primary_image_url ? (
            <Image
              source={{ uri: mediaUrl(data.listing.primary_image_url) ?? undefined }}
              style={styles.listingThumb}
              contentFit="cover"
            />
          ) : (
            <View style={[styles.listingThumb, styles.listingThumbFallback]}>
              <Icon name="cube-outline" size={18} color={theme.colors.textTertiary} />
            </View>
          )}
          <View style={styles.flex}>
            <Text style={[styles.listingTitle, { color: theme.colors.text }]} numberOfLines={1}>
              {data.listing.title}
            </Text>
            <Text style={[styles.listingPrice, { color: theme.colors.primary }]}>
              {formatPrice(data.listing.price)}
            </Text>
          </View>
          {data.listing.status === 'SOLD' ? (
            <View style={[styles.soldTag, { backgroundColor: theme.colors.dangerSoft }]}>
              <Text style={[styles.soldTagText, { color: theme.colors.danger }]}>SOLD</Text>
            </View>
          ) : null}
          <Icon name="chevron-forward" size={16} color={theme.colors.textTertiary} />
        </Pressable>
      ) : null}

      {(blocked || iBlocked) && (
        <View
          style={[
            styles.blockBanner,
            { backgroundColor: blocked ? theme.colors.dangerSoft : theme.colors.warningSoft },
          ]}
        >
          <Icon
            name={blocked ? 'ban-outline' : 'hand-left-outline'}
            size={15}
            color={blocked ? theme.colors.danger : theme.colors.warning}
          />
          <Text
            style={[
              styles.blockText,
              { color: blocked ? theme.colors.danger : theme.colors.warning },
            ]}
          >
            {blocked
              ? `${data.other_user.full_name} can’t receive your messages.`
              : `You blocked ${data.other_user.full_name}. Unblock to chat again.`}
          </Text>
          {iBlocked ? (
            <Pressable
              onPress={async () => {
                try {
                  await endpoints.unblockUser(data.other_user.id);
                  await queryClient.invalidateQueries({ queryKey: queryKeys.conversation(id) });
                  await queryClient.invalidateQueries({ queryKey: ['me', 'blocks'] });
                  showToast('Unblocked', 'success');
                } catch (error) {
                  showToast(getErrorMessage(error), 'error');
                }
              }}
              hitSlop={8}
            >
              <Text style={[styles.blockAction, { color: theme.colors.warning }]}>Unblock</Text>
            </Pressable>
          ) : null}
        </View>
      )}

      {/* ---- thread ---- */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + 56}
      >
        <FlatList
          ref={listRef}
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.thread}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            messages.isLoading ? (
              <View style={styles.loadingThread}>
                <Skeleton width="60%" height={52} radius={18} />
                <Skeleton width="50%" height={52} radius={18} style={{ alignSelf: 'flex-end' }} />
              </View>
            ) : (
              <View style={styles.emptyThread}>
                <Icon name="hand-right-outline" size={34} color={theme.colors.textTertiary} />
                <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>
                  Say hello to {data.other_user.full_name.split(' ')[0]}
                </Text>
                <Text style={[styles.emptyCopy, { color: theme.colors.textSecondary }]}>
                  Keep the chat on Campus Circle — it’s safer and keeps context about the item.
                </Text>
              </View>
            )
          }
          renderItem={({ item }) => (
            <MessageBubble
              message={item}
              mine={item.is_mine}
              onLongPress={() => {
                if (item.is_deleted) return;
                setMessageTarget(item);
              }}
            />
          )}
        />

        {/* ---- composer ---- */}
        <View
          style={[
            styles.composer,
            {
              paddingBottom: Math.max(insets.bottom, spacing.md),
              borderTopColor: theme.colors.border,
              backgroundColor: theme.colors.tabBar,
            },
          ]}
        >
          {uploadProgress !== null ? (
            <View style={styles.uploadRow}>
              <ProgressBar progress={uploadProgress} showLabel />
            </View>
          ) : null}
          <View style={styles.composerRow}>
            <IconButton
              name="image-outline"
              variant="soft"
              onPress={() => void attachPhoto()}
              disabled={inputDisabled}
              accessibilityLabel="Send a photo"
              style={inputDisabled ? styles.disabled : undefined}
            />
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={
                blocked
                  ? 'They can’t receive messages'
                  : iBlocked
                    ? 'Unblock to send messages'
                    : 'Type a message…'
              }
              placeholderTextColor={theme.colors.textTertiary}
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surfaceSunken,
                  color: theme.colors.text,
                  borderColor: theme.colors.border,
                },
              ]}
              multiline
              maxLength={MESSAGE_MAX}
              editable={!inputDisabled}
              accessibilityLabel="Message text"
            />
            <Pressable
              onPress={() => void send()}
              disabled={!draft.trim() || sending || inputDisabled}
              accessibilityRole="button"
              accessibilityLabel="Send message"
              style={({ pressed }) => [
                styles.sendBtn,
                {
                  backgroundColor:
                    !draft.trim() || sending || inputDisabled
                      ? theme.colors.surfaceSunken
                      : pressed
                        ? theme.colors.primaryPressed
                        : theme.colors.primary,
                  transform: pressed ? [{ scale: 0.94 }] : [],
                },
              ]}
            >
              {sending ? (
                <ActivityIndicator color={theme.colors.textTertiary} size="small" />
              ) : (
                <Icon
                  name="arrow-up"
                  size={20}
                  color={
                    !draft.trim() || inputDisabled ? theme.colors.textTertiary : '#FFFFFF'
                  }
                />
              )}
            </Pressable>
          </View>
          {draft.length > MESSAGE_MAX - 100 ? (
            <Text style={[styles.counter, { color: theme.colors.textTertiary }]}>
              {draft.length}/{MESSAGE_MAX}
            </Text>
          ) : null}
        </View>
      </KeyboardAvoidingView>

      {/* ---- message actions ---- */}
      <ConfirmDialog
        visible={messageTarget !== null}
        title="Message options"
        message={
          messageTarget
            ? messageTarget.is_mine
              ? 'Unsend removes it for everyone, or delete it only from your view.'
              : 'Delete this message from your view only?'
            : undefined
        }
        confirmLabel={messageTarget?.is_mine ? 'Unsend for everyone' : 'Delete for me'}
        cancelLabel="Keep"
        tone="danger"
        icon="trash-outline"
        loading={busy}
        onConfirm={() => {
          const kind = messageTarget?.is_mine ? 'unsend' : 'hide';
          setMessageTarget(null);
          setConfirmKind(kind);
        }}
        onCancel={() => setMessageTarget(null)}
      />
      <ConfirmDialog
        visible={confirmKind !== null}
        title={confirmKind === 'unsend' ? 'Unsend this message?' : 'Delete this message?'}
        message={
          confirmKind === 'unsend'
            ? 'Everyone in the conversation will see it marked as unsent.'
            : 'It will be hidden from your conversation only.'
        }
        confirmLabel={confirmKind === 'unsend' ? 'Unsend' : 'Delete'}
        tone="danger"
        loading={busy}
        onConfirm={() => void runMessageAction()}
        onCancel={() => setConfirmKind(null)}
      />

      <ConversationInfoSheet
        visible={infoOpen}
        conversationId={id}
        onClose={() => setInfoOpen(false)}
      />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Message bubble
// ---------------------------------------------------------------------------
function MessageBubble({
  message,
  mine,
  onLongPress,
}: {
  message: Message;
  mine: boolean;
  onLongPress: () => void;
}) {
  const theme = useTheme();

  if (message.is_deleted) {
    return (
      <View style={[styles.bubbleRow, mine ? styles.rowMine : styles.rowTheirs]}>
        <View style={[styles.bubble, { backgroundColor: theme.colors.surfaceSunken }]}>
          <Text style={[styles.deletedText, { color: theme.colors.textTertiary }]}>
            <Icon name="ban-outline" size={12} color={theme.colors.textTertiary} />{' '}
            {mine ? 'You unsent this message' : 'Message unsent'}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <Pressable
      onLongPress={onLongPress}
      delayLongPress={350}
      accessibilityHint="Long press for message options"
      style={[styles.bubbleRow, mine ? styles.rowMine : styles.rowTheirs]}
    >
      <View
        style={[
          styles.bubble,
          mine
            ? { backgroundColor: theme.colors.bubbleMine, borderBottomRightRadius: 6 }
            : { backgroundColor: theme.colors.bubbleTheirs, borderBottomLeftRadius: 6 },
        ]}
      >
        {message.message_type === 'image' && message.media_url ? (
          <MessageImage url={message.media_url} />
        ) : (
          <Text
            style={[
              styles.bubbleText,
              { color: mine ? '#FFFFFF' : theme.colors.text },
            ]}
          >
            {message.text}
          </Text>
        )}
        <View style={styles.bubbleMeta}>
          <Text
            style={[
              styles.bubbleTime,
              { color: mine ? 'rgba(255,255,255,0.75)' : theme.colors.textTertiary },
            ]}
          >
            {clockTime(message.created_at)}
          </Text>
          {mine ? (
            <Icon
              name={message.is_seen ? 'checkmark-done' : 'checkmark'}
              size={13}
              color={message.is_seen ? '#A5F3FC' : 'rgba(255,255,255,0.75)'}
            />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

/** Private image message — fetched with the bearer token into the cache. */
function MessageImage({ url }: { url: string }) {
  const theme = useTheme();
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    downloadPrivateMedia(url)
      .then((local) => {
        if (alive) setUri(local);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [url]);

  if (failed) {
    return (
      <View style={[styles.imageMsg, { backgroundColor: theme.colors.surfaceSunken }]}>
        <Icon name="image-outline" size={26} color={theme.colors.textTertiary} />
        <Text style={[styles.imageFailed, { color: theme.colors.textTertiary }]}>
          Image unavailable
        </Text>
      </View>
    );
  }

  if (!uri) {
    return <Skeleton width={200} height={150} radius={14} />;
  }

  return <Image source={{ uri }} style={styles.imageMsg} contentFit="cover" />;
}

// ---------------------------------------------------------------------------
// Conversation info sheet
// ---------------------------------------------------------------------------
function ConversationInfoSheet({
  visible,
  conversationId,
  onClose,
}: {
  visible: boolean;
  conversationId: string;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const info = useQuery({
    queryKey: queryKeys.conversationInfo(conversationId),
    queryFn: ({ signal }) => endpoints.getConversationInfo(conversationId, { signal }),
    enabled: visible,
    staleTime: 30_000,
  });

  const [confirm, setConfirm] = useState<'mute' | 'block' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);

  const data: ConversationInfo | undefined = info.data;

  const act = async () => {
    if (!data || !confirm) return;
    setBusy(true);
    try {
      if (confirm === 'mute') {
        if (data.is_muted) await endpoints.unmuteConversation(conversationId);
        else await endpoints.muteConversation(conversationId);
        showToast(data.is_muted ? 'Conversation unmuted' : 'Conversation muted', 'success');
      } else if (confirm === 'block') {
        if (data.is_blocked_by_me) {
          await endpoints.unblockUser(data.other_user.id);
          showToast('Unblocked', 'success');
        } else {
          await endpoints.blockUser(data.other_user.id);
          showToast(`${data.other_user.full_name} blocked`, 'success');
        }
        await queryClient.invalidateQueries({ queryKey: ['me', 'blocks'] });
      } else if (confirm === 'delete') {
        await endpoints.deleteConversation(conversationId);
        showToast('Conversation deleted', 'success');
        onClose();
        router.replace('/(tabs)/messages');
      }
      await queryClient.invalidateQueries({ queryKey: queryKeys.conversation(conversationId) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      await queryClient.invalidateQueries({ queryKey: queryKeys.conversationInfo(conversationId) });
    } catch (error) {
      showToast(getErrorMessage(error), 'error');
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={[styles.sheetBackdrop, { backgroundColor: theme.colors.overlay }]} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: theme.colors.surfaceRaised, paddingBottom: insets.bottom + spacing.lg },
          ]}
          onPress={() => {}}
        >
          <View style={[styles.grabber, { backgroundColor: theme.colors.borderStrong }]} />
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>Conversation info</Text>
            <IconButton name="close" variant="soft" onPress={onClose} accessibilityLabel="Close" />
          </View>

          {info.isLoading || !data ? (
            <View style={styles.sheetLoading}>
              <Skeleton height={70} radius={16} />
              <Skeleton height={46} radius={16} />
              <Skeleton height={46} radius={16} />
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: spacing.lg }}>
              <View style={styles.infoUser}>
                <Avatar
                  uri={data.other_user.profile_image_url}
                  name={data.other_user.full_name}
                  size={64}
                  verified={data.other_user.is_verified}
                />
                <Text style={[styles.infoName, { color: theme.colors.text }]}>
                  {data.other_user.full_name}
                </Text>
                <Text style={[styles.infoMeta, { color: theme.colors.textSecondary }]}>
                  {[data.college_name, data.member_since ? `joined ${relativeTime(data.member_since)}` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>

              <View style={[styles.infoStats, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <InfoStat label="Listings" value={String(data.active_listings)} />
                <InfoStat label="Sold" value={String(data.listings_sold)} />
                <InfoStat label="Messages" value={String(data.message_count)} />
                <InfoStat
                  label="Shared media"
                  value={String(data.shared_media_total)}
                />
              </View>

              {data.shared_media.length > 0 ? (
                <View>
                  <Text style={[styles.infoSection, { color: theme.colors.textSecondary }]}>
                    Shared photos
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
                    {data.shared_media.slice(0, 12).map((media) => (
                      <SharedMediaThumb key={media.id} url={media.media_url} />
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              <View style={{ gap: spacing.sm }}>
                <InfoAction
                  icon={data.is_muted ? 'notifications-outline' : 'notifications-off-outline'}
                  label={data.is_muted ? 'Unmute notifications' : 'Mute notifications'}
                  onPress={() => setConfirm('mute')}
                />
                <InfoAction
                  icon={data.is_blocked_by_me ? 'lock-open-outline' : 'ban-outline'}
                  label={data.is_blocked_by_me ? `Unblock ${data.other_user.full_name}` : 'Block this student'}
                  tone="danger"
                  onPress={() => setConfirm('block')}
                />
                <InfoAction
                  icon="trash-outline"
                  label="Delete conversation for me"
                  tone="danger"
                  onPress={() => setConfirm('delete')}
                />
                <InfoAction
                  icon="flag-outline"
                  label="Report a problem"
                  tone="danger"
                  onPress={() => {
                    onClose();
                    router.push({
                      pathname: '/reports',
                      params: { user: data.other_user.id, name: data.other_user.full_name },
                    });
                  }}
                />
              </View>
            </ScrollView>
          )}
        </Pressable>
      </Pressable>

      <ConfirmDialog
        visible={confirm !== null}
        title={
          confirm === 'mute'
            ? data?.is_muted
              ? 'Unmute this conversation?'
              : 'Mute this conversation?'
            : confirm === 'block'
              ? data?.is_blocked_by_me
                ? 'Unblock this student?'
                : `Block ${data?.other_user.full_name ?? 'this student'}?`
              : 'Delete this conversation?'
        }
        message={
          confirm === 'block' && data && !data.is_blocked_by_me
            ? 'You won’t be able to message each other, and their listings hide from your feed. You can unblock later in Settings.'
            : confirm === 'delete'
              ? 'The chat disappears from your list. The other student keeps their copy.'
              : undefined
        }
        confirmLabel={confirm === 'delete' ? 'Delete' : 'Confirm'}
        tone="danger"
        loading={busy}
        onConfirm={() => void act()}
        onCancel={() => setConfirm(null)}
      />
    </Modal>
  );
}

function InfoStat({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.infoStat}>
      <Text style={[styles.infoStatValue, { color: theme.colors.text }]}>{value}</Text>
      <Text style={[styles.infoStatLabel, { color: theme.colors.textTertiary }]}>{label}</Text>
    </View>
  );
}

function InfoAction({
  icon,
  label,
  tone = 'default',
  onPress,
}: {
  icon: IconName;
  label: string;
  tone?: 'default' | 'danger';
  onPress: () => void;
}) {
  const theme = useTheme();
  const color = tone === 'danger' ? theme.colors.danger : theme.colors.text;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.infoAction,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Icon name={icon} size={19} color={color} />
      <Text style={[styles.infoActionLabel, { color }]}>{label}</Text>
      <Icon name="chevron-forward" size={16} color={theme.colors.textTertiary} />
    </Pressable>
  );
}

function SharedMediaThumb({ url }: { url: string }) {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    downloadPrivateMedia(url)
      .then((local) => alive && setUri(local))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);
  return uri ? (
    <Image source={{ uri }} style={styles.sharedMedia} contentFit="cover" />
  ) : (
    <Skeleton width={72} height={72} radius={12} />
  );
}

function latestTimestamp(messages: Message[]): string | null {
  let latest: number | null = null;
  for (const m of messages) {
    for (const value of [m.updated_at, m.created_at]) {
      if (!value) continue;
      const t = new Date(value).getTime();
      if (!Number.isNaN(t) && (latest === null || t > latest)) latest = t;
    }
  }
  return latest ? new Date(latest).toISOString() : null;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.sm },
  errorTitle: { ...typography.h2, marginTop: spacing.sm },
  errorCopy: { ...typography.body, textAlign: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerUser: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerName: { ...typography.bodyStrong, fontWeight: '700' },
  headerSub: { ...typography.micro, fontWeight: '500', marginTop: 1 },
  loadingThread: { padding: spacing.xl, gap: spacing.lg },
  listingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.gutter,
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  listingThumb: { width: 42, height: 42, borderRadius: 10 },
  listingThumbFallback: {
    backgroundColor: '#EDEFF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listingTitle: { ...typography.caption, fontWeight: '600' },
  listingPrice: { ...typography.label, fontWeight: '800', marginTop: 1 },
  soldTag: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: 999 },
  soldTagText: { ...typography.micro, fontWeight: '800' },
  blockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.gutter,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  blockText: { ...typography.caption, flex: 1, fontWeight: '600' },
  blockAction: { ...typography.label, fontWeight: '800' },
  thread: { padding: spacing.gutter, gap: spacing.sm, flexGrow: 1 },
  emptyThread: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.huge,
  },
  emptyTitle: { ...typography.h3, textAlign: 'center' },
  emptyCopy: { ...typography.caption, textAlign: 'center', lineHeight: 19 },
  bubbleRow: { flexDirection: 'row', marginVertical: 2 },
  rowMine: { justifyContent: 'flex-end' },
  rowTheirs: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 18,
  },
  bubbleText: { ...typography.body, lineHeight: 21 },
  bubbleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-end',
    marginTop: 4,
  },
  bubbleTime: { ...typography.micro, fontWeight: '500', fontSize: 10 },
  deletedText: { ...typography.caption, fontStyle: 'italic', fontSize: 12.5 },
  imageMsg: { width: 200, height: 150, borderRadius: 14, backgroundColor: '#EDEFF5' },
  imageFailed: { ...typography.micro, marginTop: 6, fontWeight: '600' },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  uploadRow: { paddingHorizontal: spacing.xs },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  disabled: { opacity: 0.45 },
  input: {
    flex: 1,
    ...typography.body,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counter: { ...typography.micro, textAlign: 'right', fontWeight: '500' },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    maxHeight: '88%',
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: spacing.md },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  sheetTitle: { ...typography.h2 },
  sheetLoading: { gap: spacing.md, paddingBottom: spacing.xl },
  infoUser: { alignItems: 'center', gap: spacing.xs },
  infoName: { ...typography.h2, marginTop: spacing.sm },
  infoMeta: { ...typography.caption, fontSize: 13 },
  infoStats: {
    flexDirection: 'row',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.md,
  },
  infoStat: { flex: 1, alignItems: 'center', gap: 2 },
  infoStatValue: { ...typography.h3 },
  infoStatLabel: { ...typography.micro, fontWeight: '500' },
  infoSection: { ...typography.label, marginBottom: spacing.sm },
  sharedMedia: { width: 72, height: 72, borderRadius: 12, backgroundColor: '#EDEFF5' },
  infoAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  infoActionLabel: { ...typography.bodyStrong, flex: 1, fontWeight: '600' },
});
