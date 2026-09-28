import { z } from 'zod';

export const inventoryCommandSchema = z
  .object({
    modalidad: z.enum(['INDIVIDUAL', 'UNIDAD_ORGANIZACIONAL']).optional(),
    unidadId: z.number().int().positive().nullable(),
    ubicacionId: z.number().int().positive().nullable(),
    personaId: z.number().int().positive().nullable(),
    fecha: z.string().min(1, 'Ingrese la fecha efectiva.'),
    motivo: z.string().max(1000).optional(),
    observaciones: z.string().max(1000).optional(),
    observacionesMovimiento: z.string().max(1000).optional(),
  })
  .superRefine((value, context) => {
    if (value.modalidad === 'INDIVIDUAL' && !value.personaId) {
      context.addIssue({ code: 'custom', path: ['personaId'], message: 'Seleccione una persona.' });
    }
  });

export type InventoryCommandValues = z.infer<typeof inventoryCommandSchema>;
