import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, IconName } from '@/components/ui/Icon';
import { useUnreadCounts } from '@/hooks/useUnreadCounts';
import { useHaptics } from '@/hooks/useHaptics';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

interface TabMeta {
  name: string;
  label: string;
  icon: IconName;
  iconActive: IconName;
}

const TABS: TabMeta[] = [
  { name: 'index', label: 'Home', icon: 'home-outline', iconActive: 'home' },
  { name: 'explore', label: 'Explore', icon: 'search-outline', iconActive: 'search' },
  { name: 'sell', label: 'Sell', icon: 'add', iconActive: 'add' },
  { name: 'messages', label: 'Messages', icon: 'chatbubble-outline', iconActive: 'chatbubble' },
  { name: 'profile', label: 'Profile', icon: 'person-outline', iconActive: 'person' },
];

/**
 * Polished bottom bar: glass surface, soft top hairline, active pill tint and
 * an elevated gradient "Sell" action in the center. Live unread badge on
 * Messages (the Home header bell carries the notification badge).
 */
export function AppTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme();
  const haptics = useHaptics();
  const { messages } = useUnreadCounts();

  const bottomPad = Math.max(insets.bottom, spacing.sm);

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: theme.colors.tabBar,
          borderTopColor: theme.colors.tabBarBorder,
          paddingBottom: bottomPad,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const meta = TABS.find((t) => t.name === route.name);
        if (!meta) return null;
        const focused = state.index === index;
        const isSell = meta.name === 'sell';

        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            haptics.select();
            navigateToTab(route.key);
          }
        };

        if (isSell) {
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityLabel="Sell an item"
              accessibilityState={focused ? { selected: true } : {}}
              style={styles.sellSlot}
            >
              <LinearGradient
                colors={focused ? ['#4F46E5', '#7C3AED'] : ['#6366F1', '#8B5CF6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.sellFab, focused && styles.sellFabFocused]}
              >
                <Icon name="add" size={30} color="#FFFFFF" />
              </LinearGradient>
              <Text
                style={[
                  styles.sellLabel,
                  { color: focused ? theme.colors.primary : theme.colors.textTertiary },
                ]}
              >
                Sell
              </Text>
            </Pressable>
          );
        }

        const badge = meta.name === 'messages' ? messages : 0;

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={meta.label}
            accessibilityState={focused ? { selected: true } : {}}
            style={styles.tab}
          >
            <View style={[styles.iconPill, focused && { backgroundColor: theme.colors.primarySoft }]}>
              <Icon
                name={focused ? meta.iconActive : meta.icon}
                size={22}
                color={focused ? theme.colors.primary : theme.colors.textTertiary}
              />
              {badge > 0 ? (
                <View style={[styles.badge, { backgroundColor: theme.colors.danger }]}>
                  <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
                </View>
              ) : null}
            </View>
            <Text
              style={[
                styles.label,
                { color: focused ? theme.colors.primary : theme.colors.textTertiary },
              ]}
              numberOfLines={1}
            >
              {meta.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.xs,
    shadowColor: '#12141C',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  iconPill: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderRadius: radius.pill,
    position: 'relative',
  },
  label: { ...typography.micro, fontSize: 10.5 },
  badge: {
    position: 'absolute',
    top: -2,
    right: 8,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
  sellSlot: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    marginTop: -26,
  },
  sellFab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#4F46E5',
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
    borderWidth: 4,
    borderColor: '#FFFFFF',
  },
  sellFabFocused: {
    shadowOpacity: 0.55,
    transform: [{ scale: 1.04 }],
  },
  sellLabel: { ...typography.micro, fontSize: 10.5 },
});
