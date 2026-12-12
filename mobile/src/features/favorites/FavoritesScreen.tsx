import { router } from 'expo-router';
import React from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { getErrorMessage } from '@/api/errors';
import { AppHeader } from '@/components/ui/Screen';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { ListingCard } from '@/features/marketplace/ListingCard';
import { pluralize } from '@/utils/formatters';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

/** Saved listings — server-side favorites (GET /favorites). */
export function FavoritesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const favorites = useQuery({
    queryKey: queryKeys.favorites,
    queryFn: ({ signal }) => endpoints.listFavorites({ signal }),
    staleTime: 20_000,
  });

  const items = favorites.data ?? [];

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View style={{ paddingTop: insets.top + spacing.xs }}>
        <AppHeader
          title="Favorites"
          subtitle={
            favorites.data
              ? `${pluralize(items.length, 'saved item')}`
              : 'Loading your saved items…'
          }
        />
      </View>

      <FlatList
        data={items}
        numColumns={2}
        key="fav-grid"
        columnWrapperStyle={styles.column}
        contentContainerStyle={[styles.listContent, { paddingBottom: spacing.huge }]}
        refreshControl={
          <RefreshControl
            refreshing={favorites.isRefetching && !favorites.isLoading}
            onRefresh={() => void favorites.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          favorites.isLoading ? (
            <View style={styles.skeletonGrid}>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} height={230} radius={18} style={styles.skeletonCard} />
              ))}
            </View>
          ) : favorites.isError ? (
            <ErrorState
              title="Couldn’t load favorites"
              message={getErrorMessage(favorites.error)}
              onRetry={() => void favorites.refetch()}
            />
          ) : (
            <EmptyState
              icon="heart-outline"
              title="Nothing saved yet"
              message="Tap the heart on any listing to keep it here for later."
              actionLabel="Explore marketplace"
              onAction={() => router.push('/(tabs)/explore')}
            />
          )
        }
        renderItem={({ item }) => (
          <View style={styles.cardCell}>
            <ListingCard listing={item} />
          </View>
        )}
        keyExtractor={(item) => item.id}
        ListFooterComponent={
          items.length > 0 ? (
            <Text style={[styles.note, { color: theme.colors.textTertiary }]}>
              Favorites sync with your account — they follow you to any device.
            </Text>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  listContent: { paddingHorizontal: spacing.gutter },
  column: { gap: spacing.md },
  cardCell: { flex: 1, marginBottom: spacing.md, maxWidth: '50%' },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  skeletonCard: { width: '48%', flexGrow: 1 },
  note: { ...typography.caption, textAlign: 'center', marginTop: spacing.lg },
});
