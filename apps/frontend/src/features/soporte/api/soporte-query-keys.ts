export const soporteKeys = {
  all: ['soporte'] as const,
  solicitudes: (
    page: number,
    pageSize: number,
    unidadSolicitanteId?: number,
    fechaRecepcionDesde?: string,
    fechaRecepcionHasta?: string,
  ) =>
    [
      'soporte',
      'solicitudes',
      page,
      pageSize,
      unidadSolicitanteId ?? null,
      fechaRecepcionDesde ?? null,
      fechaRecepcionHasta ?? null,
    ] as const,
  solicitud: (solicitudId: number) => ['soporte', 'solicitudes', solicitudId] as const,
  incidencia: (incidenciaId: number) => ['soporte', 'incidencias', incidenciaId] as const,
  incidencias: () => ['soporte', 'incidencias'] as const,
  politicas: ['soporte', 'politicas-prioridad'] as const,
  politica: (politicaId: number) => ['soporte', 'politicas-prioridad', politicaId] as const,
  clasificaciones: ['soporte', 'clasificaciones'] as const,
};
