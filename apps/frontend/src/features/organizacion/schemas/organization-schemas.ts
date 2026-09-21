import { z } from 'zod';
export const unidadSchema = z.object({
  nombre: z.string().trim().min(2, 'Ingresa un nombre.'),
  tipo: z.string().trim().optional(),
  criticidad: z.enum(['', 'NORMAL', 'ALTA', 'CRITICA']),
  padreId: z.number().nullable().optional(),
  observaciones: z.string().optional(),
});
export const ubicacionSchema = z.object({
  nombre: z.string().trim().min(2, 'Ingresa un nombre.'),
  tipo: z.enum(['SEDE', 'EDIFICIO', 'PABELLON', 'PISO', 'AMBIENTE']),
  padreId: z.number().nullable().optional(),
  observaciones: z.string().optional(),
});
export const funcionSchema = z.object({
  codigo: z
    .string()
    .trim()
    .regex(/^[A-Z0-9_]+$/, 'Usa letras mayúsculas, números y guion bajo.'),
  nombre: z.string().trim().min(2, 'Ingresa un nombre.'),
  descripcion: z.string().optional(),
});
export type UnidadForm = z.infer<typeof unidadSchema>;
export type UbicacionForm = z.infer<typeof ubicacionSchema>;
export type FuncionForm = z.infer<typeof funcionSchema>;
