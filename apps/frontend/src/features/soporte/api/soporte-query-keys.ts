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
  clasificaciones: ['soporte', 'clasificaciones'] as const,
};
