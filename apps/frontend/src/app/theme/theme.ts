import { createTheme } from '@mui/material/styles';
import { appComponents } from './components';
import { appPalette, brandColors } from './palette';
import { appShadows } from './shadows';
import { appTypography } from './typography';

export const theme = createTheme({
  cssVariables: true,
  palette: appPalette,
  typography: appTypography,
  shape: { borderRadius: 14 },
  custom: {
    radius: { sm: '8px', md: '14px', lg: '22px', xl: '28px' },
    surfaceMuted: brandColors.surfaceMuted,
    accentRed: brandColors.accentRed,
    disabled: { background: '#D7E4EC', text: '#526674' },
    shadows: appShadows,
    layout: { sidebarWidth: 264, headerHeight: 72, contentMaxWidth: 1600 },
  },
  components: appComponents,
});
