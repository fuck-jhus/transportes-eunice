import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const THEME_KEY = '@map_theme_preference';

// Paleta «Mapa primero»: blanco, negro y un solo acento naranja que marca lo importante.
export const lightColors = {
  canvas: '#f2f3f3',
  surface: '#ffffff',
  surfaceSoft: '#f6f7f7',
  surfaceRaised: '#eef0f0',
  line: '#e3e5e6',
  lineStrong: '#d3d6d8',
  ink: '#0d0d0d',
  muted: '#6b6e70',
  subtle: '#8e9294',
  nav: '#ffffff',
  navSoft: '#f0f1f1',
  navMuted: '#6b6e70',
  scrim: '#0d0d0d80',
  accent: '#0d0d0d',
  accentStrong: '#000000',
  accentSoft: '#f0f1f1',
  accentLine: '#d3d6d8',
  onAccent: '#ffffff',
  highlight: '#ff4f00',
  onHighlight: '#ffffff',
  brand: '#ff4f00',
  onStatus: '#ffffff',
  success: '#1f9d55',
  successSoft: '#e3f5ea',
  warning: '#a14a00',
  warningSoft: '#fff1e0',
  danger: '#d92d20',
  dangerSoft: '#fde7e7',
  focus: '#ff4f00',
  white: '#ffffff',
} as const;

export const darkColors = {
  canvas: '#0a0a0a',
  surface: '#161718',
  surfaceSoft: '#111213',
  surfaceRaised: '#1f2022',
  line: '#26282a',
  lineStrong: '#333638',
  ink: '#f2f3f3',
  muted: '#a3a7aa',
  subtle: '#7d8184',
  nav: '#111213',
  navSoft: '#1f2022',
  navMuted: '#a3a7aa',
  scrim: '#000000b8',
  accent: '#f2f3f3',
  accentStrong: '#ffffff',
  accentSoft: '#1f2022',
  accentLine: '#333638',
  onAccent: '#0d0d0d',
  highlight: '#ff6a26',
  onHighlight: '#ffffff',
  brand: '#ff4f00',
  onStatus: '#0d0d0d',
  success: '#34c778',
  successSoft: '#12261a',
  warning: '#ffb07a',
  warningSoft: '#2b1a0c',
  danger: '#ff6358',
  dangerSoft: '#33181a',
  focus: '#ff6a26',
  white: '#ffffff',
} as const;

export { fonts } from './fonts';

export type AppColors = { readonly [K in keyof typeof lightColors]: string };

interface AppThemeContextValue {
  isDark: boolean;
  colors: AppColors;
  toggleTheme: () => Promise<void>;
}

const AppThemeContext = createContext<AppThemeContextValue>({
  isDark: true,
  colors: darkColors,
  toggleTheme: async () => {},
});

export const AppThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((theme) => setIsDark(theme !== 'light'))
      .catch(() => {});
  }, []);

  const toggleTheme = async () => {
    const next = !isDark;
    setIsDark(next);
    await AsyncStorage.setItem(THEME_KEY, next ? 'dark' : 'light').catch(() => {});
  };

  const value = useMemo(() => ({
    isDark,
    colors: isDark ? darkColors : lightColors,
    toggleTheme,
  }), [isDark]);

  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
};

export const useAppTheme = () => useContext(AppThemeContext);
