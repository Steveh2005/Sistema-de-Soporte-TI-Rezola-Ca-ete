import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { decodeVersion, encodeVersion } from '../../inventario/domain/inventario.values';
import { AtencionTecnicaError } from '../domain/atencion-tecnica.errors';

type Crear = { bienId: number; incidenciaId?: number; subtipo: 'MANTENIMIENTO' | 'EVALUACION' };
type Mant = {
  version: string;
  tipo: 'PREVENTIVO' | 'CORRECTIVO';
  diagnostico: string;
  trabajoRealizado: string;
  resultadoTecnico: string;
  recomendacion?: string;
  observaciones?: string;
};
type Eval = {
  version: string;
  resultadoTecnico: string;
  fundamentacion: string;
  recomendacion: 'DAR_DE_BAJA' | 'RECUPERAR' | 'REASIGNAR';
  observaciones?: string;
};
type Uso = {
  version: string;
  componenteId: number;
  unidadComponenteId?: number;
  cantidad: number;
  ubicacionOrigenId: number;
  observaciones?: string;
};

@Injectable()
export class AtencionTecnicaService {
  constructor(private readonly db: DatabaseService) {}

  async listar() {
    const rows = await this.db.query<Record<string, unknown>>(
      `SELECT a.atencion_tecnica_id atencionTecnicaId,a.bien_tecnologico_id bienId,a.incidencia_id incidenciaId,a.estado,a.fecha_creacion fechaCreacion,a.fecha_confirmacion fechaConfirmacion,a.row_version rowVersion,CASE WHEN m.atencion_tecnica_id IS NULL THEN 'EVALUACION' ELSE 'MANTENIMIENTO' END subtipo FROM tec.atencion_tecnica a LEFT JOIN tec.mantenimiento m ON m.atencion_tecnica_id=a.atencion_tecnica_id ORDER BY a.atencion_tecnica_id DESC`,
    );
    return rows.map((x) => this.map(x));
  }
  async obtener(id: number) {
    const row = (
      await this.db.query<Record<string, unknown>>(
        `${this.select()} WHERE a.atencion_tecnica_id=@0`,
        [id],
      )
    )[0];
    if (!row)
      throw new AtencionTecnicaError(
        'ATENCION_NO_ENCONTRADA',
        'La atención técnica no existe.',
        404,
      );
    return this.map(row);
  }
  async crear(cuentaId: number, personaId: number, input: Crear) {
    return this.db.transaction(async (r) => {
      const bien = (
        await r.query('SELECT 1 ok FROM inv.bien_tecnologico WHERE bien_tecnologico_id=@0', [
          input.bienId,
        ])
      )[0];
      if (!bien) throw new AtencionTecnicaError('BIEN_NO_ENCONTRADO', 'El Bien no existe.', 404);
      if (input.subtipo === 'EVALUACION' && !input.incidenciaId)
        throw new AtencionTecnicaError(
          'INCIDENCIA_REQUERIDA',
          'La Evaluación requiere una Incidencia.',
          422,
        );
      if (input.incidenciaId) {
        const inc = (
          await r.query(
            'SELECT bien_tecnologico_id bienId FROM sop.incidencia WHERE incidencia_id=@0',
            [input.incidenciaId],
          )
        )[0];
        if (!inc)
          throw new AtencionTecnicaError(
            'INCIDENCIA_NO_ENCONTRADA',
            'La Incidencia no existe.',
            404,
          );
        if (Number(inc.bienId) !== input.bienId)
          throw new AtencionTecnicaError(
            'CONTEXTO_INCOHERENTE',
            'La Incidencia debe corresponder al mismo Bien.',
            422,
          );
      }
      const created = (
        await r.query(
          'INSERT tec.atencion_tecnica(bien_tecnologico_id,incidencia_id,elaborado_por_persona_id) OUTPUT inserted.atencion_tecnica_id id VALUES(@0,@1,@2)',
          [input.bienId, input.incidenciaId ?? null, personaId],
        )
      )[0];
      await this.audit(r, cuentaId, 'CREAR_ATENCION_TECNICA', Number(created.id));
      return this.obtenerRunner(r, Number(created.id));
    });
  }
  async guardarMantenimiento(personaId: number, id: number, input: Mant) {
    return this.guardarSubtipo(personaId, id, input.version, 'MANTENIMIENTO', async (r) => {
      if (input.tipo === 'CORRECTIVO' && !(await this.contexto(r, id)).incidenciaId)
        throw new AtencionTecnicaError(
          'INCIDENCIA_REQUERIDA',
          'El mantenimiento correctivo requiere una Incidencia.',
          422,
        );
      await r.query(
        'INSERT tec.mantenimiento(atencion_tecnica_id,tipo,diagnostico,trabajo_realizado,resultado_tecnico,recomendacion,observaciones) VALUES(@0,@1,@2,@3,@4,@5,@6)',
        [
          id,
          input.tipo,
          input.diagnostico.trim(),
          input.trabajoRealizado.trim(),
          input.resultadoTecnico.trim(),
          input.recomendacion?.trim() || null,
          input.observaciones?.trim() || null,
        ],
      );
    });
  }
  async guardarEvaluacion(personaId: number, id: number, input: Eval) {
    return this.guardarSubtipo(personaId, id, input.version, 'EVALUACION', async (r) => {
      if (!(await this.contexto(r, id)).incidenciaId)
        throw new AtencionTecnicaError(
          'INCIDENCIA_REQUERIDA',
          'La Evaluación requiere una Incidencia.',
          422,
        );
      await r.query(
        'INSERT tec.evaluacion_tecnica(atencion_tecnica_id,resultado_tecnico,fundamentacion,recomendacion,observaciones) VALUES(@0,@1,@2,@3,@4)',
        [
          id,
          input.resultadoTecnico.trim(),
          input.fundamentacion.trim(),
          input.recomendacion,
          input.observaciones?.trim() || null,
        ],
      );
    });
  }
  async confirmar(
    cuentaId: number,
    personaId: number,
    id: number,
    version: string,
    subtipo: 'MANTENIMIENTO' | 'EVALUACION',
  ) {
    return this.db.transaction(async (r) => {
      const a = await this.contexto(r, id);
      if (a.estado === 'CONFIRMADA')
        throw new AtencionTecnicaError(
          'ATENCION_YA_CONFIRMADA',
          'La Atención ya fue confirmada.',
          409,
        );
      const has = (
        await r.query(
          `SELECT 1 ok FROM ${subtipo === 'MANTENIMIENTO' ? 'tec.mantenimiento' : 'tec.evaluacion_tecnica'} WHERE atencion_tecnica_id=@0`,
          [id],
        )
      )[0];
      if (!has)
        throw new AtencionTecnicaError(
          'SUBTIPO_INCOMPLETO',
          'Debe registrar el detalle técnico antes de confirmar.',
          422,
        );
      if (subtipo === 'MANTENIMIENTO') await this.consumirUsos(r, id);
      if (subtipo === 'EVALUACION') {
        const e = (
          await r.query(
            'SELECT recomendacion FROM tec.evaluacion_tecnica WHERE atencion_tecnica_id=@0',
            [id],
          )
        )[0];
        if (e.recomendacion === 'DAR_DE_BAJA')
          await r.query(
            "UPDATE inv.bien_tecnologico SET estado_tecnico='MALO_PARA_BAJA',estado_patrimonial='BAJA_RECOMENDADA' WHERE bien_tecnologico_id=@0",
            [a.bienId],
          );
      }
      const changed = await r.query(
        "UPDATE tec.atencion_tecnica SET estado='CONFIRMADA',confirmado_por_persona_id=@1,fecha_confirmacion=SYSUTCDATETIME() WHERE atencion_tecnica_id=@0 AND estado='EN_ELABORACION' AND row_version=@2; SELECT @@ROWCOUNT changed",
        [id, personaId, decodeVersion(version)],
      );
      if (!Number(changed[1]?.[0]?.changed ?? changed[0]?.changed))
        throw new AtencionTecnicaError(
          'VERSION_CONFLICTO',
          'La Atención fue modificada por otra operación.',
          409,
        );
      await this.audit(r, cuentaId, 'CONFIRMAR_ATENCION_TECNICA', id);
      return this.obtenerRunner(r, id);
    });
  }
  async registrarUso(cuentaId: number, id: number, input: Uso) {
    return this.db.transaction(async (r) => {
      const a = await this.contexto(r, id);
      if (a.estado !== 'EN_ELABORACION')
        throw new AtencionTecnicaError(
          'ATENCION_NO_EDITABLE',
          'Solo se registran usos en elaboración.',
          409,
        );
      if (
        (
          await r.query('SELECT 1 ok FROM tec.evaluacion_tecnica WHERE atencion_tecnica_id=@0', [
            id,
          ])
        )[0]
      )
        throw new AtencionTecnicaError(
          'USO_SOLO_MANTENIMIENTO',
          'Los componentes solo se usan en Mantenimiento.',
          422,
        );
      const touch = await r.query(
        'UPDATE tec.atencion_tecnica SET estado=estado WHERE atencion_tecnica_id=@0 AND row_version=@1; SELECT @@ROWCOUNT changed',
        [id, decodeVersion(input.version)],
      );
      if (!Number(touch[1]?.[0]?.changed ?? touch[0]?.changed))
        throw new AtencionTecnicaError(
          'VERSION_CONFLICTO',
          'La Atención fue modificada por otra operación.',
          409,
        );
      await r.query(
        'INSERT tec.uso_componente_mantenimiento(atencion_tecnica_id,componente_accesorio_id,unidad_componente_id,cantidad,ubicacion_origen_id,observaciones) VALUES(@0,@1,@2,@3,@4,@5)',
        [
          id,
          input.componenteId,
          input.unidadComponenteId ?? null,
          input.cantidad,
          input.ubicacionOrigenId,
          input.observaciones?.trim() || null,
        ],
      );
      await this.audit(r, cuentaId, 'REGISTRAR_USO_COMPONENTE', id);
      return this.obtenerRunner(r, id);
    });
  }
  private async consumirUsos(r: QueryRunner, atencionId: number) {
    const usos = await r.query(
      'SELECT uso_componente_mantenimiento_id id,componente_accesorio_id componenteId,unidad_componente_id unidadId,cantidad,ubicacion_origen_id ubicacionId,observaciones FROM tec.uso_componente_mantenimiento WITH(UPDLOCK,HOLDLOCK) WHERE atencion_tecnica_id=@0 AND movimiento_componente_id IS NULL',
      [atencionId],
    );
    for (const uso of usos) {
      const componente = (
        await r.query(
          'SELECT estado FROM stock.componente_accesorio WITH(UPDLOCK,HOLDLOCK) WHERE componente_accesorio_id=@0',
          [uso.componenteId],
        )
      )[0];
      if (!componente || componente.estado !== 'ACTIVO')
        throw new AtencionTecnicaError(
          'COMPONENTE_NO_UTILIZABLE',
          'Un componente usado no está activo.',
          422,
        );
      if (uso.unidadId) {
        const unidad = (
          await r.query(
            'SELECT componente_accesorio_id componenteId,estado FROM stock.unidad_componente WITH(UPDLOCK,HOLDLOCK) WHERE unidad_componente_id=@0',
            [uso.unidadId],
          )
        )[0];
        if (
          !unidad ||
          Number(unidad.componenteId) !== Number(uso.componenteId) ||
          unidad.estado !== 'NORMAL' ||
          Number(uso.cantidad) !== 1
        )
          throw new AtencionTecnicaError(
            'UNIDAD_NO_CONSUMIBLE',
            'La unidad debe corresponder al componente, estar NORMAL y consumirse en cantidad 1.',
            422,
          );
      }
      const saldo = (
        await r.query(
          `SELECT COALESCE(SUM(CASE WHEN ubicacion_destino_id=@1 THEN cantidad ELSE 0 END)-SUM(CASE WHEN ubicacion_origen_id=@1 THEN cantidad ELSE 0 END),0) cantidad FROM stock.movimiento_componente WITH(UPDLOCK,HOLDLOCK) WHERE componente_accesorio_id=@0 AND estado='EFECTIVO' AND (ubicacion_origen_id=@1 OR ubicacion_destino_id=@1)`,
          [uso.componenteId, uso.ubicacionId],
        )
      )[0];
      if (Number(saldo?.cantidad ?? 0) < Number(uso.cantidad))
        throw new AtencionTecnicaError(
          'STOCK_INSUFICIENTE',
          'No hay saldo suficiente para confirmar el mantenimiento.',
          422,
        );
      const movimiento = (
        await r.query(
          "INSERT stock.movimiento_componente(componente_accesorio_id,unidad_componente_id,tipo,cantidad,ubicacion_origen_id,fecha_efectiva,atencion_tecnica_id,observaciones) OUTPUT inserted.movimiento_componente_id id VALUES(@0,@1,'CONSUMO',@2,@3,SYSUTCDATETIME(),@4,@5)",
          [
            uso.componenteId,
            uso.unidadId ?? null,
            uso.cantidad,
            uso.ubicacionId,
            atencionId,
            uso.observaciones ?? null,
          ],
        )
      )[0];
      await r.query(
        'UPDATE tec.uso_componente_mantenimiento SET movimiento_componente_id=@1 WHERE uso_componente_mantenimiento_id=@0 AND movimiento_componente_id IS NULL',
        [uso.id, movimiento.id],
      );
    }
  }
  private async guardarSubtipo(
    personaId: number,
    id: number,
    version: string,
    subtipo: string,
    execute: (r: QueryRunner) => Promise<void>,
  ) {
    return this.db.transaction(async (r) => {
      const a = await this.contexto(r, id);
      if (a.estado !== 'EN_ELABORACION')
        throw new AtencionTecnicaError(
          'ATENCION_NO_EDITABLE',
          'Solo se edita una Atención en elaboración.',
          409,
        );
      const another = await r.query(
        `SELECT 1 ok FROM ${subtipo === 'MANTENIMIENTO' ? 'tec.evaluacion_tecnica' : 'tec.mantenimiento'} WHERE atencion_tecnica_id=@0`,
        [id],
      );
      if (another[0])
        throw new AtencionTecnicaError(
          'SUBTIPO_INCOHERENTE',
          'La Atención ya tiene otro subtipo.',
          409,
        );
      const exists = await r.query(
        `SELECT 1 ok FROM ${subtipo === 'MANTENIMIENTO' ? 'tec.mantenimiento' : 'tec.evaluacion_tecnica'} WHERE atencion_tecnica_id=@0`,
        [id],
      );
      if (exists[0])
        throw new AtencionTecnicaError(
          'SUBTIPO_YA_REGISTRADO',
          'El detalle ya fue registrado; cree una nueva atención para corregirlo.',
          409,
        );
      const touch = await r.query(
        'UPDATE tec.atencion_tecnica SET estado=estado WHERE atencion_tecnica_id=@0 AND row_version=@1; SELECT @@ROWCOUNT changed',
        [id, decodeVersion(version)],
      );
      if (!Number(touch[1]?.[0]?.changed ?? touch[0]?.changed))
        throw new AtencionTecnicaError(
          'VERSION_CONFLICTO',
          'La Atención fue modificada por otra operación.',
          409,
        );
      await execute(r);
      await this.audit(r, personaId, `REGISTRAR_${subtipo}`, id);
      return this.obtenerRunner(r, id);
    });
  }
  private async contexto(r: QueryRunner, id: number) {
    const x = (
      await r.query(
        'SELECT atencion_tecnica_id id,bien_tecnologico_id bienId,incidencia_id incidenciaId,estado FROM tec.atencion_tecnica WITH(UPDLOCK,HOLDLOCK) WHERE atencion_tecnica_id=@0',
        [id],
      )
    )[0];
    if (!x)
      throw new AtencionTecnicaError(
        'ATENCION_NO_ENCONTRADA',
        'La atención técnica no existe.',
        404,
      );
    return x as { id: number; bienId: number; incidenciaId: number | null; estado: string };
  }
  private async obtenerRunner(r: QueryRunner, id: number) {
    const x = (await r.query(`${this.select()} WHERE a.atencion_tecnica_id=@0`, [id]))[0];
    return this.map(x);
  }
  private select() {
    return `SELECT a.atencion_tecnica_id atencionTecnicaId,a.bien_tecnologico_id bienId,a.incidencia_id incidenciaId,a.estado,a.fecha_creacion fechaCreacion,a.fecha_confirmacion fechaConfirmacion,a.row_version rowVersion,CASE WHEN m.atencion_tecnica_id IS NOT NULL THEN 'MANTENIMIENTO' WHEN e.atencion_tecnica_id IS NOT NULL THEN 'EVALUACION' ELSE NULL END subtipo FROM tec.atencion_tecnica a LEFT JOIN tec.mantenimiento m ON m.atencion_tecnica_id=a.atencion_tecnica_id LEFT JOIN tec.evaluacion_tecnica e ON e.atencion_tecnica_id=a.atencion_tecnica_id`;
  }
  private map(x: Record<string, unknown>) {
    const { rowVersion, ...result } = x;
    return { ...result, version: encodeVersion(Buffer.from(rowVersion as Uint8Array)) };
  }
  private audit(r: QueryRunner, cuentaId: number, accion: string, id: number) {
    return r.query(
      "INSERT aud.registro_auditoria(fecha_evento,tipo_actor,cuenta_usuario_id,categoria,accion,tipo_objeto,clave_objeto,resultado) VALUES(SYSUTCDATETIME(),'CUENTA_USUARIO',@0,'ATENCION_TECNICA',@1,'AtencionTecnica',CONVERT(NVARCHAR(200),@2),'EXITO')",
      [cuentaId, accion, id],
    );
  }
}
