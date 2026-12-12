import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { palette, radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';
import { useHaptics } from '@/hooks/useHaptics';

const HIGHLIGHTS: { icon: keyof typeof import('@expo/vector-icons').Ionicons.glyphMap; title: string; copy: string }[] = [
  { icon: 'storefront-outline', title: 'Buy & sell on campus', copy: 'Find hostel gear, books and tech from students you can trust.' },
  { icon: 'chatbubbles-outline', title: 'Chat safely in-app', copy: 'Meet, negotiate and arrange handoffs without sharing your number.' },
  { icon: 'shield-checkmark-outline', title: 'Verified students only', copy: 'College ID verification keeps the circle closed to your campus.' },
];

/** Brand welcome — the app's first impression. */
export default function Welcome() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['#4F46E5', '#6D5BF5', '#8B5CF6']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={[styles.heroInner, { paddingTop: insets.top + spacing.xxl }]}>
          <View style={styles.brandRow}>
            <View style={styles.logoMark}>
              <Icon name="people" size={26} color="#FFFFFF" />
            </View>
            <Text style={styles.brand}>Campus Circle</Text>
          </View>

          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>
              Students have it.{'\n'}Students need it.{'\n'}
              <Text style={styles.heroTitleAccent}>We connect them.</Text>
            </Text>
            <Text style={styles.heroSub}>
              The trusted marketplace for your campus — buy, sell and chat with
              students from your own college.
            </Text>
          </View>

          <View style={styles.heroArt}>
            <View style={styles.artCard}>
              <View style={styles.artThumb}>
                <Icon name="laptop-outline" size={30} color={palette.indigo600} />
              </View>
              <View style={styles.artLines}>
                <View style={[styles.artLine, { width: '85%' }]} />
                <View style={[styles.artLine, { width: '55%' }]} />
                <View style={[styles.artPrice, { backgroundColor: palette.amber100 }]}>
                  <Text style={styles.artPriceText}>₹12,500</Text>
                </View>
              </View>
            </View>
            <View style={[styles.artCard, styles.artCardBack]}>
              <View style={[styles.artThumb, { backgroundColor: palette.emerald100 }]}>
                <Icon name="book-outline" size={26} color={palette.emerald600} />
              </View>
              <View style={styles.artLines}>
                <View style={[styles.artLine, { width: '70%' }]} />
                <View style={[styles.artLine, { width: '45%' }]} />
              </View>
            </View>
          </View>
        </View>
      </LinearGradient>

      <View
        style={[
          styles.sheet,
          {
            backgroundColor: theme.colors.background,
            paddingBottom: insets.bottom + spacing.xl,
          },
        ]}
      >
        <View style={styles.highlights}>
          {HIGHLIGHTS.map((h) => (
            <View key={h.title} style={styles.highlight}>
              <View style={[styles.highlightIcon, { backgroundColor: theme.colors.primarySoft }]}>
                <Icon name={h.icon} size={19} color={theme.colors.primary} />
              </View>
              <View style={styles.flex}>
                <Text style={[styles.highlightTitle, { color: theme.colors.text }]}>{h.title}</Text>
                <Text style={[styles.highlightCopy, { color: theme.colors.textSecondary }]}>{h.copy}</Text>
              </View>
            </View>
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptics.tap();
            router.push('/(auth)/signup');
          }}
          style={({ pressed }) => [
            styles.cta,
            { backgroundColor: pressed ? theme.colors.primaryPressed : theme.colors.primary, transform: pressed ? [{ scale: 0.985 }] : [] },
          ]}
        >
          <Text style={styles.ctaText}>Get started</Text>
          <Icon name="arrow-forward" size={18} color="#FFFFFF" />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptics.tap();
            router.push('/(auth)/login');
          }}
          style={styles.loginRow}
        >
          <Text style={[styles.loginText, { color: theme.colors.textSecondary }]}>
            Already a member?{' '}
            <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Log in</Text>
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  hero: { flex: 1 },
  heroInner: {
    flex: 1,
    paddingHorizontal: spacing.xxl,
    paddingBottom: spacing.xxl,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  logoMark: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  brand: { color: '#FFFFFF', ...typography.h2, fontWeight: '800' },
  heroCopy: { marginTop: spacing.huge, gap: spacing.md },
  heroTitle: { color: '#FFFFFF', ...typography.display, fontSize: 34, lineHeight: 42 },
  heroTitleAccent: { color: '#FFE9A8' },
  heroSub: {
    color: 'rgba(255,255,255,0.85)',
    ...typography.body,
    fontSize: 16,
    lineHeight: 24,
    maxWidth: 340,
  },
  heroArt: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 180,
  },
  artCard: {
    position: 'absolute',
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    padding: spacing.lg,
    width: 240,
    shadowColor: '#1E1B4B',
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 12,
    transform: [{ rotate: '-4deg' }],
  },
  artCardBack: {
    transform: [{ rotate: '5deg' }, { translateY: -64 }, { translateX: 34 }],
    opacity: 0.92,
    width: 210,
  },
  artThumb: {
    width: 58,
    height: 58,
    borderRadius: radius.sm,
    backgroundColor: palette.indigo50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artLines: { flex: 1, gap: 8, justifyContent: 'center' },
  artLine: { height: 9, borderRadius: 5, backgroundColor: '#E7E9F4' },
  artPrice: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 2,
  },
  artPriceText: { color: palette.amber600, fontSize: 12, fontWeight: '800' },
  sheet: {
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xxl,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    gap: spacing.xl,
  },
  highlights: { gap: spacing.lg },
  highlight: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  highlightIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  highlightTitle: { ...typography.bodyStrong, fontWeight: '700' },
  highlightCopy: { ...typography.caption, fontSize: 13, lineHeight: 18, marginTop: 2 },
  cta: {
    height: 54,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  ctaText: { color: '#FFFFFF', ...typography.h3, fontWeight: '800' },
  loginRow: { alignItems: 'center', paddingVertical: spacing.xs },
  loginText: { ...typography.bodyStrong },
});
