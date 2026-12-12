import { Redirect } from 'expo-router';
import React from 'react';

import { useAuth } from './AuthProvider';

/**
 * Route guard for protected screens. Unauthenticated visitors are sent to
 * login; the session state always comes from the server-verified bootstrap,
 * never from a local flag.
 */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();

  if (status === 'loading') return null;
  if (status !== 'authenticated') return <Redirect href="/(auth)/login" />;
  return <>{children}</>;
}

/** Guards admin-only screens using the server-issued `is_admin` claim. */
export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();

  if (status === 'loading') return null;
  if (status !== 'authenticated') return <Redirect href="/(auth)/login" />;
  if (!user?.is_admin) return <Redirect href="/(tabs)" />;
  return <>{children}</>;
}
