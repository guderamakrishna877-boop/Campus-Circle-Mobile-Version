/**
 * Global toast — subtle top-edge announcements (success / error / info).
 * Mirrors the web `Toast` component's role with native micro-motion.
 */
import { Ionicons } from '@expo/vector-icons';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_META: Record<ToastTone, { icon: keyof typeof Ionicons.glyphMap; colorKey: 'success' | 'danger' | 'primary' }> = {
  success: { icon: 'checkmark-circle', colorKey: 'success' },
  error: { icon: 'alert-circle', colorKey: 'danger' },
  info: { icon: 'information-circle', colorKey: 'primary' },
};

const VISIBLE_MS = 3200;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  // Animated values are stable per provider — memoized, never read from refs during render.
  const opacity = useMemo(() => new Animated.Value(0), []);
  const translateY = useMemo(() => new Animated.Value(-16), []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const hide = useCallback(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: -16, duration: 180, useNativeDriver: true }),
    ]).start(() => setToast(null));
  }, [opacity, translateY]);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      seq.current += 1;
      setToast({ id: seq.current, message, tone });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(hide, VISIBLE_MS);
    },
    [hide],
  );

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  useEffect(() => {
    if (!toast) return;
    opacity.setValue(0);
    translateY.setValue(-16);
    Animated.parallel([
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, friction: 9, tension: 90 }),
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
  }, [toast, opacity, translateY]);

  const meta = toast ? TONE_META[toast.tone] : null;
  const accent = meta ? theme.colors[meta.colorKey] : theme.colors.primary;

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && meta && (
        <Animated.View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={[
            styles.toast,
            {
              top: insets.top + spacing.sm,
              opacity,
              transform: [{ translateY }],
              backgroundColor: theme.colors.surfaceRaised,
              borderColor: theme.colors.border,
              width: Math.min(width - spacing.lg * 2, 420),
            },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: `${accent}1A` }]}>
            <Icon name={meta.icon} size={18} color={accent} />
          </View>
          <Text style={[styles.message, { color: theme.colors.text }]} numberOfLines={3}>
            {toast.message}
          </Text>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
    zIndex: 1000,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    flex: 1,
    ...typography.bodyStrong,
  },
});
