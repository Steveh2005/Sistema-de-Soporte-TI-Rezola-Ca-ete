import { ThemeProvider } from '@mui/material';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { theme } from '../../../app/theme/theme';
import HorarioPreviewPage from './horario-preview-page';

describe('HorarioPreviewPage', () => {
  it('permite probar la asignación local de un turno sin guardar datos', async () => {
    render(
      <ThemeProvider theme={theme}>
        <HorarioPreviewPage />
      </ThemeProvider>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('guardan automáticamente');
    expect(screen.getByRole('table', { name: 'Rol institucional mensual' })).toBeInTheDocument();
    expect(screen.getByText('Resultados del horario')).toBeInTheDocument();
  });
});
