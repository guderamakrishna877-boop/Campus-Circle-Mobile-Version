import * as Haptics from 'expo-haptics';
import { useCallback } from 'react';
import { Platform } from 'react-native';

/**
 * Haptic feedback helper — no-ops on web and degrades silently if the
 * native module is unavailable.
 */
export function useHaptics() {
  const supported = Platform.OS === 'ios' || Platform.OS === 'android';

  const tap = useCallback(() => {
    if (!supported) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, [supported]);

  const select = useCallback(() => {
    if (!supported) return;
    Haptics.selectionAsync().catch(() => {});
  }, [supported]);

  const success = useCallback(() => {
    if (!supported) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [supported]);

  const warning = useCallback(() => {
    if (!supported) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  }, [supported]);

  const error = useCallback(() => {
    if (!supported) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  }, [supported]);

  return { tap, select, success, warning, error };
}
