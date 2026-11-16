import { z } from 'zod';

// Catálogo ilustrativo del formato recibido, no un seed ni un contrato HTTP.
export const causasPreview = [
  ['EXCEDENCIA', 'Estado de excedencia'],
  ['OBSOLESCENCIA', 'Obsolescencia técnica'],
  ['ONEROSA', 'Mantenimiento o reparación onerosa'],
  ['SINIESTRO', 'Siniestro o destrucción'],
  ['REPOSICION', 'Reposición'],
  ['CHATARRA', 'Estado de chatarra'],
  ['RAEE', 'Residuos de aparatos eléctricos y electrónicos — RAEE'],
  ['OTROS', 'Otros'],
] as const;

export const condicionesPreview = ['OPERATIVO', 'INOPERATIVO'] as const;
export const estadosPreview = ['BUENO', 'REGULAR', 'MALO_POR_REPARAR', 'MALO_PARA_BAJA'] as const;
export const recomendacionesPreview = ['DAR_DE_BAJA', 'RECUPERAR', 'REASIGNAR'] as const;
export const camposBienPreview = [
  ['unidadOrganica', 'Unidad orgánica'],
  ['responsable', 'Responsable'],
  ['dependencia', 'Dependencia'],
  ['ambiente', 'Ambiente'],
  ['tipoBien', 'Tipo del bien'],
  ['inventario', 'Inventario'],
  ['codigoPatrimonial', 'Código patrimonial'],
  ['descripcion', 'Descripción'],
  ['marca', 'Marca'],
  ['modelo', 'Modelo'],
  ['serie', 'Serie'],
  ['dimensiones', 'Dimensiones'],
  ['color', 'Color'],
  ['fechaAdquisicion', 'Fecha de adquisición'],
] as const;
const datosBienVacios = {
  unidadOrganica: '',
  responsable: '',
  dependencia: '',
  ambiente: '',
  tipoBien: '',
  inventario: '',
  codigoPatrimonial: '',
  descripcion: '',
  marca: '',
  modelo: '',
  serie: '',
  dimensiones: '',
  color: '',
  fechaAdquisicion: '',
};
const seleccion = <T extends readonly [string, ...string[]]>(valores: T) =>
  z
    .union([z.enum(valores), z.literal('')])
    .refine((value) => value !== '', 'Seleccione una opción.');
export const etiquetasPreview: Record<string, string> = {
  OPERATIVO: 'Operativo',
  INOPERATIVO: 'Inoperativo',
  BUENO: 'Bueno',
  REGULAR: 'Regular',
  MALO_POR_REPARAR: 'Malo por reparar',
  MALO_PARA_BAJA: 'Malo para baja',
  DAR_DE_BAJA: 'Dar de baja',
  RECUPERAR: 'Recuperar',
  REASIGNAR: 'Reasignar',
};

// Validación de la vista de prueba. No sustituye las reglas del servidor.
export const evaluacionPreviewSchema = z
  .object({
    datosBien: z.object({
      unidadOrganica: z.string().trim(),
      responsable: z.string().trim(),
      dependencia: z.string().trim(),
      ambiente: z.string().trim(),
      tipoBien: z.string().trim(),
      inventario: z.string().trim(),
      codigoPatrimonial: z.string().trim(),
      descripcion: z.string().trim(),
      marca: z.string().trim(),
      modelo: z.string().trim(),
      serie: z.string().trim(),
      dimensiones: z.string().trim(),
      color: z.string().trim(),
      fechaAdquisicion: z.string().trim(),
    }),
    fechaFicha: z.string().trim(),
    numeroDocumentoOrigen: z.string().trim(),
    numeroExpediente: z.string().trim(),
    incidencia: z.string().trim().min(1, 'Seleccione la incidencia vinculada al bien.'),
    condicion: seleccion(condicionesPreview),
    estadoTecnico: seleccion(estadosPreview),
    fundamentacion: z.string().trim().min(1, 'Ingrese la fundamentación técnica.'),
    recomendacion: seleccion(recomendacionesPreview),
    causas: z
      .array(
        z.enum([
          'EXCEDENCIA',
          'OBSOLESCENCIA',
          'ONEROSA',
          'SINIESTRO',
          'REPOSICION',
          'CHATARRA',
          'RAEE',
          'OTROS',
        ]),
      )
      .min(1, 'Seleccione al menos una causal.'),
    otros: z.string().trim(),
    observaciones: z.string().trim(),
  })
  .superRefine((value, ctx) => {
    if (value.causas.includes('OTROS') && !value.otros) {
      ctx.addIssue({
        code: 'custom',
        path: ['otros'],
        message: 'Describa la causal Otros.',
      });
    }
  });

export type EvaluacionPreviewValues = z.infer<typeof evaluacionPreviewSchema>;

export const ejemploEvaluacion: EvaluacionPreviewValues = {
  datosBien: { ...datosBienVacios },
  fechaFicha: '',
  numeroDocumentoOrigen: '',
  numeroExpediente: '',
  incidencia: 'INC-DEMO-001',
  condicion: 'INOPERATIVO',
  estadoTecnico: 'MALO_PARA_BAJA',
  fundamentacion: 'CPU obsoleto, no apto para uso. El equipo ha superado su vida útil.',
  recomendacion: 'DAR_DE_BAJA',
  causas: ['SINIESTRO', 'CHATARRA'],
  otros: '',
  observaciones: '',
};

export const evaluacionVacia: EvaluacionPreviewValues = {
  numeroDocumentoOrigen: '',
  numeroExpediente: '',
  datosBien: { ...datosBienVacios },
  fechaFicha: '',
  incidencia: '',
  condicion: '',
  estadoTecnico: '',
  fundamentacion: '',
  recomendacion: '',
  causas: [],
  otros: '',
  observaciones: '',
};
