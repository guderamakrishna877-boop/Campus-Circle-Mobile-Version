import React from 'react';
import { Tabs } from 'expo-router/js-tabs';

import { AppTabBar } from '@/components/navigation/AppTabBar';
import { RequireAuth } from '@/features/auth/RequireAuth';

/**
 * Authenticated shell — Home · Explore · Sell · Messages · Profile.
 * Every tab requires a server-verified session (RequireAuth).
 */
export default function TabsLayout() {
  return (
    <RequireAuth>
      <Tabs
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
        tabBar={(props) => <AppTabBar {...props} />}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="explore" />
        <Tabs.Screen name="sell" />
        <Tabs.Screen name="messages" />
        <Tabs.Screen name="profile" />
      </Tabs>
    </RequireAuth>
  );
}
