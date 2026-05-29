import { DarkTheme as NavigationDarkTheme, type Theme as NavigationTheme } from '@react-navigation/native';
import { MD3DarkTheme, type MD3Theme } from 'react-native-paper';

export const colors = {
  background: '#0B0F14',
  card: '#151A21',
  cardElevated: '#1A2029',
  primary: '#22C55E',
  secondary: '#3B82F6',
  text: '#FFFFFF',
  mutedText: '#94A3B8',
  border: '#223042',
  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 28,
};

export const paperTheme: MD3Theme = {
  ...MD3DarkTheme,
  roundness: radius.md,
  colors: {
    ...MD3DarkTheme.colors,
    primary: colors.primary,
    secondary: colors.secondary,
    background: colors.background,
    surface: colors.card,
    surfaceVariant: colors.cardElevated,
    onSurface: colors.text,
    onBackground: colors.text,
    onPrimary: colors.background,
    onSecondary: colors.text,
    outline: colors.border,
    outlineVariant: colors.border,
  },
};

export const navigationTheme: NavigationTheme = {
  ...NavigationDarkTheme,
  colors: {
    ...NavigationDarkTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.card,
    text: colors.text,
    border: colors.border,
    notification: colors.secondary,
  },
};
