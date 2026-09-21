import type { ActorOperacion } from '../../domain/organizacion.models';

export interface EventoAuditoriaOrganizacion {
  accion: string;
  tipoObjeto: string;
  claveObjeto: number;
  resultado: 'EXITO';
  actor: ActorOperacion;
  valoresAnteriores?: Record<string, unknown> | null;
  valoresNuevos?: Record<string, unknown> | null;
}

export abstract class AuditoriaPort {
  abstract registrar(evento: EventoAuditoriaOrganizacion): Promise<void>;
}
