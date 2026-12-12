import React, { useEffect, useMemo } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

/** Determinate upload/progress bar (0–100). */
export function ProgressBar({
  progress,
  showLabel = false,
  height = 6,
}: {
  progress: number;
  showLabel?: boolean;
  height?: number;
}) {
  const theme = useTheme();
  const clamped = Math.max(0, Math.min(100, progress));

  return (
    <View style={styles.wrap}>
      <View style={[styles.track, { height, backgroundColor: theme.colors.surfaceSunken }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${clamped}%`,
              height,
              backgroundColor: theme.colors.primary,
            },
          ]}
        />
      </View>
      {showLabel ? (
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
          {Math.round(clamped)}%
        </Text>
      ) : null}
    </View>
  );
}

/** Indeterminate slim bar for ambiguous loading (e.g. query refetch). */
export function IndeterminateBar({ height = 3 }: { height?: number }) {
  const theme = useTheme();
  const translate = useMemo(() => new Animated.Value(-120), []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(translate, {
        toValue: 320,
        duration: 900,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [translate]);

  return (
    <View style={[styles.track, { height, backgroundColor: theme.colors.surfaceSunken, overflow: 'hidden' }]}>
      <Animated.View
        style={[
          styles.indeterminate,
          {
            height,
            backgroundColor: theme.colors.primary,
            transform: [{ translateX: translate }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, borderRadius: 999, overflow: 'hidden' },
  fill: { borderRadius: 999 },
  label: { ...typography.micro, minWidth: 32, textAlign: 'right' },
  indeterminate: { position: 'absolute', left: 0, width: 90, borderRadius: 999 },
});
