export const inventarioKeys = {
  all: ['inventario'] as const,
  bienes: (page: number, pageSize: number, search: string) =>
    ['inventario', 'bienes', page, pageSize, search] as const,
  bien: (bienId: number) => ['inventario', 'bienes', bienId] as const,
  tiposElemento: ['inventario', 'catalogos', 'tipos-elemento'] as const,
  marcas: ['inventario', 'catalogos', 'marcas'] as const,
  modelos: (tipoId?: number, marcaId?: number) =>
    ['inventario', 'catalogos', 'modelos', tipoId ?? null, marcaId ?? null] as const,
  caracteristicas: (tipoId: number) =>
    ['inventario', 'catalogos', 'tipos-elemento', tipoId, 'caracteristicas'] as const,
  identificadores: (bienId: number) => ['inventario', 'bienes', bienId, 'identificadores'] as const,
  tiposIdentificador: ['inventario', 'catalogos', 'tipos-identificador'] as const,
  asignaciones: (bienId: number) => ['inventario', 'bienes', bienId, 'asignaciones'] as const,
  movimientos: (bienId: number) => ['inventario', 'bienes', bienId, 'movimientos'] as const,
};
