import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { RequireSession } from './require-session';

vi.mock('../../features/auth/hooks/use-current-session', () => ({
  useCurrentSession: () => ({ isPending: false, isError: true }),
}));

describe('RequireSession', () => {
  it('redirige a login cuando no existe sesión válida', async () => {
    render(
      <MemoryRouter initialEntries={['/panel']}>
        <Routes>
          <Route element={<RequireSession />}>
            <Route path="/panel" element={<div>Privado</div>} />
          </Route>
          <Route path="/login" element={<div>Acceso requerido</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('Acceso requerido')).toBeInTheDocument();
    expect(screen.queryByText('Privado')).not.toBeInTheDocument();
  });
});
