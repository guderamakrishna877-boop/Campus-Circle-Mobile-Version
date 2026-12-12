import { useQuery } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { useAuth } from '@/features/auth/AuthProvider';

export const BADGE_POLL_MS = 20_000;

/**
 * Unread message + notification counts, polled every 20 s while signed in
 * (mirrors the web BadgeContext cadence). Only polls in the foreground —
 * React Query pauses refetchInterval when the app is backgrounded.
 */
export function useUnreadCounts() {
  const { status } = useAuth();
  const enabled = status === 'authenticated';

  const messages = useQuery({
    queryKey: queryKeys.unreadMessages,
    queryFn: ({ signal }) => endpoints.getUnreadMessageCount({ signal }),
    enabled,
    refetchInterval: BADGE_POLL_MS,
    staleTime: 10_000,
  });

  const notifications = useQuery({
    queryKey: queryKeys.unreadNotifications,
    queryFn: ({ signal }) => endpoints.getUnreadNotificationCount({ signal }),
    enabled,
    refetchInterval: BADGE_POLL_MS,
    staleTime: 10_000,
  });

  return {
    messages: messages.data?.unread ?? 0,
    notifications: notifications.data?.unread ?? 0,
    refetch: () => {
      void messages.refetch();
      void notifications.refetch();
    },
  };
}
