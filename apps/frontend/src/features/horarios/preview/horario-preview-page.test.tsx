import { ThemeProvider } from '@mui/material';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

    expect(screen.getByRole('alert')).toHaveTextContent('Vista previa sin persistencia.');
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled();
    const cells = screen.getAllByRole('cell');
    const firstShift = cells.find((cell) => cell.textContent === 'N');
    expect(firstShift).toBeDefined();
    await userEvent.click(firstShift!);
    expect(firstShift).toHaveTextContent('HN');
  });
});
