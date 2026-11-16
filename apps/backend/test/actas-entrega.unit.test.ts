import { describe, expect, it, vi } from 'vitest';
import type { DatabaseService } from '../src/infrastructure/database/database.service';
import { ActasEntregaService } from '../src/modules/actas-entrega/application/actas-entrega.service';
import type { PdfActaEntregaGenerator } from '../src/modules/actas-entrega/infrastructure/pdf-acta-entrega.generator';

describe('Actas: asociación de bienes', () => {
  it('vincula el bien solicitado al detalle y conserva su condición como snapshot', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce([{ condicion: 'OPERATIVO', ev: 'VALIDADO', ep: 'ACTIVO' }])
      .mockResolvedValueOnce([{ n: 1 }])
      .mockResolvedValueOnce([{ id: 51 }])
      .mockImplementationOnce(async (statement: string, parameters: unknown[]) => {
        // Reproducir el contrato del driver: cada placeholder debe recibir un valor.
        const placeholders = [...statement.matchAll(/@(\d+)/g)].map((match) => Number(match[1]));
        for (const index of placeholders) {
          if (parameters[index] === undefined) throw new Error(`Falta parámetro @${index}`);
        }
        return [];
      });
    const database = {
      transaction: async (operation: (runner: { query: typeof query }) => Promise<unknown>) =>
        operation({ query }),
    } as unknown as DatabaseService;
    const service = new ActasEntregaService(database, {} as PdfActaEntregaGenerator);
    await expect(service.agregarBien(1012, 17, 1037)).resolves.toEqual({
      detalleActaEntregaId: 51,
    });
    expect(query.mock.calls[3]?.[1]).toEqual([51, 1037, 'OPERATIVO']);
  });
});
