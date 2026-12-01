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
  MuiDialog: {
    styleOverrides: {
      paper: {
        '@media (max-width:599.95px)': {
          width: '100%',
          maxWidth: '100%',
          height: '100dvh',
          maxHeight: '100dvh',
          margin: 0,
          borderRadius: 0,
        },
      },
    },
  },
  MuiDialogTitle: {
    styleOverrides: { root: { '@media (max-width:599.95px)': { padding: '16px 18px' } } },
  },
  MuiDialogContent: {
    styleOverrides: { root: { '@media (max-width:599.95px)': { padding: '16px 18px' } } },
  },
  MuiDialogActions: {
    styleOverrides: {
      root: {
        gap: 8,
        flexWrap: 'wrap',
        '@media (max-width:599.95px)': { padding: '12px 18px' },
      },
    },
  },
  MuiTabs: {
    styleOverrides: {
      root: { '@media (max-width:599.95px)': { minHeight: 44, overflowX: 'auto' } },
    },
  },
  MuiTab: {
    styleOverrides: { root: { '@media (max-width:599.95px)': { minWidth: 'max-content', minHeight: 44, paddingInline: 12 } } },
  },
  MuiTableContainer: {
    styleOverrides: { root: { WebkitOverflowScrolling: 'touch' } },
  },
  MuiChip: {
    styleOverrides: { label: { overflow: 'hidden', textOverflow: 'ellipsis' } },
  },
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
      body: { minHeight: '100%', margin: 0, overscrollBehaviorX: 'none' },
      '#root': { minHeight: '100vh' },
      'html, body, #root': { maxWidth: '100%', overflowX: 'clip' },
      '@media (pointer: coarse)': {
        '.MuiButtonBase-root': { minHeight: 44 },
      },
      '@media (max-width:599.95px)': {
        'input, textarea, select': { fontSize: '16px' },
        '::-webkit-scrollbar': { width: 6, height: 6 },
      },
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
