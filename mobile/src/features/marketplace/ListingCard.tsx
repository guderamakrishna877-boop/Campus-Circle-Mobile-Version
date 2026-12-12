import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { useFavorite } from '@/hooks/useFavorite';
import { useHaptics } from '@/hooks/useHaptics';
import { useToast } from '@/components/feedback/Toast';
import { mediaUrl } from '@/api/media';
import { getErrorMessage } from '@/api/errors';
import { formatPrice, CONDITION_LABELS } from '@/utils/formatters';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import type { ListingCard as ListingCardModel, ListingSummary } from '@/types/api';

interface Props {
  listing: ListingCardModel | ListingSummary;
  /** Grid width — when set, the card renders in fixed-width mode. */
  width?: number;
  /** Hide the favorite heart (e.g. on the owner's own listings). */
  hideFavorite?: boolean;
  /** Override navigation target (default: listing detail). */
  onPress?: () => void;
}

/**
 * Premium product card — image, favorite toggle, title, price, condition and
 * availability. The whole card is one tap target; the heart is independent.
 */
export const ListingCard = memo(function ListingCard({
  listing,
  width,
  hideFavorite = false,
  onPress,
}: Props) {
  const theme = useTheme();
  const haptics = useHaptics();
  const { showToast } = useToast();
  const favorite = useFavorite();

  const uri = mediaUrl(listing.primary_image_url);
  const isSold = listing.status === 'SOLD';
  const categoryName = (listing as ListingCardModel).category_name;

  const toggleFavorite = () => {
    haptics.tap();
    favorite.mutate(
      { id: listing.id, is_favorited: Boolean(listing.is_favorited) },
      {
        onSuccess: (result) => {
          showToast(result.favorited ? 'Saved to favorites' : 'Removed from favorites', 'success');
        },
        onError: (error) => {
          showToast(getErrorMessage(error, 'Could not update favorites.'), 'error');
        },
      },
    );
  };

  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        if (onPress) onPress();
        else router.push({ pathname: '/listing/[id]', params: { id: listing.id } });
      }}
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${formatPrice(listing.price)}`}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          width,
          transform: pressed ? [{ scale: 0.98 }] : [],
          opacity: pressed ? 0.95 : 1,
        },
      ]}
    >
      <View style={[styles.imageWrap, { backgroundColor: theme.colors.surfaceSunken }]}>
        {uri ? (
          <Image
            source={{ uri }}
            style={styles.image}
            contentFit="cover"
            transition={180}
            placeholder={undefined}
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Icon name="image-outline" size={30} color={theme.colors.textTertiary} />
          </View>
        )}

        {isSold ? (
          <View style={[styles.soldOverlay, { backgroundColor: 'rgba(11,13,20,0.62)' }]}>
            <Text style={styles.soldText}>SOLD</Text>
          </View>
        ) : null}

        {listing.status === 'RESERVED' ? (
          <View style={[styles.reservedTag, { backgroundColor: theme.colors.warningSoft }]}>
            <Text style={[styles.reservedText, { color: theme.colors.warning }]}>Reserved</Text>
          </View>
        ) : null}

        {!hideFavorite ? (
          <Pressable
            onPress={toggleFavorite}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={listing.is_favorited ? 'Remove from favorites' : 'Add to favorites'}
            style={[styles.heart, { backgroundColor: 'rgba(255,255,255,0.92)' }]}
          >
            <Icon
              name={listing.is_favorited ? 'heart' : 'heart-outline'}
              size={18}
              color={listing.is_favorited ? theme.colors.favorite : theme.colors.textSecondary}
            />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={[styles.title, { color: theme.colors.text }]} numberOfLines={2}>
          {listing.title}
        </Text>

        <View style={styles.metaRow}>
          <Text style={[styles.price, { color: theme.colors.primary }]}>
            {formatPrice(listing.price)}
          </Text>
          {'negotiable' in listing && listing.negotiable ? (
            <Text style={[styles.negotiable, { color: theme.colors.textTertiary }]}>Negotiable</Text>
          ) : null}
        </View>

        <View style={styles.chipRow}>
          {categoryName ? (
            <View style={[styles.chip, { backgroundColor: theme.colors.surfaceSunken }]}>
              <Text style={[styles.chipText, { color: theme.colors.textSecondary }]} numberOfLines={1}>
                {categoryName}
              </Text>
            </View>
          ) : null}
          <View style={[styles.chip, { backgroundColor: theme.colors.surfaceSunken }]}>
            <Text style={[styles.chipText, { color: theme.colors.textSecondary }]}>
              {CONDITION_LABELS[listing.condition] ?? listing.condition}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  imageWrap: {
    aspectRatio: 1.15,
    width: '100%',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  imagePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  soldOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soldText: {
    color: '#FFFFFF',
    ...typography.h2,
    fontWeight: '900',
    letterSpacing: 3,
  },
  reservedTag: {
    position: 'absolute',
    top: 10,
    left: 10,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 999,
  },
  reservedText: { ...typography.micro, fontWeight: '800' },
  heart: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: spacing.md, gap: 6 },
  title: { ...typography.bodyStrong, lineHeight: 20 },
  metaRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  price: { ...typography.price },
  negotiable: { ...typography.micro, fontWeight: '500' },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 999,
    maxWidth: 130,
  },
  chipText: { ...typography.micro, fontWeight: '600' },
});
