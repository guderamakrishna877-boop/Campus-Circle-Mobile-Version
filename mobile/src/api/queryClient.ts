import { QueryClient } from '@tanstack/react-query';

import { ApiError } from './errors';

/**
 * Global query defaults tuned for a mobile marketplace:
 *  - never retry client errors (4xx are deterministic) — retry transient
 *    network/5xx failures once,
 *  - 30 s fresh window so tab switches don't refetch constantly,
 *  - foreground refetch only (RN has no window focus).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status !== null && error.status < 500) {
          return false;
        }
        return failureCount < 1;
      },
    },
    mutations: {
      retry: false,
    },
  },
});

export const queryKeys = {
  dashboard: ['dashboard'] as const,
  listings: (params: Record<string, unknown>) => ['listings', params] as const,
  listing: (id: string) => ['listing', id] as const,
  relatedListings: (id: string) => ['listings', 'related', id] as const,
  myListings: (status?: string) => ['listings', 'mine', status ?? 'all'] as const,
  myListingsOverview: ['listings', 'mine', 'overview'] as const,
  favorites: ['favorites'] as const,
  categories: ['categories'] as const,
  colleges: ['colleges'] as const,
  conversations: ['conversations'] as const,
  conversation: (id: string) => ['conversation', id] as const,
  conversationInfo: (id: string) => ['conversation', id, 'info'] as const,
  messages: (id: string) => ['messages', id] as const,
  unreadMessages: ['unread', 'messages'] as const,
  notifications: (params: Record<string, unknown>) => ['notifications', params] as const,
  unreadNotifications: ['unread', 'notifications'] as const,
  me: ['me'] as const,
  profileSummary: ['me', 'summary'] as const,
  departments: ['me', 'departments'] as const,
  publicProfile: (id: string) => ['user', id] as const,
  preferences: ['me', 'preferences'] as const,
  blockedUsers: ['me', 'blocks'] as const,
  myReports: ['reports', 'mine'] as const,
  adminReports: (params: Record<string, unknown>) => ['reports', 'admin', params] as const,
};
