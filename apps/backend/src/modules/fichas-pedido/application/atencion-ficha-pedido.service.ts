/* eslint-disable @typescript-eslint/no-explicit-any -- Adaptador SQL transitorio: contratos de filas se tipan al estabilizar las fichas. */
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { FichaPedidoError } from '../domain/fichas-pedido.errors';
@Injectable()
export class AtencionFichaPedidoService {
  constructor(private readonly db: DatabaseService) {}
  listarIntervenciones(id: number) {
    return this.db.query<{
      secuencia: number;
      fecha: Date;
      diagnostico: string | null;
      accionesRealizadas: string;
      solucionAplicada: string | null;
    }>(
      `SELECT i.secuencia, i.fecha, i.diagnostico,
              i.acciones_realizadas accionesRealizadas, i.solucion_aplicada solucionAplicada
       FROM sop.atencion_ficha_pedido a
       JOIN sop.intervencion_ficha_pedido i ON i.atencion_ficha_pedido_id = a.atencion_ficha_pedido_id
       WHERE a.ficha_pedido_id = @0
       ORDER BY i.secuencia DESC;`,
      [id],
    );
  }
  async iniciar(actor: number, id: number) {
    return this.db.transaction(async (r) => {
      const f = (
        await r.query(
          `SELECT estado FROM sop.ficha_pedido WITH(UPDLOCK,HOLDLOCK) WHERE ficha_pedido_id=@0;`,
          [id],
        )
      )[0];
      if (!f)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_NO_ENCONTRADA',
          'La Ficha de Pedido no existe.',
          404,
        );
      if (f.estado !== 'PENDIENTE')
        throw new FichaPedidoError(
          'FICHA_PEDIDO_TRANSICION_INVALIDA',
          'La ficha ya fue iniciada.',
          409,
        );
      await r.query(
        `INSERT sop.atencion_ficha_pedido(ficha_pedido_id,cuenta_iniciadora_id) VALUES(@0,@1); UPDATE sop.ficha_pedido SET estado='EN_PROCESO' WHERE ficha_pedido_id=@0;`,
        [id, actor],
      );
      await this.audit(
        r,
        actor,
        id,
        'INICIAR_ATENCION_FICHA_PEDIDO',
        'Inicio explícito de atención técnica.',
      );
      return { fichaPedidoId: id, estado: 'EN_PROCESO' };
    });
  }
  async intervenir(
    actor: number,
    id: number,
    input: {
      diagnostico?: string;
      accionesRealizadas: string;
      solucionAplicada?: string;
      observaciones?: string;
    },
  ) {
    return this.db.transaction(async (r) => {
      const a = await this.atencion(r, id);
      this.requireActive(a);
      const seq = (
        await r.query(
          `SELECT ISNULL(MAX(secuencia),0)+1 secuencia FROM sop.intervencion_ficha_pedido WITH(UPDLOCK,HOLDLOCK) WHERE atencion_ficha_pedido_id=@0;`,
          [a.atencion_ficha_pedido_id],
        )
      )[0].secuencia;
      await r.query(
        `INSERT sop.intervencion_ficha_pedido(atencion_ficha_pedido_id,secuencia,cuenta_tecnico_id,diagnostico,acciones_realizadas,solucion_aplicada,observaciones) VALUES(@0,@1,@2,@3,@4,@5,@6); UPDATE sop.atencion_ficha_pedido SET fecha_confirmacion=NULL,cuenta_confirmadora_id=NULL WHERE atencion_ficha_pedido_id=@0;`,
        [
          a.atencion_ficha_pedido_id,
          seq,
          actor,
          input.diagnostico?.trim() || null,
          this.text(input.accionesRealizadas, 'Las acciones realizadas'),
          input.solucionAplicada?.trim() || null,
          input.observaciones?.trim() || null,
        ],
      );
      await this.audit(r, actor, id, 'REGISTRAR_INTERVENCION_FICHA_PEDIDO', `Intervención ${seq}.`);
      return { secuencia: seq };
    });
  }
  async participante(actor: number, id: number, cuenta: number) {
    return this.db.transaction(async (r) => {
      const a = await this.atencion(r, id);
      this.requireActive(a);
      const valid = await r.query(
        `SELECT 1 FROM seg.cuenta_usuario c INNER JOIN seg.asignacion_rol_cuenta ar ON ar.cuenta_usuario_id=c.cuenta_usuario_id INNER JOIN seg.rol_permiso rp ON rp.rol_sistema_id=ar.rol_sistema_id INNER JOIN seg.permiso p ON p.permiso_id=rp.permiso_id WHERE c.cuenta_usuario_id=@0 AND c.estado='ACTIVA' AND p.codigo='soporte.fichas.pedido.atender' AND ar.vigente_hasta IS NULL;`,
        [cuenta],
      );
      if (valid.length !== 1)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_PARTICIPANTE_NO_AUTORIZADO',
          'El participante no cuenta con autorización UEI vigente.',
          422,
        );
      await r.query(
        `IF NOT EXISTS(SELECT 1 FROM sop.participante_atencion_ficha_pedido WHERE atencion_ficha_pedido_id=@0 AND cuenta_usuario_id=@1) INSERT sop.participante_atencion_ficha_pedido(atencion_ficha_pedido_id,cuenta_usuario_id) VALUES(@0,@1);`,
        [a.atencion_ficha_pedido_id, cuenta],
      );
      await this.audit(
        r,
        actor,
        id,
        'AGREGAR_PARTICIPANTE_FICHA_PEDIDO',
        'Participante incorporado.',
      );
    });
  }
  cerrarSimple(
    actor: number,
    id: number,
    input?: { diagnostico?: string; accionesRealizadas?: string; solucionAplicada?: string },
  ) {
    return this.db.transaction(async (r) => {
      const a = await this.atencion(r, id);
      if (a.requiere_ficha_soporte || a.requiere_ficha_baja)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_REQUIERE_DOCUMENTOS',
          'La ficha requiere Soporte o Baja. Confirma la atención por el flujo documental.',
          409,
        );
      if (a.estado === 'ATENDIDO') return { fichaPedidoId: id, estado: 'ATENDIDO' };

      const tieneDocumentos = await r.query(
        `SELECT 1 FROM sop.ficha_soporte_tecnico WHERE ficha_pedido_id=@0
         UNION ALL SELECT 1 FROM sop.ficha_baja WHERE ficha_pedido_id=@0;`,
        [id],
      );
      if (tieneDocumentos.length)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_REQUIERE_DOCUMENTOS',
          'La ficha ya tiene documentos de Soporte o Baja asociados.',
          409,
        );

      if (input) {
        await this.intervenir(actor, id, {
          diagnostico: this.text(input.diagnostico, 'El diagnóstico'),
          accionesRealizadas: this.text(input.accionesRealizadas, 'Las acciones realizadas'),
          solucionAplicada: this.text(input.solucionAplicada, 'La solución aplicada'),
        });
      }
      await r.query(
        `UPDATE sop.ficha_pedido SET requiere_ficha_soporte=0, requiere_ficha_baja=0 WHERE ficha_pedido_id=@0;`,
        [id],
      );
      return this.confirmar(actor, id);
    });
  }
  async confirmar(actor: number, id: number) {
    return this.db.transaction(async (r) => {
      const a = await this.atencion(r, id);
      this.requireActive(a);
      const f = (
        await r.query(
          `SELECT requiere_ficha_soporte requiereFichaSoporte,requiere_ficha_baja requiereFichaBaja FROM sop.ficha_pedido WITH(UPDLOCK,HOLDLOCK) WHERE ficha_pedido_id=@0`,
          [id],
        )
      )[0];
      if (f?.requiereFichaSoporte == null || f?.requiereFichaBaja == null)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_TIPO_ATENCION_PENDIENTE',
          'Debe definir los requisitos de Ficha de Soporte y Baja antes de confirmar.',
          422,
        );
      const ok =
        (
          await r.query(
            `SELECT 1 FROM sop.intervencion_ficha_pedido WHERE atencion_ficha_pedido_id=@0 AND diagnostico IS NOT NULL AND solucion_aplicada IS NOT NULL;`,
            [a.atencion_ficha_pedido_id],
          )
        ).length > 0;
      if (!ok)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_REQUISITOS_CIERRE',
          'Se requiere al menos una intervención con diagnóstico y solución.',
          422,
        );
      const pendiente = Boolean(f.requiereFichaSoporte) || Boolean(f.requiereFichaBaja);
      await r.query(
        `UPDATE sop.atencion_ficha_pedido SET fecha_confirmacion=SYSUTCDATETIME(),cuenta_confirmadora_id=@1 WHERE atencion_ficha_pedido_id=@0; ${pendiente ? '' : "UPDATE sop.ficha_pedido SET estado='ATENDIDO' WHERE ficha_pedido_id=@2;"}`,
        [a.atencion_ficha_pedido_id, actor, id],
      );
      await this.audit(
        r,
        actor,
        id,
        'CONFIRMAR_ATENCION_FICHA_PEDIDO',
        pendiente
          ? 'Atención confirmada; el cierre documental sigue pendiente.'
          : 'Atención simple confirmada y cerrada.',
      );
      return { fichaPedidoId: id, estado: pendiente ? 'EN_PROCESO' : 'ATENDIDO' };
    });
  }
  async retomar(actor: number, id: number, motivo: string) {
    return this.db.transaction(async (r) => {
      const a = await this.atencion(r, id);
      this.requireActive(a);
      if (!a.fecha_confirmacion)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_SIN_CONFIRMACION',
          'No existe confirmación técnica vigente que retomar.',
          409,
        );
      await r.query(
        `UPDATE sop.atencion_ficha_pedido SET fecha_confirmacion=NULL,cuenta_confirmadora_id=NULL WHERE atencion_ficha_pedido_id=@0;`,
        [a.atencion_ficha_pedido_id],
      );
      await this.audit(
        r,
        actor,
        id,
        'RETOMAR_ATENCION_FICHA_PEDIDO',
        this.text(motivo, 'El motivo'),
      );
    });
  }
  private async atencion(r: any, id: number) {
    const a = (
      await r.query(
        `SELECT a.*,f.estado,f.requiere_ficha_soporte,f.requiere_ficha_baja FROM sop.atencion_ficha_pedido a WITH(UPDLOCK,HOLDLOCK) INNER JOIN sop.ficha_pedido f WITH(UPDLOCK,HOLDLOCK) ON f.ficha_pedido_id=a.ficha_pedido_id WHERE a.ficha_pedido_id=@0;`,
        [id],
      )
    )[0];
    if (!a)
      throw new FichaPedidoError(
        'FICHA_PEDIDO_ATENCION_NO_INICIADA',
        'La atención no ha sido iniciada.',
        409,
      );
    return a;
  }
  private requireActive(a: any) {
    if (a.estado === 'ATENDIDO')
      throw new FichaPedidoError(
        'FICHA_PEDIDO_ATENDIDA',
        'La ficha atendida no puede reabrirse.',
        409,
      );
  }
  private text(v: string | undefined, n: string) {
    const t = v?.trim();
    if (!t) throw new FichaPedidoError('FICHA_PEDIDO_DATOS_INVALIDOS', `${n} es obligatorio.`, 422);
    return t;
  }
  private audit(r: any, a: number, id: number, x: string, d: string) {
    return r.query(
      `INSERT aud.registro_auditoria(fecha_evento,tipo_actor,cuenta_usuario_id,categoria,accion,tipo_objeto,clave_objeto,resultado,detalle) VALUES(SYSUTCDATETIME(),'CUENTA_USUARIO',@0,'SOPORTE',@1,'FichaPedido',CONVERT(NVARCHAR(200),@2),'EXITO',@3);`,
      [a, x, id, d],
    );
  }
}
