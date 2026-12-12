import { useMutation, useQueryClient } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { ApiError, getErrorMessage } from '@/api/errors';

interface FavoriteTarget {
  id: string;
  is_favorited: boolean;
}

/** Toggle `is_favorited` on any cached payload that carries the listing. */
function patchFavorited(data: unknown, id: string, value: boolean): unknown {
  if (Array.isArray(data)) {
    return data.map((item) =>
      item && typeof item === 'object' && (item as { id?: string }).id === id
        ? { ...(item as object), is_favorited: value }
        : item,
    );
  }
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.items)) {
      return {
        ...record,
        items: record.items.map((item) =>
          item && typeof item === 'object' && (item as { id?: string }).id === id
            ? { ...(item as object), is_favorited: value }
            : item,
        ),
      };
    }
    if (record.id === id && 'is_favorited' in record) {
      return { ...record, is_favorited: value };
    }
  }
  return data;
}

/**
 * Favorite toggle with optimistic updates + rollback. The server response
 * (`{listing_id, favorited}`) is the source of truth; caches are invalidated
 * on settle so dashboards, detail and favorites lists stay consistent.
 */
export function useFavorite() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (target: FavoriteTarget) =>
      target.is_favorited
        ? endpoints.removeFavorite(target.id)
        : endpoints.addFavorite(target.id),

    onMutate: async (target) => {
      const nextValue = !target.is_favorited;
      await queryClient.cancelQueries({ queryKey: ['listings'] });
      await queryClient.cancelQueries({ queryKey: ['favorites'] });
      await queryClient.cancelQueries({ queryKey: ['dashboard'] });
      await queryClient.cancelQueries({ queryKey: ['listing', target.id] });

      const previous = queryClient.getQueriesData({ queryKey: ['listings'] });
      const previousFav = queryClient.getQueriesData({ queryKey: ['favorites'] });
      const previousDash = queryClient.getQueriesData({ queryKey: ['dashboard'] });
      const previousDetail = queryClient.getQueriesData({ queryKey: ['listing', target.id] });

      queryClient.setQueriesData({ queryKey: ['listings'] }, (data) =>
        patchFavorited(data, target.id, nextValue),
      );
      queryClient.setQueriesData({ queryKey: ['listing', target.id] }, (data) =>
        patchFavorited(data, target.id, nextValue),
      );
      queryClient.setQueriesData({ queryKey: ['dashboard'] }, (data) => {
        if (!data || typeof data !== 'object') return data;
        const record = data as Record<string, unknown>;
        const saved = Array.isArray(record.saved_items)
          ? patchFavorited(record.saved_items, target.id, nextValue)
          : record.saved_items;
        return { ...record, saved_items: saved };
      });

      return { previous, previousFav, previousDash, previousDetail, nextValue, id: target.id };
    },

    onError: (error, _target, context) => {
      if (!context) return;
      context.previous.forEach(([key, data]) => queryClient.setQueryData(key, data));
      context.previousFav.forEach(([key, data]) => queryClient.setQueryData(key, data));
      context.previousDash.forEach(([key, data]) => queryClient.setQueryData(key, data));
      context.previousDetail.forEach(([key, data]) => queryClient.setQueryData(key, data));
      void getErrorMessage(error);
    },

    onSettled: (_data, _error, target) => {
      void queryClient.invalidateQueries({ queryKey: ['favorites'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['listing', target.id] });
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
    },
  });
}

export { ApiError };
