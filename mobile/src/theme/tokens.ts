/**
 * Campus Circle design tokens — a premium, modern marketplace identity.
 * Clean soft-neutral surfaces, a sophisticated indigo primary, warm amber
 * accent, crisp typography scale, generous radii and subtle layered shadows.
 * Both light and dark themes read from the same semantic token names.
 */

export const palette = {
  white: '#FFFFFF',
  black: '#000000',

  // Neutrals (slightly cool gray — reads "premium" next to indigo)
  ink: '#0B0D14',
  inkSoft: '#141722',
  slate900: '#171A26',
  slate800: '#1F2333',
  slate700: '#2A2F42',
  slate600: '#3B4157',
  slate500: '#5C6175',
  slate400: '#8A90A3',
  slate300: '#B4B9C8',
  slate200: '#DDE0EA',
  slate100: '#EDEFF5',
  slate50: '#F5F6FA',

  // Brand — indigo
  indigo700: '#3730A3',
  indigo600: '#4F46E5',
  indigo500: '#6366F1',
  indigo400: '#818CF8',
  indigo100: '#E0E7FF',
  indigo50: '#EEF2FF',

  // Accent — amber (sell CTA highlights, price emphasis)
  amber600: '#D97706',
  amber500: '#F59E0B',
  amber100: '#FEF3C7',
  amber50: '#FFFBEB',

  // Status
  emerald600: '#059669',
  emerald500: '#10B981',
  emerald100: '#D1FAE5',
  rose600: '#E11D48',
  rose500: '#F43F5E',
  rose100: '#FFE4E6',
  sky500: '#0EA5E9',
  sky100: '#E0F2FE',
} as const;

export interface ThemeColors {
  // surfaces
  background: string;
  surface: string;
  surfaceRaised: string;
  surfaceSunken: string;
  surfaceHover: string;
  // text
  text: string;
  textSecondary: string;
  textTertiary: string;
  textInverse: string;
  // brand
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  primaryText: string;
  accent: string;
  accentSoft: string;
  // lines
  border: string;
  borderStrong: string;
  // status
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerPressed: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  // misc
  overlay: string;
  skeleton: string;
  skeletonHighlight: string;
  tabBar: string;
  tabBarBorder: string;
  bubbleMine: string;
  bubbleTheirs: string;
  favorite: string;
}

export const lightColors: ThemeColors = {
  background: palette.slate50,
  surface: palette.white,
  surfaceRaised: palette.white,
  surfaceSunken: palette.slate100,
  surfaceHover: palette.indigo50,

  text: '#12141C',
  textSecondary: palette.slate500,
  textTertiary: palette.slate400,
  textInverse: palette.white,

  primary: palette.indigo600,
  primaryPressed: palette.indigo700,
  primarySoft: palette.indigo50,
  primaryText: palette.indigo700,
  accent: palette.amber500,
  accentSoft: palette.amber100,

  border: '#E8EAF2',
  borderStrong: palette.slate200,

  success: palette.emerald600,
  successSoft: palette.emerald100,
  warning: palette.amber600,
  warningSoft: palette.amber100,
  danger: palette.rose500,
  dangerPressed: palette.rose600,
  dangerSoft: palette.rose100,
  info: palette.sky500,
  infoSoft: palette.sky100,

  overlay: 'rgba(11, 13, 20, 0.45)',
  skeleton: '#E9EBF2',
  skeletonHighlight: '#F4F5F9',
  tabBar: 'rgba(255,255,255,0.96)',
  tabBarBorder: '#E8EAF2',
  bubbleMine: palette.indigo600,
  bubbleTheirs: palette.slate100,
  favorite: palette.rose500,
};

export const darkColors: ThemeColors = {
  background: palette.ink,
  surface: palette.slate900,
  surfaceRaised: palette.slate800,
  surfaceSunken: '#10131C',
  surfaceHover: palette.slate800,

  text: '#F2F4F8',
  textSecondary: '#A2A8BD',
  textTertiary: '#767D94',
  textInverse: palette.ink,

  primary: palette.indigo500,
  primaryPressed: palette.indigo400,
  primarySoft: 'rgba(99, 102, 241, 0.16)',
  primaryText: palette.indigo400,
  accent: palette.amber500,
  accentSoft: 'rgba(245, 158, 11, 0.16)',

  border: '#262B3B',
  borderStrong: '#333950',

  success: '#34D399',
  successSoft: 'rgba(52, 211, 153, 0.16)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.16)',
  danger: '#FB7185',
  dangerPressed: '#F43F5E',
  dangerSoft: 'rgba(251, 113, 133, 0.16)',
  info: '#38BDF8',
  infoSoft: 'rgba(56, 189, 248, 0.16)',

  overlay: 'rgba(0, 0, 0, 0.6)',
  skeleton: '#232736',
  skeletonHighlight: '#2C3145',
  tabBar: 'rgba(20, 23, 34, 0.96)',
  tabBarBorder: '#262B3B',
  bubbleMine: palette.indigo500,
  bubbleTheirs: palette.slate800,
  favorite: '#FB7185',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  gutter: 20,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 30,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: '800' as const, letterSpacing: -0.6 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '800' as const, letterSpacing: -0.4 },
  h2: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const, letterSpacing: -0.3 },
  h3: { fontSize: 17, lineHeight: 23, fontWeight: '700' as const, letterSpacing: -0.2 },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '600' as const, letterSpacing: 0.3 },
  price: { fontSize: 18, lineHeight: 24, fontWeight: '800' as const, letterSpacing: -0.3 },
} as const;

export type Theme = 'light' | 'dark';

export interface AppTheme {
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
}

export const themes: Record<Theme, AppTheme> = {
  light: { colors: lightColors, spacing, radius, typography },
  dark: { colors: darkColors, spacing, radius, typography },
};

/** Soft layered shadow — subtle, never heavy. */
export function shadow(level: 1 | 2 | 3, scheme: Theme) {
  const isDark = scheme === 'dark';
  if (isDark) {
    const dark = [
      { shadowOpacity: 0.3, shadowRadius: 6, shadowColor: '#000', elevation: 3 },
      { shadowOpacity: 0.36, shadowRadius: 12, shadowColor: '#000', elevation: 6 },
      { shadowOpacity: 0.42, shadowRadius: 20, shadowColor: '#000', elevation: 12 },
    ];
    return dark[level - 1];
  }
  const light = [
    {
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowColor: '#12141C',
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    {
      shadowOpacity: 0.1,
      shadowRadius: 16,
      shadowColor: '#12141C',
      shadowOffset: { width: 0, height: 6 },
      elevation: 6,
    },
    {
      shadowOpacity: 0.14,
      shadowRadius: 28,
      shadowColor: '#12141C',
      shadowOffset: { width: 0, height: 12 },
      elevation: 14,
    },
  ];
  return light[level - 1];
}
