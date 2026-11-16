import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import EvaluacionPreviewPage from './evaluacion-preview-page';
import { camposBienPreview } from './evaluacion-preview.schema';

describe('vista de prueba de la ficha de baja', () => {
  it('mantiene los datos al alternar formulario y documento y usa al Jefe UEI', async () => {
    const user = userEvent.setup();
    render(<EvaluacionPreviewPage />);
    for (const [, label] of camposBienPreview) {
      expect(screen.getByLabelText(label)).toHaveValue('');
    }
    await user.type(screen.getByLabelText('Responsable'), 'Responsable ingresado');
    await user.type(screen.getByLabelText('Marca'), 'Marca ingresada');
    await user.type(screen.getByLabelText('Incidencia vinculada'), 'INC-123');
    await user.type(screen.getByLabelText('Número de documento de origen'), 'OF-0042');
    await user.type(screen.getByLabelText('Número de expediente'), 'EXP-00123');
    for (const [label, option] of [
      ['Condición del bien', 'Inoperativo'],
      ['Estado técnico del bien', 'Malo para baja'],
      ['Recomendación técnica', 'Dar de baja'],
    ] as const) {
      await user.click(screen.getByRole('combobox', { name: label }));
      await user.click(screen.getByRole('option', { name: option }));
    }
    await user.click(screen.getByRole('checkbox', { name: 'Obsolescencia técnica' }));
    await user.clear(screen.getByLabelText('Fundamentación técnica'));
    await user.type(
      screen.getByLabelText('Fundamentación técnica'),
      'Diagnóstico de prueba actualizado.',
    );
    await user.click(screen.getByRole('button', { name: 'Validar y ver ficha' }));
    expect(await screen.findByText('Diagnóstico de prueba actualizado.')).toBeInTheDocument();
    expect(screen.getByText('Jefe de la UEI')).toBeInTheDocument();
    expect(screen.getByText('Responsable ingresado')).toBeInTheDocument();
    expect(screen.getByText('Marca ingresada')).toBeInTheDocument();
    expect(screen.getByText('Número de documento de origen: OF-0042')).toBeInTheDocument();
    expect(screen.getByText('Número de expediente: EXP-00123')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Volver a editar' }));
    expect(screen.getByLabelText('Fundamentación técnica')).toHaveValue(
      'Diagnóstico de prueba actualizado.',
    );
    expect(screen.getByLabelText('Responsable')).toHaveValue('Responsable ingresado');
  });

  it('no genera documento si Otros no tiene descripción', async () => {
    const user = userEvent.setup();
    render(<EvaluacionPreviewPage />);
    await user.click(screen.getByRole('checkbox', { name: 'Otros' }));
    await user.click(screen.getByRole('button', { name: 'Validar y ver ficha' }));
    expect(await screen.findByText('Describa la causal Otros.')).toBeInTheDocument();
    expect(screen.queryByText('Vista documental · Sin validez legal')).not.toBeInTheDocument();
  });

  it('conserva una copia incompleta sin confundirla con confirmación técnica', async () => {
    const user = userEvent.setup();
    render(<EvaluacionPreviewPage />);
    await user.clear(screen.getByLabelText('Fundamentación técnica'));
    await user.click(screen.getByRole('button', { name: 'Guardar borrador de prueba' }));
    expect(
      await screen.findByText(/Copia de prueba conservada solo en esta pantalla/),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText('Fundamentación técnica'), 'Otro texto');
    await user.click(screen.getByRole('button', { name: 'Restaurar última copia' }));
    expect(screen.getByLabelText('Fundamentación técnica')).toHaveValue('');
  });
});
