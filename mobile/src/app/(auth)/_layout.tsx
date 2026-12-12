import { Stack } from 'expo-router';
import React from 'react';

import { RegistrationProvider } from '@/features/auth/RegistrationProvider';
import { useTheme } from '@/theme';

/** Unauthenticated area: welcome, sign-in, registration and password reset. */
export default function AuthLayout() {
  const theme = useTheme();

  return (
    <RegistrationProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="verify-otp" />
        <Stack.Screen name="account-setup" />
        <Stack.Screen name="college-id" />
        <Stack.Screen name="create-password" />
        <Stack.Screen name="registration-success" options={{ animation: 'fade' }} />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="forgot-password-otp" />
        <Stack.Screen name="new-password" />
      </Stack>
    </RegistrationProvider>
  );
}
