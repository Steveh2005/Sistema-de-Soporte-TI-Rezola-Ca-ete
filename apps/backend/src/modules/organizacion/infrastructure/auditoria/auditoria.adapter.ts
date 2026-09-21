import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../../infrastructure/database/database.service';
import {
  AuditoriaPort,
  type EventoAuditoriaOrganizacion,
} from '../../application/ports/auditoria.port';

@Injectable()
export class SqlAuditoriaOrganizacionAdapter extends AuditoriaPort {
  constructor(private readonly database: DatabaseService) {
    super();
  }

  registrar(evento: EventoAuditoriaOrganizacion): Promise<void> {
    return this.database.transaction(async (runner) => {
      await runner.query(
        `INSERT INTO aud.registro_auditoria
         (fecha_evento, tipo_actor, cuenta_usuario_id, categoria, accion, tipo_objeto,
          clave_objeto, resultado, detalle, valores_anteriores, valores_nuevos,
          contexto_tecnico, operacion_id)
         VALUES
         (SYSUTCDATETIME(), 'CUENTA_USUARIO', @0, 'ORGANIZACION', @1, @2,
          CONVERT(NVARCHAR(200), @3), @4, NULL, @5, @6, NULL, @7);`,
        [
          evento.actor.cuentaId,
          evento.accion,
          evento.tipoObjeto,
          evento.claveObjeto,
          evento.resultado,
          evento.valoresAnteriores ? JSON.stringify(evento.valoresAnteriores) : null,
          evento.valoresNuevos ? JSON.stringify(evento.valoresNuevos) : null,
          evento.actor.operationId,
        ],
      );
    });
  }
}
