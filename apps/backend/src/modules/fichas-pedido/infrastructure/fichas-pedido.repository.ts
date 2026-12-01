/* eslint-disable @typescript-eslint/no-explicit-any -- Adaptador de persistencia SQL con resultados sin metadatos de esquema. */
import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../infrastructure/database/database.service';

@Injectable()
export class FichasPedidoRepository {
  constructor(private readonly database: DatabaseService) {}
  listar(input: {
    page: number;
    pageSize: number;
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
    return this.database.query<any>(
      `SELECT f.ficha_pedido_id fichaPedidoId,f.numero_documento numeroDocumento,f.numero_expediente numeroExpediente,f.fecha_emision fechaEmision,f.fecha_aprobacion_fisica fechaAprobacionFisica,f.fecha_registro fechaRegistro,f.estado,f.incidencia_id incidenciaId,u.unidad_organizacional_id unidadId,u.nombre_oficial unidadNombre,f.row_version rowVersion,COUNT(*) OVER() total FROM sop.ficha_pedido f INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=f.unidad_solicitante_id WHERE (@0 IS NULL OR f.numero_documento LIKE '%' + @0 + '%' OR f.numero_expediente LIKE '%' + @0 + '%') AND (@1 IS NULL OR f.unidad_solicitante_id=@1) AND (@2 IS NULL OR f.estado=@2) AND (@5 IS NULL OR f.fecha_emision>=@5) AND (@6 IS NULL OR f.fecha_emision<=@6) AND (@7 IS NULL OR u.nombre_oficial LIKE '%' + @7 + '%') AND (@8 IS NULL OR f.contenido_pedido LIKE '%' + @8 + '%') AND (@9 IS NULL OR f.numero_expediente LIKE '%' + @9 + '%') AND (@10 IS NULL OR f.incidencia_id=@10) ORDER BY f.fecha_registro DESC,f.ficha_pedido_id DESC OFFSET @3 ROWS FETCH NEXT @4 ROWS ONLY;`,
      [
        input.q ?? null,
        input.unidadId ?? null,
        input.estado ?? null,
        (input.page - 1) * input.pageSize,
        input.pageSize,
        input.fechaDesde ?? null,
        input.fechaHasta ?? null,
        input.dependencia ?? null,
        input.registroDocumento ?? null,
        input.registroExpediente ?? null,
        input.incidenciaId ?? null,
      ],
    );
  }
  detalle(id: number) {
    return this.database.query<any>(
      `SELECT f.ficha_pedido_id fichaPedidoId,f.numero_documento numeroDocumento,f.numero_expediente numeroExpediente,f.fecha_emision fechaEmision,f.fecha_aprobacion_fisica fechaAprobacionFisica,f.fecha_registro fechaRegistro,f.estado,f.requiere_ficha_soporte requiereFichaSoporte,f.requiere_ficha_baja requiereFichaBaja,f.observaciones,f.incidencia_id incidenciaId,f.unidad_solicitante_id unidadId,u.nombre_oficial unidadNombre,f.persona_solicitante_id personaId,p.nombres personaNombres,p.apellidos personaApellidos,f.cuenta_registradora_id cuentaRegistradoraId,f.row_version rowVersion,a.archivo_ficha_pedido_id archivoId,a.clave_almacenamiento claveAlmacenamiento,a.nombre_original nombreArchivo,a.tipo_mime tipoMime,a.tamano_bytes tamanoBytes FROM sop.ficha_pedido f INNER JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=f.unidad_solicitante_id LEFT JOIN org.persona p ON p.persona_id=f.persona_solicitante_id LEFT JOIN sop.archivo_ficha_pedido a ON a.ficha_pedido_id=f.ficha_pedido_id AND a.vigente=1 WHERE f.ficha_pedido_id=@0;`,
      [id],
    );
  }
  bloquear(r: QueryRunner, id: number) {
    return r.query(
      `SELECT ficha_pedido_id fichaPedidoId,row_version rowVersion FROM sop.ficha_pedido WITH(UPDLOCK,HOLDLOCK) WHERE ficha_pedido_id=@0;`,
      [id],
    ) as Promise<any[]>;
  }
  insertar(r: QueryRunner, d: any) {
    return r.query(
      `INSERT sop.ficha_pedido(numero_documento,numero_expediente,fecha_emision,fecha_aprobacion_fisica,unidad_solicitante_id,persona_solicitante_id,cuenta_registradora_id,incidencia_id,estado,observaciones) OUTPUT inserted.ficha_pedido_id fichaPedidoId,inserted.row_version rowVersion VALUES(@0,@1,@2,@3,@4,@5,@6,@7,'PENDIENTE',@8);`,
      [
        d.numeroDocumento,
        d.numeroExpediente,
        d.fechaEmision,
        d.fechaAprobacionFisica,
        d.unidadId,
        d.personaId,
        d.actorId,
        d.incidenciaId,
        d.observaciones,
      ],
    ) as Promise<any[]>;
  }
  actualizar(r: QueryRunner, id: number, version: Buffer, d: any) {
    return r.query(
      `UPDATE sop.ficha_pedido SET numero_documento=@2,numero_expediente=@3,fecha_emision=@4,fecha_aprobacion_fisica=@5,unidad_solicitante_id=@6,persona_solicitante_id=@7,incidencia_id=@8,observaciones=@9 OUTPUT inserted.row_version rowVersion WHERE ficha_pedido_id=@0 AND row_version=@1;`,
      [
        id,
        version,
        d.numeroDocumento,
        d.numeroExpediente,
        d.fechaEmision,
        d.fechaAprobacionFisica,
        d.unidadId,
        d.personaId,
        d.incidenciaId,
        d.observaciones,
      ],
    ) as Promise<any[]>;
  }
  insertarArchivo(r: QueryRunner, id: number, actorId: number, a: any) {
    return r.query(
      `UPDATE sop.archivo_ficha_pedido SET vigente=0,fecha_reemplazo=SYSUTCDATETIME() WHERE ficha_pedido_id=@0 AND vigente=1; INSERT sop.archivo_ficha_pedido(ficha_pedido_id,clave_almacenamiento,nombre_original,tipo_mime,tamano_bytes,hash_sha256,cuenta_registradora_id) OUTPUT inserted.archivo_ficha_pedido_id archivoId VALUES(@0,@1,@2,@3,@4,@5,@6);`,
      [id, a.clave, a.nombreOriginal, a.tipoMime, a.tamanoBytes, a.hash, actorId],
    ) as Promise<any[]>;
  }
  archivoVigente(r: QueryRunner, id: number) {
    return r.query(
      `SELECT archivo_ficha_pedido_id archivoId,clave_almacenamiento clave FROM sop.archivo_ficha_pedido WITH(UPDLOCK,HOLDLOCK) WHERE ficha_pedido_id=@0 AND vigente=1;`,
      [id],
    ) as Promise<any[]>;
  }
  reemplazarArchivo(r: QueryRunner, oldId: number, newId: number) {
    return r.query(
      `UPDATE sop.archivo_ficha_pedido SET vigente=0,fecha_reemplazo=SYSUTCDATETIME(),reemplazado_por_archivo_id=@1 WHERE archivo_ficha_pedido_id=@0;`,
      [oldId, newId],
    );
  }
  historial(id: number) {
    return this.database.query<any>(
      `SELECT registro_auditoria_id auditoriaId,fecha_evento fechaEvento,accion,resultado,detalle FROM aud.registro_auditoria WHERE tipo_objeto='FichaPedido' AND clave_objeto=CONVERT(NVARCHAR(200),@0) ORDER BY fecha_evento DESC,registro_auditoria_id DESC;`,
      [id],
    );
  }
  auditoria(r: QueryRunner, actorId: number, id: number, accion: string, detalle: string) {
    return r.query(
      `INSERT aud.registro_auditoria(fecha_evento,tipo_actor,cuenta_usuario_id,categoria,accion,tipo_objeto,clave_objeto,resultado,detalle,valores_anteriores,valores_nuevos,contexto_tecnico,operacion_id) VALUES(SYSUTCDATETIME(),'CUENTA_USUARIO',@0,'SOPORTE',@1,'FichaPedido',CONVERT(NVARCHAR(200),@2),'EXITO',@3,NULL,NULL,NULL,NULL);`,
      [actorId, accion, id, detalle],
    );
  }
}
