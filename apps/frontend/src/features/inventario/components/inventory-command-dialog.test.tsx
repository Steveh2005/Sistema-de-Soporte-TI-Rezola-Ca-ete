import { ThemeProvider } from '@mui/material';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { theme } from '../../../app/theme/theme';
import { InventoryCommandDialog } from './inventory-command-dialog';

vi.mock('../../organizacion/components/remote-organization-selector', () => ({
  RemoteOrganizationSelector: ({
    kind,
    label,
    value,
    onChange,
  }: {
    kind: 'unidad' | 'ubicacion';
    label: string;
    value: number | null;
    onChange: (value: number | null) => void;
  }) => (
    <label>
      {label}
      <select
        aria-label={label}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
      >
        <option value="">Seleccione</option>
        <option value="8">{kind} 8</option>
        <option value="9">{kind} 9</option>
      </select>
    </label>
  ),
}));

vi.mock('./remote-person-selector', () => ({
  RemotePersonSelector: ({
    value,
    onChange,
  }: {
    value: number | null;
    onChange: (value: number | null) => void;
  }) => (
    <label>
      Persona responsable
      <select
        aria-label="Persona responsable"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
      >
        <option value="">Seleccione</option>
        <option value="20">Persona 20</option>
      </select>
    </label>
  ),
}));

describe('InventoryCommandDialog', () => {
  it('limpia la Persona al cambiar la Unidad responsable', async () => {
    render(
      <ThemeProvider theme={theme}>
        <InventoryCommandDialog open kind="crear-asignacion" onClose={vi.fn()} onSubmit={vi.fn()} />
      </ThemeProvider>,
    );

    await userEvent.click(screen.getByRole('combobox', { name: 'Modalidad' }));
    await userEvent.click(screen.getByRole('option', { name: 'Individual' }));
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Unidad responsable' }),
      '8',
    );
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Persona responsable' }),
      '20',
    );
    expect(screen.getByRole('combobox', { name: 'Persona responsable' })).toHaveValue('20');

    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: 'Unidad responsable' }),
      '9',
    );
    expect(screen.getByRole('combobox', { name: 'Persona responsable' })).toHaveValue('');
  });
});
