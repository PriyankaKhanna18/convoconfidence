import { useColorScheme } from 'react-native';
import { useApp } from '@/store/useApp';
import { dark, light, Palette } from './tokens';

/** Light is the default; Dark and Match iPhone are options in Settings. */
export function useTheme(): Palette & { isDark: boolean } {
  const pref = useApp((s) => s.theme);
  const system = useColorScheme();
  const isDark = pref === 'Dark' || (pref === 'System' && system === 'dark');
  return { ...(isDark ? dark : light), isDark };
}
