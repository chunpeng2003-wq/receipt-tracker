import { useColorScheme } from 'react-native';

export interface AppPalette {
  isDark: boolean;
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
}

const LIGHT_PALETTE: AppPalette = {
  isDark: false,
  background: '#F4F7F6',
  surface: '#FFFFFF',
  surfaceAlt: '#ECF2F0',
  border: '#DCE5E2',
  text: '#0F172A',
  textMuted: '#64748B',
  primary: '#0F766E',
  primarySoft: '#CCFBF1',
  primaryText: '#FFFFFF',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
};

const DARK_PALETTE: AppPalette = {
  isDark: true,
  background: '#0B1110',
  surface: '#141D1B',
  surfaceAlt: '#1D2926',
  border: '#273834',
  text: '#F1F5F9',
  textMuted: '#94A3B8',
  primary: '#14B8A6',
  primarySoft: '#134E4A',
  primaryText: '#042F2E',
  success: '#4ADE80',
  successSoft: '#14532D',
  warning: '#FBBF24',
  warningSoft: '#451A03',
  danger: '#F87171',
  dangerSoft: '#450A0A',
};

export function usePalette(): AppPalette {
  const scheme = useColorScheme();
  return scheme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
}
