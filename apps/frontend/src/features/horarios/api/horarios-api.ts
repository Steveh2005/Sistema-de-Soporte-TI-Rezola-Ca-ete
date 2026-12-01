import { httpDelete, httpGet, httpPost, httpPut } from '../../../shared/api/http-client';

export type HorarioTurnoCodigo = 'HN' | 'M' | 'T' | 'MT' | 'N' | 'VAC';

export const horariosApi = {
  personasDisponibles: () =>
    httpGet<
      Array<{
        personaId: number;
        nombres: string;
        apellidos: string;
        regimenLaboral: 'NOMBRADO' | 'CAS' | 'LOCADOR' | null;
      }>
    >('/api/v1/horarios/personas-disponibles'),
  consultar: (mes: string) =>
    httpGet<{
      mes: string;
      personas: Array<{
        horarioMensualPersonaId: number;
        personaId: number;
        nombre: string;
        regimen: string;
        servicioArea?: string;
        turnos: Array<{
          fecha: string;
          codigoTurno: HorarioTurnoCodigo;
          horaInicio?: string;
          horaFin?: string;
        }>;
      }>;
    }>(`/api/v1/horarios?mes=${encodeURIComponent(mes)}`),
  agregarPersona: (mes: string, body: { personaId: number; regimen?: string }) =>
    httpPost<{ horarioMensualPersonaId: number }>(
      `/api/v1/horarios/personas?mes=${encodeURIComponent(mes)}`,
      body,
    ),
  prepararMes: (mes: string) =>
    httpPost<{ personasCopiadas: number }>(
      `/api/v1/horarios/preparar-mes?mes=${encodeURIComponent(mes)}`,
    ),
  eliminarPersona: (id: number) =>
    httpDelete<{ eliminado: boolean }>(`/api/v1/horarios/personas/${id}`),
  guardarTurno: (
    id: number,
    body: { fecha: string; codigoTurno: HorarioTurnoCodigo; horaInicio?: string; horaFin?: string },
  ) => httpPut<{ guardado: boolean }>(`/api/v1/horarios/personas/${id}/turno`, body),
  eliminarTurno: (id: number, fecha: string) =>
    httpDelete<{ eliminado: boolean }>(
      `/api/v1/horarios/personas/${id}/turno?fecha=${encodeURIComponent(fecha)}`,
    ),
};
