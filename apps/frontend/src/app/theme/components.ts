import type { Components, Theme } from '@mui/material/styles';

export const appComponents: Components<Theme> = {
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: ({ theme, ownerState }) => ({
        minHeight: 44,
        borderRadius: theme.custom.radius.md,
        transition: 'background-color 160ms ease, box-shadow 160ms ease, transform 160ms ease',
        ...(ownerState.variant === 'contained' &&
          ownerState.color === 'primary' && {
            boxShadow: theme.custom.shadows.raised,
            '&:hover': {
              backgroundColor: theme.palette.primary.dark,
              boxShadow: theme.custom.shadows.glass,
            },
            '&.Mui-disabled': {
              color: theme.custom.disabled.text,
              backgroundColor: theme.custom.disabled.background,
              boxShadow: 'none',
              opacity: 1,
              cursor: 'not-allowed',
            },
          }),
      }),
    },
  },
  MuiTextField: { defaultProps: { fullWidth: true, variant: 'outlined' } },
  MuiOutlinedInput: {
    styleOverrides: {
      root: ({ theme }) => ({
        minHeight: 52,
        borderRadius: theme.custom.radius.sm,
        backgroundColor: theme.palette.background.paper,
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 2 },
      }),
    },
  },
  MuiIconButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        '&:focus-visible': { outline: `3px solid ${theme.palette.info.main}`, outlineOffset: 2 },
      }),
    },
  },
  MuiCssBaseline: {
    styleOverrides: (theme) => ({
      '*': { boxSizing: 'border-box' },
      html: { minHeight: '100%', backgroundColor: theme.palette.background.default },
      body: { minHeight: '100%', margin: 0 },
      '#root': { minHeight: '100vh' },
      'a:focus-visible, button:focus-visible': {
        outline: `3px solid ${theme.palette.info.main}`,
        outlineOffset: 2,
      },
      '@media (prefers-reduced-motion: reduce)': {
        '*, *::before, *::after': {
          animationDuration: '0.01ms !important',
          transitionDuration: '0.01ms !important',
        },
      },
    }),
  },
};
