import { useColorScheme } from 'react-native';

import { AppTheme, Theme, themes } from './tokens';

export type { AppTheme, Theme, ThemeColors } from './tokens';
export { palette, radius, shadow, spacing, typography } from './tokens';

/** Resolve the active theme (system default; explicit override supported). */
export function useTheme(override?: Theme): AppTheme {
  const scheme = useColorScheme();
  const resolved: Theme = override ?? (scheme === 'dark' ? 'dark' : 'light');
  return themes[resolved];
}

export function useThemeName(): Theme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? 'dark' : 'light';
}
