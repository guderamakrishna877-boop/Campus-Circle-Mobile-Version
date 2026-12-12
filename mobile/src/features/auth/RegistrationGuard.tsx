import { Redirect } from 'expo-router';
import React from 'react';

import { useRegistration } from './RegistrationProvider';

/**
 * Guards registration steps that need the in-memory registration token.
 * An expired/missing token sends the user back to the start (same as web
 * RegistrationGuard) — the backend rejects stale tokens anyway.
 */
export function RegistrationGuard({ children }: { children: React.ReactNode }) {
  const { hasValidToken } = useRegistration();
  if (!hasValidToken) return <Redirect href="/(auth)/signup" />;
  return <>{children}</>;
}
