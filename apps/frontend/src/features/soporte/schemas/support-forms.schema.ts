import { z } from 'zod';
import type { CrearIncidenciaInput, CrearSolicitudInput } from '../types/soporte';

export const incidenciaFormSchema = z.object({
  clasificacionIncidenciaId: z.number().int().positive('Seleccione una clasificación.'),
  bienTecnologicoId: z.number().int().positive().nullable(),
  referenciaOriginalBien: z.string().trim().max(500),
  problema: z.string().trim().min(1, 'Describa el problema.').max(4000),
  impacto: z.enum(['BAJO', 'MEDIO', 'ALTO']),
  severidad: z.enum(['BAJA', 'MEDIA', 'ALTA']),
  observaciones: z.string().trim().max(1000),
});

export const solicitudFormSchema = z.object({
  referenciasExternas: z.string().trim().max(1000),
  asunto: z.string().trim().min(1, 'Ingrese el asunto.').max(300),
  descripcion: z.string().trim().min(1, 'Ingrese la descripción.').max(4000),
  unidadSolicitanteId: z.number().int().positive('Seleccione una Unidad solicitante.'),
  personaSolicitanteId: z.number().int().positive().nullable(),
  remitenteSnapshot: z.string().trim().max(300),
  observaciones: z.string().trim().max(1000),
  primeraIncidencia: incidenciaFormSchema,
});

export const actualizarUnidadFormSchema = z.object({
  unidadSolicitanteId: z.number().int().positive('Seleccione una Unidad solicitante.'),
});

export type IncidenciaFormValues = z.infer<typeof incidenciaFormSchema>;
export type SolicitudFormValues = z.infer<typeof solicitudFormSchema>;
export type ActualizarUnidadFormValues = z.infer<typeof actualizarUnidadFormSchema>;

const nullableText = (value: string): string | null => value.trim() || null;

export function incidenciaInput(values: IncidenciaFormValues): CrearIncidenciaInput {
  return {
    clasificacionIncidenciaId: values.clasificacionIncidenciaId,
    bienTecnologicoId: values.bienTecnologicoId,
    referenciaOriginalBien: nullableText(values.referenciaOriginalBien),
    problema: values.problema.trim(),
    impacto: values.impacto,
    severidad: values.severidad,
    observaciones: nullableText(values.observaciones),
  };
}

export function solicitudInput(values: SolicitudFormValues): CrearSolicitudInput {
  return {
    referenciasExternas: nullableText(values.referenciasExternas),
    asunto: values.asunto.trim(),
    descripcion: values.descripcion.trim(),
    unidadSolicitanteId: values.unidadSolicitanteId,
    personaSolicitanteId: values.personaSolicitanteId,
    remitenteSnapshot: nullableText(values.remitenteSnapshot),
    observaciones: nullableText(values.observaciones),
    primeraIncidencia: incidenciaInput({
      ...values.primeraIncidencia,
      problema: values.descripcion.trim(),
    }),
  };
}
