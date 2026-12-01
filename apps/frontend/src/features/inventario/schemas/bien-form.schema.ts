import { z } from 'zod';

export const bienFormSchema = z.object({
  tipoId: z.number().int().positive('Seleccione un tipo.'),
  marcaId: z.number().int().positive().nullable(),
  modeloId: z.number().int().positive().nullable(),
  modeloManual: z.string().trim().max(200),
  codigoPatrimonial: z.string().trim().max(200),
  codigoInventario: z.string().trim().max(200),
  numeroSerie: z.string().trim().max(200),
  descripcionInstitucional: z.string().trim().min(1, 'Ingrese una descripción.').max(500),
  color: z.string().trim().max(100),
  fechaAdquisicion: z.string(),
  condicion: z.enum(['OPERATIVO', 'INOPERATIVO']),
  estadoTecnico: z.enum(['BUENO', 'REGULAR', 'MALO_POR_REPARAR', 'MALO_PARA_BAJA']),
  estadoPatrimonial: z.enum(['ACTIVO', 'BAJA_RECOMENDADA']),
  estadoValidacion: z.enum(['PENDIENTE_VALIDACION', 'VALIDADO', 'ANULADO']),
  observaciones: z.string().trim().max(1000),
  caracteristicas: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
});

export type BienFormValues = z.infer<typeof bienFormSchema>;
