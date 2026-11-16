export const escaparHtml = (valor: string): string =>
  valor.replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c]!,
  );

export type LogosInstitucionales = { gobierno: string; hospital: string };

export function encabezadoInstitucional(logos?: LogosInstitucionales): string {
  return logos
    ? `<img class="logo-gobierno" src="${escaparHtml(logos.gobierno)}" alt="Gobierno Regional de Lima - Hospital Rezola Cañete"><img class="logo-hospital" src="${escaparHtml(logos.hospital)}" alt="Hospital Regional de Cañete - Rezola">`
    : 'GOBIERNO REGIONAL DE LIMA<br>HOSPITAL REGIONAL DE CAÑETE – REZOLA';
}
