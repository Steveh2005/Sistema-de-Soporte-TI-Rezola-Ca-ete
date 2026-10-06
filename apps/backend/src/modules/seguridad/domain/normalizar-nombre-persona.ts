export function normalizarNombrePersona(valor: string): string {
  return valor
    .trim()
    .replace(/\s+/gu, ' ')
    .toLocaleLowerCase('es-PE')
    .replace(/(^|[\s'-])\p{L}/gu, (letra) => letra.toLocaleUpperCase('es-PE'));
}
