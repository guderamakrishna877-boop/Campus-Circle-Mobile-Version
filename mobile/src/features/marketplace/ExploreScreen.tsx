import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { getErrorMessage } from '@/api/errors';
import { Icon } from '@/components/ui/Icon';
import { Chip } from '@/components/ui/Avatar';
import { ErrorState, EmptyState, Skeleton } from '@/components/ui/States';
import { ListingCard } from '@/features/marketplace/ListingCard';
import { FilterSheet, MarketplaceFilters } from '@/features/marketplace/FilterSheet';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

const PAGE_SIZE = 12;
const SORT_OPTIONS = [
  { key: 'newest', label: 'Newest' },
  { key: 'price_asc', label: 'Price ↑' },
  { key: 'price_desc', label: 'Price ↓' },
] as const;

type SortKey = (typeof SORT_OPTIONS)[number]['key'];

/** Marketplace browse — all filtering happens server-side (GET /listings). */
export function ExploreScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ q?: string; category?: string }>();

  const [searchInput, setSearchInput] = useState(typeof params.q === 'string' ? params.q : '');
  const [debouncedQ, setDebouncedQ] = useState(searchInput);
  const [categoryId, setCategoryId] = useState<string | null>(
    typeof params.category === 'string' ? params.category : null,
  );
  const [condition, setCondition] = useState<string | null>(null);
  const [priceRange, setPriceRange] = useState<{ min: string; max: string }>({ min: '', max: '' });
  const [sort, setSort] = useState<SortKey>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const listRef = useRef<FlatList>(null);

  // Debounced search (400 ms) — the server does the actual matching.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(searchInput.trim()), 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  // External navigation (home category tile / search bar) updates the state.
  // React's "adjust state during render" pattern (params can change while the
  // tab stays mounted — e.g. pushing a new category from Home).
  const [seededCategory, setSeededCategory] = useState<string | null>(
    typeof params.category === 'string' ? params.category : null,
  );
  if (params.category !== seededCategory) {
    setSeededCategory(typeof params.category === 'string' ? params.category : null);
    if (typeof params.category === 'string') setCategoryId(params.category);
  }
  const [seededQ, setSeededQ] = useState<string | null>(
    typeof params.q === 'string' ? params.q : null,
  );
  if (params.q !== seededQ) {
    setSeededQ(typeof params.q === 'string' ? params.q : null);
    if (typeof params.q === 'string') setSearchInput(params.q);
  }

  const activeFilterCount =
    (condition ? 1 : 0) + (priceRange.min || priceRange.max ? 1 : 0);

  const filters: MarketplaceFilters = useMemo(
    () => ({
      condition,
      minPrice: priceRange.min,
      maxPrice: priceRange.max,
    }),
    [condition, priceRange],
  );

  const categories = useQuery({
    queryKey: queryKeys.categories,
    queryFn: ({ signal }) => endpoints.getCategories({ signal }),
    staleTime: 10 * 60_000,
  });

  const listings = useInfiniteQuery({
    queryKey: queryKeys.listings({
      q: debouncedQ,
      category_id: categoryId,
      condition,
      min_price: priceRange.min,
      max_price: priceRange.max,
      sort,
    }),
    queryFn: ({ pageParam, signal }) =>
      endpoints.browseListings(
        {
          q: debouncedQ || undefined,
          category_id: categoryId ?? undefined,
          condition: condition ?? undefined,
          min_price: priceRange.min ? Number(priceRange.min) : undefined,
          max_price: priceRange.max ? Number(priceRange.max) : undefined,
          sort,
          page: pageParam,
          page_size: PAGE_SIZE,
        },
        { signal },
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.has_more ? lastPage.page + 1 : undefined),
    staleTime: 15_000,
  });

  const items = useMemo(
    () => listings.data?.pages.flatMap((page) => page.items) ?? [],
    [listings.data],
  );
  const total = listings.data?.pages[0]?.total ?? 0;

  const clearFilters = () => {
    setCondition(null);
    setPriceRange({ min: '', max: '' });
    setCategoryId(null);
    setSearchInput('');
    setDebouncedQ('');
  };

  const header = (
    <View>
      <View style={styles.titleRow}>
        <View>
          <Text style={[styles.title, { color: theme.colors.text }]}>Explore</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            {listings.isLoading
              ? 'Finding campus listings…'
              : `${total} ${total === 1 ? 'listing' : 'listings'}${debouncedQ ? ` for “${debouncedQ}”` : ''}`}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open filters"
          onPress={() => setFiltersOpen(true)}
          style={[
            styles.filterBtn,
            {
              backgroundColor: activeFilterCount ? theme.colors.primary : theme.colors.surface,
              borderColor: activeFilterCount ? theme.colors.primary : theme.colors.border,
            },
          ]}
        >
          <Icon
            name="options-outline"
            size={19}
            color={activeFilterCount ? '#FFFFFF' : theme.colors.text}
          />
          {activeFilterCount ? (
            <View style={[styles.filterCount, { backgroundColor: theme.colors.accent }]}>
              <Text style={styles.filterCountText}>{activeFilterCount}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {/* search */}
      <View
        style={[
          styles.search,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        ]}
      >
        <Icon name="search-outline" size={19} color={theme.colors.textTertiary} />
        <TextInput
          value={searchInput}
          onChangeText={setSearchInput}
          placeholder="Search by item name…"
          placeholderTextColor={theme.colors.textTertiary}
          style={[styles.searchInput, { color: theme.colors.text }]}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Search listings"
        />
        {searchInput ? (
          <Pressable
            onPress={() => {
              setSearchInput('');
              setDebouncedQ('');
            }}
            hitSlop={8}
            accessibilityLabel="Clear search"
          >
            <Icon name="close-circle" size={18} color={theme.colors.textTertiary} />
          </Pressable>
        ) : null}
      </View>

      {/* categories */}
      <FlatList
        horizontal
        data={[
          { id: null, name: 'All' },
          ...(categories.data ?? []),
        ]}
        keyExtractor={(item) => item.id ?? 'all'}
        showsHorizontalScrollIndicator={false}
        style={styles.catList}
        contentContainerStyle={styles.catContent}
        renderItem={({ item }) => (
          <Chip
            label={item.name}
            selected={item.id === categoryId}
            onPress={() => {
              Keyboard.dismiss();
              setCategoryId(item.id);
              listRef.current?.scrollToOffset({ offset: 0, animated: false });
            }}
          />
        )}
      />

      {/* sort chips */}
      <View style={styles.sortRow}>
        {SORT_OPTIONS.map((option) => (
          <Chip
            key={option.key}
            label={option.label}
            selected={sort === option.key}
            onPress={() => setSort(option.key)}
          />
        ))}
        {(condition || priceRange.min || priceRange.max) && (
          <Pressable onPress={clearFilters} hitSlop={8} style={styles.clearBtn}>
            <Text style={[styles.clearText, { color: theme.colors.danger }]}>Reset filters</Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  const footer = () => {
    if (listings.isFetchingNextPage) {
      return (
        <View style={styles.footer}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      );
    }
    if (!listings.hasNextPage && items.length > 0) {
      return (
        <Text style={[styles.endNote, { color: theme.colors.textTertiary }]}>
          That’s everything on campus ✨
        </Text>
      );
    }
    return <View style={{ height: spacing.xl }} />;
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <FlatList
        ref={listRef}
        data={items}
        numColumns={2}
        key={'grid-2'}
        columnWrapperStyle={styles.column}
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: insets.top + spacing.md, paddingBottom: spacing.huge },
        ]}
        ListHeaderComponent={header}
        ListEmptyComponent={
          listings.isLoading ? (
            <View style={styles.skeletonGrid}>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} height={230} radius={18} style={styles.skeletonCard} />
              ))}
            </View>
          ) : listings.isError ? (
            <ErrorState
              title="Couldn’t load listings"
              message={getErrorMessage(listings.error)}
              onRetry={() => void listings.refetch()}
            />
          ) : (
            <EmptyState
              icon="search-outline"
              title="No listings found"
              message={
                debouncedQ || condition || categoryId
                  ? 'Try a different search or clear your filters.'
                  : 'The marketplace is empty right now — be the first to sell something!'
              }
              actionLabel={debouncedQ || condition || categoryId ? 'Clear search & filters' : undefined}
              onAction={debouncedQ || condition || categoryId ? clearFilters : undefined}
            />
          )
        }
        renderItem={({ item }) => (
          <View style={styles.cardCell}>
            <ListingCard listing={item} />
          </View>
        )}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            refreshing={listings.isRefetching && !listings.isLoading && !listings.isFetchingNextPage}
            onRefresh={() => void listings.refetch()}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (listings.hasNextPage && !listings.isFetchingNextPage) {
            void listings.fetchNextPage();
          }
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListFooterComponent={footer}
      />

      <FilterSheet
        visible={filtersOpen}
        filters={filters}
        categoryId={categoryId}
        onApply={(next) => {
          setCondition(next.condition);
          setPriceRange({ min: next.minPrice, max: next.maxPrice });
          setFiltersOpen(false);
        }}
        onClose={() => setFiltersOpen(false)}
      />
    </View>
  );
}

const CARD_GAP = spacing.md;

const styles = StyleSheet.create({
  root: { flex: 1 },
  listContent: { paddingHorizontal: spacing.gutter },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  title: { ...typography.title },
  subtitle: { ...typography.caption, marginTop: 3, fontSize: 13 },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  filterCount: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  filterCountText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: { flex: 1, ...typography.body, paddingVertical: 0 },
  catList: { marginTop: spacing.lg, flexGrow: 0 },
  catContent: { gap: spacing.sm, paddingRight: spacing.lg },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    marginBottom: spacing.md,
    flexWrap: 'wrap',
  },
  clearBtn: { paddingVertical: 6, paddingHorizontal: 4 },
  clearText: { ...typography.label, fontWeight: '700' },
  column: { gap: CARD_GAP },
  cardCell: { flex: 1, marginBottom: CARD_GAP, maxWidth: '50%' },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: CARD_GAP },
  skeletonCard: { width: '48%', flexGrow: 1 },
  footer: { paddingVertical: spacing.xl, alignItems: 'center' },
  endNote: { ...typography.caption, textAlign: 'center', paddingVertical: spacing.xl },
});
