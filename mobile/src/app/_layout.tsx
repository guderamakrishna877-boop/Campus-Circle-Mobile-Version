import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect, useRef } from 'react';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { QueryClientProvider } from '@tanstack/react-query';

import { queryClient } from '@/api/queryClient';
import { ToastProvider } from '@/components/feedback/Toast';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';

// Keep the native splash visible until the session bootstrap finishes.
SplashScreen.preventAutoHideAsync().catch(() => {});

function SplashController({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const hidden = useRef(false);

  useEffect(() => {
    if (status !== 'loading' && !hidden.current) {
      hidden.current = true;
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [status]);

  return <>{children}</>;
}

export default function RootLayout() {
  const scheme = useColorScheme();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <ToastProvider>
              <SplashController>
                <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      animation: 'slide_from_right',
                      contentStyle: { backgroundColor: 'transparent' },
                    }}
                  >
                    <Stack.Screen name="index" />
                    <Stack.Screen name="(auth)" />
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="listing/[id]/index" />
                    <Stack.Screen name="listing/[id]/edit" />
                    <Stack.Screen name="listing/[id]/report" />
                    <Stack.Screen name="user/[id]" />
                    <Stack.Screen name="conversation/[id]" />
                    <Stack.Screen name="favorites" />
                    <Stack.Screen name="my-listings" />
                    <Stack.Screen name="notifications" />
                    <Stack.Screen name="settings/index" />
                    <Stack.Screen name="verification" />
                    <Stack.Screen name="reports" />
                    <Stack.Screen name="safety" />
                    <Stack.Screen name="info/[page]" />
                    <Stack.Screen name="admin/reports" />
                  </Stack>
                  <StatusBar style="auto" />
                </ThemeProvider>
              </SplashController>
            </ToastProvider>
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
