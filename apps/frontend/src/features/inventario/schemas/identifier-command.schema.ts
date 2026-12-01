import { z } from 'zod';

export const identifierCommandSchema = z.object({
  tipoId: z.number().int().positive().nullable(),
  valor: z.string().trim().max(200),
  fecha: z.string().min(1, 'Ingrese la fecha efectiva.'),
  periodoAnual: z.number().int().min(2000).max(9999).optional(),
});

export type IdentifierCommandValues = z.infer<typeof identifierCommandSchema>;
