import { ThemeProvider } from '@mui/material';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { theme } from '../../../app/theme/theme';
import { OrganizationChart, type OrganizationChartNode } from './organization-chart';

const nodes: OrganizationChartNode[] = [
  { id: 1, parentId: null, nombre: 'Dirección Ejecutiva', estado: 'ACTIVA', tipo: 'DIRECCION' },
  { id: 2, parentId: 1, nombre: 'Oficina de Administración', estado: 'ACTIVA' },
  { id: 3, parentId: 2, nombre: 'Unidad de Estadística e Informática', estado: 'INACTIVA' },
  { id: 4, parentId: 1, nombre: 'Departamento de Medicina', estado: 'ACTIVA' },
];

function renderChart(data = nodes) {
  return render(
    <ThemeProvider theme={theme}>
      <OrganizationChart nodes={data} />
    </ThemeProvider>,
  );
}

describe('OrganizationChart', () => {
  it('renders roots, children and grandchildren with hierarchy semantics', () => {
    renderChart();

    expect(screen.getByRole('tree', { name: 'Organigrama institucional' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: 'Unidad: Dirección Ejecutiva' })).toHaveAttribute(
      'aria-level',
      '1',
    );
    expect(
      screen.getByRole('treeitem', { name: 'Unidad: Oficina de Administración' }),
    ).toHaveAttribute('aria-level', '2');
    expect(
      screen.getByRole('treeitem', { name: 'Unidad: Unidad de Estadística e Informática' }),
    ).toHaveAttribute('aria-level', '3');
    expect(
      screen.queryByRole('button', { name: 'Contraer Unidad de Estadística e Informática' }),
    ).not.toBeInTheDocument();
  });

  it('collapses and expands a branch', async () => {
    const user = userEvent.setup();
    renderChart();

    await user.click(screen.getByRole('button', { name: 'Contraer Dirección Ejecutiva' }));
    expect(screen.queryByText('Oficina de Administración')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Expandir Dirección Ejecutiva' }));
    expect(screen.getByText('Oficina de Administración')).toBeInTheDocument();
  });

  it('finds a node locally and keeps its ancestors visible', async () => {
    const user = userEvent.setup();
    renderChart();

    await user.type(screen.getByLabelText('Buscar unidad en el organigrama'), 'estadística');
    expect(await screen.findByText('Unidad de Estadística e Informática')).toBeInTheDocument();
    expect(screen.getByText('Oficina de Administración')).toBeInTheDocument();
  });

  it('clamps zoom between 60% and 140% and resets the view', async () => {
    const user = userEvent.setup();
    renderChart();

    const zoomOut = screen.getByRole('button', { name: 'Reducir zoom' });
    for (let index = 0; index < 6; index += 1) await user.click(zoomOut);
    expect(screen.getByText('60%')).toBeInTheDocument();

    const zoomIn = screen.getByRole('button', { name: 'Aumentar zoom' });
    for (let index = 0; index < 9; index += 1) await user.click(zoomIn);
    expect(screen.getByText('140%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ajustar vista' }));
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('can hide inactive units without deleting their data', async () => {
    const user = userEvent.setup();
    renderChart();

    await user.click(screen.getByRole('button', { name: 'Ocultar inactivas' }));
    expect(screen.getAllByRole('treeitem')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Mostrar inactivas' })).toBeInTheDocument();
  });

  it('renders the empty state without inventing hierarchy data', () => {
    renderChart([]);
    expect(
      screen.getByText('No hay unidades organizacionales para representar.'),
    ).toBeInTheDocument();
  });

  it('provides edit and status actions for each unit when management is allowed', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    const onChangeParent = vi.fn();
    const onChangeStatus = vi.fn();

    render(
      <ThemeProvider theme={theme}>
        <OrganizationChart
          nodes={nodes}
          canManage
          onEdit={onEdit}
          onChangeParent={onChangeParent}
          onChangeStatus={onChangeStatus}
        />
      </ThemeProvider>,
    );

    await user.click(screen.getAllByRole('button', { name: /^Editar / })[1]!);
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));

    await user.click(screen.getAllByRole('button', { name: /^Cambiar padre de / })[1]!);
    expect(onChangeParent).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));

    await user.click(screen.getAllByRole('button', { name: /^Inactivar / })[1]!);
    expect(onChangeStatus).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
  });
});
