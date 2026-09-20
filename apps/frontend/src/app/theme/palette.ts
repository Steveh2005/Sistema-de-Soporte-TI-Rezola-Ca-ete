export const brandColors = {
  primary: '#075985',
  primaryDark: '#064663',
  primaryLight: '#0A6FAE',
  accentRed: '#C8102E',
  background: '#F3F7FA',
  surface: '#FFFFFF',
  surfaceMuted: '#EAF1F6',
  textPrimary: '#16232D',
  textSecondary: '#5D6B77',
  border: '#D8E2EA',
  success: '#2E7D32',
  warning: '#A15C00',
  error: '#B42318',
  info: '#0A6FAE',
} as const;

export const appPalette = {
  mode: 'light' as const,
  primary: {
    main: brandColors.primary,
    dark: brandColors.primaryDark,
    light: brandColors.primaryLight,
  },
  secondary: { main: brandColors.accentRed },
  background: { default: brandColors.background, paper: brandColors.surface },
  text: { primary: brandColors.textPrimary, secondary: brandColors.textSecondary },
  divider: brandColors.border,
  success: { main: brandColors.success },
  warning: { main: brandColors.warning },
  error: { main: brandColors.error },
  info: { main: brandColors.info },
};
