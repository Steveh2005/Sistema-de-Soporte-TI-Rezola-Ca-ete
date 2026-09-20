import type { appShadows } from './shadows';

declare module '@mui/material/styles' {
  interface Theme {
    custom: {
      radius: { sm: string; md: string; lg: string; xl: string };
      surfaceMuted: string;
      accentRed: string;
      disabled: { background: string; text: string };
      shadows: typeof appShadows;
      layout: { sidebarWidth: number; headerHeight: number; contentMaxWidth: number };
    };
  }
  interface ThemeOptions {
    custom?: Theme['custom'];
  }
}

export {};
