import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { ApiError, getErrorMessage } from '@/api/errors';
import { mediaUrl } from '@/api/media';
import { Avatar, Badge } from '@/components/ui/Avatar';
import { Button, IconButton } from '@/components/ui/Button';
import { Icon, IconName } from '@/components/ui/Icon';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { SectionTitle } from '@/components/ui/Screen';
import { useToast } from '@/components/feedback/Toast';
import { useFavorite } from '@/hooks/useFavorite';
import { useHaptics } from '@/hooks/useHaptics';
import { ListingCard } from '@/features/marketplace/ListingCard';
import {
  CONDITION_LABELS,
  formatPrice,
  fullTime,
  pluralize,
  relativeTime,
} from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/** Premium product detail — gallery, price, seller, trust, contact. */
export function ListingDetailScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { showToast } = useToast();
  const favorite = useFavorite();
  const params = useLocalSearchParams<{ id: string }>();
  const id = String(params.id ?? '');
  const [galleryIndex, setGalleryIndex] = useState(0);
  const galleryRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [startingChat, setStartingChat] = useState(false);

  const listing = useQuery({
    queryKey: queryKeys.listing(id),
    queryFn: ({ signal }) => endpoints.getListing(id, { signal }),
    enabled: Boolean(id),
    staleTime: 15_000,
  });

  const related = useQuery({
    queryKey: queryKeys.relatedListings(id),
    queryFn: ({ signal }) => endpoints.getRelatedListings(id, { signal }),
    enabled: Boolean(id) && !listing.isLoading,
    staleTime: 60_000,
  });

  const data = listing.data;
  const gallery = useMemo(() => data?.media ?? [], [data]);

  if (listing.isLoading && !data) {
    return (
      <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
        <Skeleton height={320} radius={0} />
        <View style={styles.loadingBody}>
          <Skeleton width="70%" height={26} />
          <Skeleton width="40%" height={22} />
          <Skeleton height={90} radius={18} style={{ marginTop: spacing.lg }} />
          <Skeleton height={70} radius={18} style={{ marginTop: spacing.md }} />
          <Skeleton height={54} radius={14} style={{ marginTop: spacing.xl }} />
        </View>
      </View>
    );
  }

  if (listing.isError || !data) {
    const apiError = listing.error instanceof ApiError ? listing.error : null;
    const notFound = apiError?.isNotFound;
    return (
      <View style={[styles.root, styles.center, { backgroundColor: theme.colors.background }]}>
        <ErrorState
          icon={notFound ? 'trash-outline' : 'cloud-offline-outline'}
          title={notFound ? 'This listing is no longer available' : 'Couldn’t load the listing'}
          message={
            notFound
              ? 'It may have been sold or removed by the seller.'
              : getErrorMessage(listing.error)
          }
          onRetry={notFound ? undefined : () => void listing.refetch()}
        />
        <Button
          title="Back to marketplace"
          variant="ghost"
          fullWidth={false}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/explore'))}
          style={styles.centerBtn}
        />
      </View>
    );
  }

  const isSold = data.status === 'SOLD';

  const toggleFavorite = () => {
    haptics.tap();
    favorite.mutate(
      { id: data.id, is_favorited: data.is_favorited },
      {
        onSuccess: (result) =>
          showToast(result.favorited ? 'Saved to favorites' : 'Removed from favorites', 'success'),
        onError: (error) => showToast(getErrorMessage(error, 'Could not update favorites.'), 'error'),
      },
    );
  };

  const contactSeller = async () => {
    haptics.tap();
    if (data.is_owner) {
      router.push('/my-listings');
      return;
    }
    setStartingChat(true);
    try {
      // Reuse the existing conversation when the backend already has one.
      const conversation = data.conversation_id
        ? await endpoints.getConversation(data.conversation_id)
        : await endpoints.startConversation({ listing_id: data.id });
      router.push({ pathname: '/conversation/[id]', params: { id: conversation.id } });
    } catch (error) {
      showToast(getErrorMessage(error, 'Could not open the conversation.'), 'error');
    } finally {
      setStartingChat(false);
    }
  };

  const share = async () => {
    try {
      await Share.share({
        message: `${data.title} — ${formatPrice(data.price)} on Campus Circle`,
      });
    } catch {
      /* user dismissed the share sheet */
    }
  };

  const trustRows: { icon: IconName; label: string; value: string }[] = [
    {
      icon: 'star-outline',
      label: 'Seller rating',
      value:
        data.trust.seller_rating !== null
          ? `${data.trust.seller_rating.toFixed(1)} · ${pluralize(data.trust.seller_reviews, 'review')}`
          : 'No reviews yet',
    },
    {
      icon: 'bag-check-outline',
      label: 'Items sold',
      value: pluralize(data.trust.seller_sales, 'item'),
    },
    {
      icon: 'chatbubble-ellipses-outline',
      label: 'Replies',
      value: data.trust.seller_response_minutes
        ? `within ~${data.trust.seller_response_minutes} min`
        : 'usually within a day',
    },
    {
      icon: data.trust.price_vs_average !== null ? 'trending-down-outline' : 'pricetag-outline',
      label: 'Price vs campus',
      value:
        data.trust.price_vs_average === null
          ? 'Category average unavailable'
          : data.trust.price_vs_average < 0
            ? `${Math.abs(data.trust.price_vs_average)}% below average`
            : data.trust.price_vs_average > 0
              ? `${data.trust.price_vs_average}% above average`
              : 'Right at the campus average',
    },
  ];

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 130 }}
        refreshControl={
          <RefreshControl
            refreshing={listing.isRefetching && !listing.isLoading}
            onRefresh={() => void listing.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* ---- gallery ---- */}
        <View>
          <ScrollView
            ref={galleryRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
              setGalleryIndex(index);
            }}
          >
            {gallery.length > 0 ? (
              gallery.map((media) => (
                <Image
                  key={media.id}
                  source={{ uri: mediaUrl(media.url) ?? undefined }}
                  style={{ width: SCREEN_WIDTH, height: 340 }}
                  contentFit="cover"
                  transition={200}
                />
              ))
            ) : (
              <View
                style={[
                  styles.galleryPlaceholder,
                  { width: SCREEN_WIDTH, backgroundColor: theme.colors.surfaceSunken },
                ]}
              >
                <Icon name="image-outline" size={48} color={theme.colors.textTertiary} />
              </View>
            )}
          </ScrollView>

          {gallery.length > 1 ? (
            <View style={styles.dots}>
              {gallery.map((media, i) => (
                <View
                  key={media.id}
                  style={[
                    styles.dot,
                    {
                      backgroundColor: i === galleryIndex ? '#FFFFFF' : 'rgba(255,255,255,0.5)',
                      width: i === galleryIndex ? 20 : 7,
                    },
                  ]}
                />
              ))}
            </View>
          ) : null}

          <View style={[styles.topBar, { top: insets.top + spacing.sm }]}>
            <IconButton
              name="chevron-back"
              variant="soft"
              backgroundColor="rgba(255,255,255,0.92)"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/explore'))}
              accessibilityLabel="Go back"
            />
            <View style={styles.topActions}>
              <IconButton
                name="share-outline"
                variant="soft"
                backgroundColor="rgba(255,255,255,0.92)"
                onPress={share}
                accessibilityLabel="Share listing"
              />
              {!data.is_owner ? (
                <IconButton
                  name={data.is_favorited ? 'heart' : 'heart-outline'}
                  variant="soft"
                  backgroundColor="rgba(255,255,255,0.92)"
                  color={data.is_favorited ? theme.colors.favorite : theme.colors.text}
                  onPress={toggleFavorite}
                  accessibilityLabel={data.is_favorited ? 'Remove from favorites' : 'Save listing'}
                />
              ) : null}
            </View>
          </View>

          {isSold ? (
            <View style={[styles.soldBanner, { backgroundColor: 'rgba(11,13,20,0.72)' }]}>
              <Text style={styles.soldBannerText}>SOLD</Text>
            </View>
          ) : null}
        </View>

        {/* ---- body ---- */}
        <View style={styles.body}>
          <View style={styles.badgeRow}>
            <Badge label={data.category_name ?? 'Campus item'} tone="primary" />
            <Badge
              label={CONDITION_LABELS[data.condition] ?? data.condition}
              tone="neutral"
              icon="sparkles-outline"
            />
            {data.status === 'RESERVED' ? <Badge label="Reserved" tone="warning" /> : null}
            {data.trust.is_verified_community ? (
              <Badge label="Verified campus" tone="success" icon="shield-checkmark-outline" />
            ) : null}
          </View>

          <Text style={[styles.title, { color: theme.colors.text }]}>{data.title}</Text>

          <View style={styles.priceRow}>
            <Text style={[styles.price, { color: theme.colors.primary }]}>
              {formatPrice(data.price)}
            </Text>
            {data.negotiable ? (
              <View style={[styles.negotiable, { backgroundColor: theme.colors.accentSoft }]}>
                <Text style={[styles.negotiableText, { color: theme.colors.warning }]}>
                  Negotiable
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.metaRow}>
            {data.location ? (
              <View style={styles.metaItem}>
                <Icon name="location-outline" size={15} color={theme.colors.textTertiary} />
                <Text style={[styles.metaText, { color: theme.colors.textSecondary }]}>
                  {data.location}
                </Text>
              </View>
            ) : null}
            <View style={styles.metaItem}>
              <Icon name="eye-outline" size={15} color={theme.colors.textTertiary} />
              <Text style={[styles.metaText, { color: theme.colors.textSecondary }]}>
                {pluralize(data.views_count, 'view')}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Icon name="heart-outline" size={15} color={theme.colors.textTertiary} />
              <Text style={[styles.metaText, { color: theme.colors.textSecondary }]}>
                {pluralize(data.favorites_count, 'save')}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Icon name="time-outline" size={15} color={theme.colors.textTertiary} />
              <Text style={[styles.metaText, { color: theme.colors.textSecondary }]}>
                {relativeTime(data.created_at)}
              </Text>
            </View>
          </View>

          {/* ---- seller card ---- */}
          <Pressable
            onPress={() =>
              router.push({ pathname: '/user/[id]', params: { id: data.seller.id } })
            }
            style={[styles.sellerCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
          >
            <Avatar
              uri={data.seller.profile_image_url}
              name={data.seller.full_name}
              size={48}
              verified={data.seller.is_verified}
            />
            <View style={styles.flex}>
              <Text style={[styles.sellerName, { color: theme.colors.text }]} numberOfLines={1}>
                {data.seller.full_name}
              </Text>
              <Text style={[styles.sellerMeta, { color: theme.colors.textSecondary }]} numberOfLines={1}>
                {data.seller.college_name ?? 'Campus student'} ·{' '}
                {pluralize(data.seller.active_listings, 'active listing')}
              </Text>
            </View>
            <Icon name="chevron-forward" size={18} color={theme.colors.textTertiary} />
          </Pressable>

          {/* ---- description ---- */}
          {data.description ? (
            <>
              <SectionTitle title="Description" />
              <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
                {data.description}
              </Text>
            </>
          ) : null}

          {/* ---- trust ---- */}
          <SectionTitle title="Seller insights" />
          <View style={[styles.trustCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            {trustRows.map((row, i) => (
              <View
                key={row.label}
                style={[
                  styles.trustRow,
                  i > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: theme.colors.border,
                  },
                ]}
              >
                <View style={[styles.trustIcon, { backgroundColor: theme.colors.primarySoft }]}>
                  <Icon name={row.icon} size={16} color={theme.colors.primary} />
                </View>
                <Text style={[styles.trustLabel, { color: theme.colors.textSecondary }]}>
                  {row.label}
                </Text>
                <Text style={[styles.trustValue, { color: theme.colors.text }]} numberOfLines={1}>
                  {row.value}
                </Text>
              </View>
            ))}
            <Text style={[styles.posted, { color: theme.colors.textTertiary }]}>
              Listed {fullTime(data.created_at)}
            </Text>
          </View>

          {/* ---- related ---- */}
          {related.data && related.data.length > 0 ? (
            <>
              <SectionTitle title="Similar on campus" />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.relatedRail}
              >
                {related.data.map((item) => (
                  <View key={item.id} style={styles.relatedCard}>
                    <ListingCard listing={item} />
                  </View>
                ))}
              </ScrollView>
            </>
          ) : null}

          {data.is_owner ? (
            <View style={styles.ownerNote}>
              <Icon name="information-circle-outline" size={16} color={theme.colors.primary} />
              <Text style={[styles.ownerNoteText, { color: theme.colors.textSecondary }]}>
                This is your listing — manage it from My Listings.
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* ---- sticky action bar ---- */}
      <View
        style={[
          styles.actionBar,
          {
            backgroundColor: theme.colors.tabBar,
            borderTopColor: theme.colors.tabBarBorder,
            paddingBottom: Math.max(insets.bottom, spacing.md),
          },
        ]}
      >
        <View style={styles.actionPrice}>
          <Text style={[styles.actionPriceValue, { color: theme.colors.text }]}>
            {formatPrice(data.price)}
          </Text>
          <Text style={[styles.actionPriceNote, { color: theme.colors.textTertiary }]}>
            {data.negotiable ? 'Negotiable' : 'Fixed price'}
          </Text>
        </View>
        {!data.is_owner ? (
          <Button
            title={isSold ? 'Ask if still available' : 'Contact seller'}
            icon="chatbubble-outline"
            size="lg"
            loading={startingChat}
            onPress={() => void contactSeller()}
            style={styles.actionBtn}
          />
        ) : (
          <Button
            title="Edit listing"
            icon="create-outline"
            size="lg"
            onPress={() =>
              router.push({ pathname: '/listing/[id]/edit', params: { id: data.id } })
            }
            style={styles.actionBtn}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  centerBtn: { marginTop: spacing.lg },
  loadingBody: { padding: spacing.xxl, gap: spacing.md },
  galleryPlaceholder: { height: 340, alignItems: 'center', justifyContent: 'center' },
  dots: {
    position: 'absolute',
    bottom: spacing.md,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 5,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { height: 7, borderRadius: 4 },
  topBar: {
    position: 'absolute',
    left: spacing.gutter,
    right: spacing.gutter,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topActions: { flexDirection: 'row', gap: spacing.sm },
  soldBanner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 340,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soldBannerText: {
    color: '#FFFFFF',
    fontSize: 40,
    fontWeight: '900',
    letterSpacing: 6,
  },
  body: { paddingHorizontal: spacing.gutter, paddingTop: spacing.xl, gap: spacing.md },
  badgeRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  title: { ...typography.title, fontSize: 23 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  price: { ...typography.display, fontSize: 30 },
  negotiable: { paddingHorizontal: spacing.md, paddingVertical: 5, borderRadius: 999 },
  negotiableText: { ...typography.micro, fontWeight: '800' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { ...typography.caption, fontSize: 12.5 },
  sellerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.sm,
  },
  sellerName: { ...typography.bodyStrong, fontWeight: '700' },
  sellerMeta: { ...typography.caption, marginTop: 1 },
  description: { ...typography.body, lineHeight: 24 },
  trustCard: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  trustIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustLabel: { ...typography.caption, flex: 1, fontSize: 13 },
  trustValue: { ...typography.label, fontWeight: '700', maxWidth: '48%', textAlign: 'right' },
  posted: { ...typography.micro, fontWeight: '500', textAlign: 'center', paddingTop: spacing.sm },
  relatedRail: { gap: spacing.md, paddingRight: spacing.sm },
  relatedCard: { width: 172 },
  ownerNote: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(99,102,241,0.08)',
    marginTop: spacing.sm,
  },
  ownerNoteText: { ...typography.caption, flex: 1, fontSize: 12.5 },
  actionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    shadowColor: '#12141C',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  actionPrice: { flex: 1 },
  actionPriceValue: { ...typography.price, fontSize: 20 },
  actionPriceNote: { ...typography.micro, fontWeight: '500' },
  actionBtn: { flex: 1.4 },
});
