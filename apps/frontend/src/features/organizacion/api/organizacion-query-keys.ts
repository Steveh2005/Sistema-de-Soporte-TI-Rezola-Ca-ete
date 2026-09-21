export const organizacionKeys = {
  all: ['organizacion'] as const,
  unidades: (page: number, size: number, search: string) =>
    ['organizacion', 'unidades', page, size, search] as const,
  unidad: (id: number) => ['organizacion', 'unidades', id] as const,
  arbolUnidades: ['organizacion', 'unidades', 'arbol'] as const,
  ubicaciones: (page: number, size: number, search: string) =>
    ['organizacion', 'ubicaciones', page, size, search] as const,
  ubicacion: (id: number) => ['organizacion', 'ubicaciones', id] as const,
  arbolUbicaciones: ['organizacion', 'ubicaciones', 'arbol'] as const,
  personas: (page: number, size: number, search: string) =>
    ['organizacion', 'personas', page, size, search] as const,
  persona: (id: number) => ['organizacion', 'persona', id] as const,
  funciones: (page: number, size: number, search: string) =>
    ['organizacion', 'funciones', page, size, search] as const,
  funcion: (id: number) => ['organizacion', 'funciones', id] as const,
};
