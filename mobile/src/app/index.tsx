import { Redirect } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';

/** Entry gate: sends the user to the tabs when a session exists, otherwise
 *  to the welcome screen. Renders nothing while the session hydrates (the
 *  native splash is still visible). */
export default function Index() {
  const { status } = useAuth();

  if (status === 'loading') return <View style={{ flex: 1 }} />;
  if (status === 'authenticated') return <Redirect href="/(tabs)" />;
  return <Redirect href="/(auth)/welcome" />;
}
