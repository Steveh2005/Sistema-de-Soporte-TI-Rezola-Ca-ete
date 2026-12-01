/* eslint-disable @typescript-eslint/no-explicit-any -- Adaptador SQL transitorio: contratos de filas se tipan al estabilizar las fichas. */
import { Injectable, Optional } from '@nestjs/common';
import { FichasSoporteService } from './fichas-soporte.service';
import { FichasBajaService } from './fichas-baja.service';
import { leerContenidoPedido, type DatosPedido } from '../domain/contenido-pedido';
import { generarPdfPedido } from '../infrastructure/pdf-pedido';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { encodeVersion, decodeVersion } from '../../soporte/domain/soporte.values';
import { FichaPedidoError } from '../domain/fichas-pedido.errors';
import {
  ArchivoFichaPedidoStorage,
  type ArchivoRecibido,
} from '../infrastructure/archivo-ficha-pedido.storage';
import { FichasPedidoRepository } from '../infrastructure/fichas-pedido.repository';

export type FichaPedidoInput = {
  contenidoPedido?: string;
  numeroDocumento: string;
  numeroExpediente: string;
  fechaEmision: string;
  fechaAprobacionFisica?: string;
  unidadId: number;
  personaId?: number | null;
  incidenciaId?: number | null;
  observaciones?: string | null;
};
@Injectable()
export class FichasPedidoService {
  constructor(
    private readonly database: DatabaseService,
    private readonly repository: FichasPedidoRepository,
    private readonly storage: ArchivoFichaPedidoStorage,
    @Optional() private readonly fichasSoporte?: FichasSoporteService,
    @Optional() private readonly fichasBaja?: FichasBajaService,
  ) {}
  async crear(actorId: number, input: FichaPedidoInput, file: ArchivoRecibido) {
    const data = this.normalizar(input);
    const saved = await this.storage.guardar(
      data.contenidoPedido ? await this.documentoPlantilla(data) : file,
    );
    try {
      const result = await this.database.transaction(async (r) => {
        await this.validarReferencias(r, data);
        const created = (await this.repository.insertar(r, { ...data, actorId }))[0];
        if (!created) throw new Error('No se pudo crear la ficha.');
        if (data.contenidoPedido)
          await r.query(
            'UPDATE sop.ficha_pedido SET contenido_pedido=@1 WHERE ficha_pedido_id=@0',
            [created.fichaPedidoId, JSON.stringify(data.contenidoPedido)],
          );
        created.rowVersion = (
          await this.repository.bloquear(r, created.fichaPedidoId)
        )[0].rowVersion;
        await this.repository.insertarArchivo(r, created.fichaPedidoId, actorId, saved);
        await this.repository.auditoria(
          r,
          actorId,
          created.fichaPedidoId,
          'CREAR_FICHA_PEDIDO',
          'Registro de Ficha de Pedido con documento principal.',
        );
        return created;
      });
      return {
        fichaPedidoId: result.fichaPedidoId,
        version: encodeVersion(Buffer.from(result.rowVersion)),
      };
    } catch (error) {
      await this.storage.eliminar(saved.clave);
      if ((error as { number?: number }).number === 2627)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_DUPLICADA',
          'Ya existe una Ficha de Pedido con el mismo documento y expediente.',
          409,
        );
      throw error;
    }
  }
  async actualizar(
    actorId: number,
    id: number,
    version: string,
    input: FichaPedidoInput,
    file?: ArchivoRecibido,
  ) {
    const data = this.normalizar(input);
    const saved = data.contenidoPedido
      ? await this.storage.guardar(await this.documentoPlantilla(data))
      : file
        ? await this.storage.guardar(file)
        : undefined;
    try {
      const result = await this.database.transaction(async (r) => {
        const locked = (await this.repository.bloquear(r, id))[0];
        if (!locked)
          throw new FichaPedidoError(
            'FICHA_PEDIDO_NO_ENCONTRADA',
            'La Ficha de Pedido no existe.',
            404,
          );
        if (!Buffer.from(locked.rowVersion).equals(decodeVersion(version)))
          throw new FichaPedidoError(
            'CONCURRENCIA_REGISTRO_MODIFICADO',
            'La ficha fue modificada por otra operación.',
            409,
          );
        await this.validarReferencias(r, data);
        if (!data.contenidoPedido) {
          const existing = await r.query(
            'SELECT contenido_pedido contenido FROM sop.ficha_pedido WHERE ficha_pedido_id=@0',
            [id],
          );
          if (existing[0]?.contenido)
            throw new FichaPedidoError(
              'FICHA_PEDIDO_CONTENIDO_REQUERIDO',
              'Envía el contenido del pedido para conservar coherencia con su PDF.',
              422,
            );
        }
        const changed = (await this.repository.actualizar(r, id, decodeVersion(version), data))[0];
        if (!changed)
          throw new FichaPedidoError(
            'CONCURRENCIA_REGISTRO_MODIFICADO',
            'La ficha fue modificada por otra operación.',
            409,
          );
        if (data.contenidoPedido) {
          await r.query(
            'UPDATE sop.ficha_pedido SET contenido_pedido=@1 WHERE ficha_pedido_id=@0',
            [id, JSON.stringify(data.contenidoPedido)],
          );
          changed.rowVersion = (await this.repository.bloquear(r, id))[0].rowVersion;
        }
        if (saved) {
          const old = (await this.repository.archivoVigente(r, id))[0];
          const inserted = (await this.repository.insertarArchivo(r, id, actorId, saved))[0];
          if (old) {
            await this.repository.reemplazarArchivo(r, old.archivoId, inserted.archivoId);
          }
          await this.repository.auditoria(
            r,
            actorId,
            id,
            'REEMPLAZAR_ARCHIVO_FICHA_PEDIDO',
            'Reemplazo del documento principal.',
          );
        }
        await this.repository.auditoria(
          r,
          actorId,
          id,
          'ACTUALIZAR_FICHA_PEDIDO',
          'Actualización de datos permitidos.',
        );
        return changed;
      });
      // Los documentos reemplazados se conservan como evidencia histórica.
      return { fichaPedidoId: id, version: encodeVersion(Buffer.from(result.rowVersion)) };
    } catch (error) {
      if (saved) await this.storage.eliminar(saved.clave);
      if ((error as { number?: number }).number === 2627)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_DUPLICADA',
          'Ya existe una Ficha de Pedido con el mismo documento y expediente.',
          409,
        );
      throw error;
    }
  }
  async listar(input: {
    page?: number;
    pageSize?: number;
    q?: string;
    unidadId?: number;
    estado?: string;
    fechaDesde?: string;
    fechaHasta?: string;
    dependencia?: string;
    registroDocumento?: string;
    registroExpediente?: string;
    incidenciaId?: number;
  }) {
    const page = input.page && input.page > 0 ? input.page : 1;
    const pageSize = [10, 25, 50, 100].includes(input.pageSize ?? 25) ? (input.pageSize ?? 25) : 25;
    const q = input.q?.trim();
    const rows = await this.repository.listar({
      page,
      pageSize,
      ...(q ? { q } : {}),
      ...(input.unidadId ? { unidadId: input.unidadId } : {}),
      ...(input.estado ? { estado: input.estado } : {}),
      ...(input.fechaDesde ? { fechaDesde: input.fechaDesde } : {}),
      ...(input.fechaHasta ? { fechaHasta: input.fechaHasta } : {}),
      ...(input.dependencia ? { dependencia: input.dependencia } : {}),
      ...(input.registroDocumento ? { registroDocumento: input.registroDocumento } : {}),
      ...(input.registroExpediente ? { registroExpediente: input.registroExpediente } : {}),
      ...(input.incidenciaId ? { incidenciaId: input.incidenciaId } : {}),
    });
    const total = Number(rows[0]?.total ?? 0);
    return {
      items: rows.map((r) => ({
        fichaPedidoId: r.fichaPedidoId,
        numeroDocumento: r.numeroDocumento,
        numeroExpediente: r.numeroExpediente,
        fechaEmision: r.fechaEmision,
        fechaAprobacionFisica: r.fechaAprobacionFisica,
        fechaRegistro: new Date(r.fechaRegistro).toISOString(),
        estado: r.estado,
        incidenciaId: r.incidenciaId ?? null,
        unidadSolicitante: { unidadId: r.unidadId, nombre: r.unidadNombre },
        version: encodeVersion(Buffer.from(r.rowVersion)),
      })),
      pagination: { page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) },
    };
  }
  async detalle(id: number) {
    const row = (await this.repository.detalle(id))[0];
    if (!row)
      throw new FichaPedidoError(
        'FICHA_PEDIDO_NO_ENCONTRADA',
        'La Ficha de Pedido no existe.',
        404,
      );
    const contenido = await this.database.query<{ contenido: string | null }>(
      'SELECT contenido_pedido contenido FROM sop.ficha_pedido WHERE ficha_pedido_id=@0',
      [id],
    );
    return {
      contenidoPedido: contenido[0]?.contenido ? leerContenidoPedido(contenido[0].contenido) : null,
      fichaPedidoId: row.fichaPedidoId,
      numeroDocumento: row.numeroDocumento,
      numeroExpediente: row.numeroExpediente,
      fechaEmision: row.fechaEmision,
      fechaAprobacionFisica: row.fechaAprobacionFisica,
      fechaRegistro: new Date(row.fechaRegistro).toISOString(),
      estado: row.estado,
      requiereFichaSoporte:
        row.requiereFichaSoporte === null ? null : Boolean(row.requiereFichaSoporte),
      requiereFichaBaja: row.requiereFichaBaja == null ? null : Boolean(row.requiereFichaBaja),
      observaciones: row.observaciones,
      incidenciaId: row.incidenciaId,
      unidadSolicitante: { unidadId: row.unidadId, nombre: row.unidadNombre },
      personaSolicitante: row.personaId
        ? { personaId: row.personaId, nombres: row.personaNombres, apellidos: row.personaApellidos }
        : null,
      archivo: row.archivoId
        ? {
            archivoId: row.archivoId,
            nombreOriginal: row.nombreArchivo,
            tipoMime: row.tipoMime,
            tamanoBytes: Number(row.tamanoBytes),
          }
        : null,
      version: encodeVersion(Buffer.from(row.rowVersion)),
    };
  }
  async archivo(id: number) {
    const row = (await this.repository.detalle(id))[0];
    if (!row || !row.archivoId)
      throw new FichaPedidoError(
        'FICHA_PEDIDO_ARCHIVO_NO_ENCONTRADO',
        'No existe un documento principal vigente.',
        404,
      );
    return {
      stream: this.storage.abrir(row.claveAlmacenamiento),
      nombre: row.nombreArchivo,
      mime: row.tipoMime,
    };
  }
  historial(id: number) {
    return this.repository.historial(id);
  }
  private async documentoPlantilla(data: {
    contenidoPedido: DatosPedido | null;
    numeroDocumento: string;
    numeroExpediente: string;
    fechaEmision: string;
  }): Promise<ArchivoRecibido> {
    const c = data.contenidoPedido!;
    const fecha = new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${data.fechaEmision}T00:00:00Z`));
    const buffer = await generarPdfPedido({
      ...c,
      numeroDocumento: data.numeroDocumento,
      numeroExpediente: data.numeroExpediente,
      lugarFecha: `${c.lugar}, ${fecha}`,
    });
    return {
      buffer,
      size: buffer.length,
      mimetype: 'application/pdf',
      originalname: 'pedido-provisional.pdf',
    };
  }
  private normalizar(i: FichaPedidoInput) {
    const text = (v: string, n: string) => {
      const r = v?.trim();
      if (!r)
        throw new FichaPedidoError('FICHA_PEDIDO_DATOS_INVALIDOS', `${n} es obligatorio.`, 422);
      return r;
    };
    const fecha = (v: string, n: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`)))
        throw new FichaPedidoError('FICHA_PEDIDO_DATOS_INVALIDOS', `${n} no es válida.`, 422);
      return v;
    };
    const emision = fecha(i.fechaEmision, 'La fecha de emisión'),
      aprobacion = i.fechaAprobacionFisica
        ? fecha(i.fechaAprobacionFisica, 'La fecha de aprobación física')
        : null;
    if (aprobacion && aprobacion < emision)
      throw new FichaPedidoError(
        'FICHA_PEDIDO_FECHAS_INVALIDAS',
        'La aprobación física no puede ser anterior a la emisión.',
        422,
      );
    return {
      contenidoPedido:
        i.contenidoPedido === undefined ? null : leerContenidoPedido(i.contenidoPedido),
      numeroDocumento: text(i.numeroDocumento, 'El número de documento').slice(0, 100),
      numeroExpediente: text(i.numeroExpediente, 'El número de expediente').slice(0, 100),
      fechaEmision: emision,
      fechaAprobacionFisica: aprobacion,
      unidadId: i.unidadId,
      personaId: i.personaId ?? null,
      incidenciaId: i.incidenciaId ?? null,
      observaciones: i.observaciones?.trim().slice(0, 1000) || null,
    };
  }
  private async validarReferencias(r: any, d: any) {
    const units = await r.query(
      `SELECT 1 FROM org.unidad_organizacional WHERE unidad_organizacional_id=@0 AND estado='ACTIVA';`,
      [d.unidadId],
    );
    if (units.length !== 1)
      throw new FichaPedidoError(
        'FICHA_PEDIDO_UNIDAD_INVALIDA',
        'La dependencia solicitante debe estar activa.',
        422,
      );
    if (d.personaId !== null) {
      const people = await r.query(
        `SELECT 1 FROM org.persona WHERE persona_id=@0 AND estado='ACTIVO';`,
        [d.personaId],
      );
      if (people.length !== 1)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_SOLICITANTE_INVALIDO',
          'El solicitante debe estar activo.',
          422,
        );
    }
    if (d.incidenciaId !== null) {
      const incidents = await r.query(`SELECT 1 FROM sop.incidencia WHERE incidencia_id=@0;`, [
        d.incidenciaId,
      ]);
      if (incidents.length !== 1)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_INCIDENCIA_INVALIDA',
          'La incidencia indicada no existe.',
          422,
        );
    }
  }

  async registrarRevision(
    actorId: number,
    fichaId: number,
    decision: 'APROBADA' | 'RECHAZADA',
    observaciones?: string | null,
  ) {
    return this.database.transaction(async (r) => {
      const ficha = (
        await r.query(
          `SELECT unidad_solicitante_id unidadId,estado FROM sop.ficha_pedido WITH (UPDLOCK,HOLDLOCK) WHERE ficha_pedido_id=@0`,
          [fichaId],
        )
      )[0];
      if (!ficha)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_NO_ENCONTRADA',
          'La Ficha de Pedido no existe.',
          404,
        );
      if (ficha.estado === 'ATENDIDO')
        throw new FichaPedidoError(
          'FICHA_PEDIDO_CERRADA',
          'No se puede modificar la revisión de una ficha atendida.',
          409,
        );
      const autoridad = await r.query(
        `SELECT TOP (1) 1 ok
         FROM seg.cuenta_usuario c
         INNER JOIN seg.asignacion_rol_cuenta ar ON ar.cuenta_usuario_id=c.cuenta_usuario_id
         INNER JOIN seg.rol_sistema rol ON rol.rol_sistema_id=ar.rol_sistema_id AND rol.estado='ACTIVO'
         INNER JOIN seg.rol_permiso rp ON rp.rol_sistema_id=rol.rol_sistema_id
         INNER JOIN seg.permiso permiso ON permiso.permiso_id=rp.permiso_id AND permiso.estado='ACTIVO'
         WHERE c.cuenta_usuario_id=@0 AND c.estado='ACTIVA'
           AND ar.vigente_desde<=SYSUTCDATETIME()
           AND (ar.vigente_hasta IS NULL OR ar.vigente_hasta>SYSUTCDATETIME())
           AND permiso.codigo='soporte.fichas.pedido.aprobar.global';`,
        [actorId],
      );
      if (!autoridad.length)
        throw new FichaPedidoError(
          'FICHA_PEDIDO_REVISOR_NO_AUTORIZADO',
          'El usuario no tiene autoridad global de aprobación.',
          422,
        );
      await r.query(
        `UPDATE sop.revision_ficha_pedido SET vigente=0 WHERE ficha_pedido_id=@0 AND vigente=1;`,
        [fichaId],
      );
      const row = (
        await r.query(
          `INSERT sop.revision_ficha_pedido(ficha_pedido_id,decision,cuenta_revisora_id,observaciones) OUTPUT inserted.revision_ficha_pedido_id revisionId,inserted.decision,inserted.fecha_decision fechaDecision,inserted.observaciones VALUES(@0,@1,@2,@3);`,
          [fichaId, decision, actorId, observaciones?.trim() || null],
        )
      )[0];
      await this.repository.auditoria(
        r,
        actorId,
        fichaId,
        'REVISAR_FICHA_PEDIDO',
        `Decisión ${decision}.`,
      );
      return row;
    });
  }
  async aprobarYPrepararFirmaSimulada(actorId: number, fichaId: number, firmaDataUrl?: string, firmaX?: number, firmaY?: number) {
    if (!this.fichasSoporte || !this.fichasBaja) {
      throw new FichaPedidoError('FIRMA_SIMULADA_NO_DISPONIBLE', 'El flujo de firma simulada no está disponible.', 409);
    }
    const bajas = await this.database.query(
      `SELECT 1 FROM sop.ficha_baja WHERE ficha_pedido_id=@0`,
      [fichaId],
    );
    if (bajas.length)
      throw new FichaPedidoError(
        'FICHA_BAJA_REQUIERE_DOBLE_FIRMA',
        'La Ficha de Baja se firma en dos pasos: Especialista y luego Jefe de la UEI.',
        409,
      );
    await this.registrarRevision(actorId, fichaId, 'APROBADA', 'Aprobada y enviada a firma simulada.');
    const asociadas = await this.database.query<any>(
      `SELECT ficha_soporte_tecnico_id fichaSoporteId, NULL fichaBajaId FROM sop.ficha_soporte_tecnico WHERE ficha_pedido_id=@0
       UNION ALL
       SELECT NULL fichaSoporteId, ficha_baja_id fichaBajaId FROM sop.ficha_baja WHERE ficha_pedido_id=@0`,
      [fichaId],
    );
    const versiones: Array<{ tipo: string; id: number; versionId: number }> = [];
    for (const item of asociadas) {
      if (item.fichaSoporteId) {
        const version = await this.fichasSoporte.firmarSimulado(actorId, item.fichaSoporteId, firmaDataUrl, firmaX, firmaY);
        versiones.push({ tipo: 'SOPORTE', id: item.fichaSoporteId, versionId: version.versionId });
      }
    }
    if (versiones.length) {
      await this.database.transaction(async (r) => {
        await r.query(
          `UPDATE sop.ficha_pedido SET estado='ATENDIDO' WHERE ficha_pedido_id=@0 AND estado<>'ATENDIDO'`,
          [fichaId],
        );
        await this.repository.auditoria(
          r,
          actorId,
          fichaId,
          'COMPLETAR_FIRMA_SIMULADA_FICHA_PEDIDO',
          `Firma simulada completada; ${versiones.length} documento(s) generado(s).`,
        );
      });
    }
    return { fichaPedidoId: fichaId, estado: versiones.length ? 'ATENDIDO' : 'EN_FIRMA_SIMULADA', versiones };
  }
  listarRevisiones(fichaId: number) {
    return this.database.query(
      `SELECT r.revision_ficha_pedido_id revisionId,r.decision,r.fecha_decision fechaDecision,r.observaciones,r.vigente,c.nombre_usuario cuentaRevisora
       FROM sop.revision_ficha_pedido r INNER JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=r.cuenta_revisora_id
       WHERE r.ficha_pedido_id=@0 ORDER BY r.fecha_decision DESC,r.revision_ficha_pedido_id DESC`,
      [fichaId],
    );
  }
}
