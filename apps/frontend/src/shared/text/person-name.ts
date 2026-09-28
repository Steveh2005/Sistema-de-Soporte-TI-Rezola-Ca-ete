export function normalizePersonName(value: string): string {
  return value
    .trim()
    .replace(/\s+/gu, ' ')
    .toLocaleLowerCase('es-PE')
    .replace(/(^|[\s'-])\p{L}/gu, (letter) => letter.toLocaleUpperCase('es-PE'));
}

export function formatPersonFullName(nombres = '', apellidos = ''): string {
  return normalizePersonName(`${nombres} ${apellidos}`);
}
