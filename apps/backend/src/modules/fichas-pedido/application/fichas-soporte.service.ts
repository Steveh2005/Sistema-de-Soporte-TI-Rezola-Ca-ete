/* eslint-disable @typescript-eslint/no-explicit-any -- Adaptador SQL transitorio: contratos de filas se tipan al estabilizar las fichas. */
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { decodeVersion, encodeVersion } from '../../soporte/domain/soporte.values';
import { FichaPedidoError } from '../domain/fichas-pedido.errors';
import { PdfFichaSoporteGenerator } from '../infrastructure/pdf-ficha-soporte.generator';
import { PdfFichaSoporteStorage } from '../infrastructure/pdf-ficha-soporte.storage';

type Input = {
  fechaIntervencion: string;
  bienTecnologicoId?: number | undefined;
  componenteAccesorioId?: number | undefined;
  identificacionManual?: string | undefined;
  caracteristicasManual?: string | undefined;
  problemaReportado?: string | undefined;
  diagnostico?: string | undefined;
  trabajoRealizado?: string | undefined;
  solucionResultado?: string | undefined;
  observaciones?: string | undefined;
};
@Injectable()
export class FichasSoporteService {
  constructor(
    private readonly db: DatabaseService,
    private readonly pdf: PdfFichaSoporteGenerator,
    private readonly storage: PdfFichaSoporteStorage,
  ) {}
  async definirRequisito(actor: number, fp: number, requiere: boolean) {
    return this.db.transaction(async (r) => {
      const f = (
        await r.query(
          `SELECT ficha_pedido_id,estado,requiere_ficha_soporte FROM sop.ficha_pedido WITH(UPDLOCK,HOLDLOCK) WHERE ficha_pedido_id=@0`,
          [fp],
        )
      )[0];
      if (!f) throw this.err('FICHA_PEDIDO_NO_ENCONTRADA', 'La Ficha de Pedido no existe.', 404);
      if (f.estado === 'ATENDIDO')
        throw this.err(
          'FICHA_PEDIDO_ATENDIDA',
          'No se puede alterar el cierre de una ficha atendida.',
          409,
        );
      const docs = await r.query(
        `SELECT 1 FROM sop.ficha_soporte_tecnico WHERE ficha_pedido_id=@0`,
        [fp],
      );
      if (!requiere && docs.length)
        throw this.err(
          'FICHA_PEDIDO_FS_EXISTENTE',
          'No se puede retirar el requisito mientras existan Fichas de Soporte.',
          422,
        );
      await r.query(
        `UPDATE sop.ficha_pedido SET requiere_ficha_soporte=@1 WHERE ficha_pedido_id=@0`,
        [fp, requiere ? 1 : 0],
      );
      await this.audit(
        r,
        actor,
        fp,
        'DEFINIR_REQUISITO_FICHA_SOPORTE',
        requiere ? 'Requiere Ficha de Soporte.' : 'Atención simple definida.',
      );
      return { fichaPedidoId: fp, requiereFichaSoporte: requiere };
    });
  }
  async listarPorFicha(fp: number) {
    return this.db.query<any>(
      `SELECT ficha_soporte_tecnico_id fichaSoporteTecnicoId,fecha_intervencion fechaIntervencion,estado,fecha_creacion fechaCreacion,identificacion_manual identificacionManual,bien_tecnologico_id bienTecnologicoId,componente_accesorio_id componenteAccesorioId FROM sop.ficha_soporte_tecnico WHERE ficha_pedido_id=@0 ORDER BY fecha_creacion DESC`,
      [fp],
    );
  }
  async detalle(id: number) {
    const row = (
      await this.db.query<any>(
        `SELECT fs.*,f.numero_documento numeroDocumento,f.numero_expediente numeroExpediente,
        u.nombre_oficial unidadNombre,b.descripcion_institucional bienDescripcion,
        c.denominacion componenteDenominacion,t.nombre tipoBienNombre,m.nombre marcaNombre,
        COALESCE(b.modelo_manual,mt.denominacion) modeloBienNombre,b.condicion condicionBien,
        b.estado_tecnico estadoTecnicoBien,codigoInventario.valor codigoInventario,
        codigoPatrimonial.valor codigoPatrimonial,serie.valor numeroSerie,
        COALESCE(NULLIF(LTRIM(RTRIM(CONCAT(responsable.nombres,N' ',responsable.apellidos))),N''),asignacion.unidadNombre) responsableBien,
        cargo.cargo_referencia cargoResponsable,ubicacion.nombre ambienteBien,
        CONCAT(elaborador.nombres,N' ',elaborador.apellidos) elaboradorNombre
       FROM sop.ficha_soporte_tecnico fs
       JOIN sop.ficha_pedido f ON f.ficha_pedido_id=fs.ficha_pedido_id
       JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=f.unidad_solicitante_id
       LEFT JOIN inv.bien_tecnologico b ON b.bien_tecnologico_id=fs.bien_tecnologico_id
       LEFT JOIN inv.tipo_elemento_tecnologico t ON t.tipo_elemento_tecnologico_id=b.tipo_elemento_tecnologico_id
       LEFT JOIN inv.marca m ON m.marca_id=b.marca_id
       LEFT JOIN inv.modelo_tecnologico mt ON mt.modelo_tecnologico_id=b.modelo_tecnologico_id
       LEFT JOIN stock.componente_accesorio c ON c.componente_accesorio_id=fs.componente_accesorio_id
       LEFT JOIN seg.cuenta_usuario cuentaElaboradora ON cuentaElaboradora.cuenta_usuario_id=fs.cuenta_elaboradora_id
       LEFT JOIN org.persona elaborador ON elaborador.persona_id=cuentaElaboradora.persona_id
       OUTER APPLY (
         SELECT TOP 1 i.valor FROM inv.identificador_bien i
         JOIN inv.tipo_identificador_bien ti ON ti.tipo_identificador_bien_id=i.tipo_identificador_bien_id
         WHERE i.bien_tecnologico_id=fs.bien_tecnologico_id AND i.vigente_hasta IS NULL AND ti.codigo='INVENTARIO'
         ORDER BY i.vigente_desde DESC
       ) codigoInventario
       OUTER APPLY (
         SELECT TOP 1 i.valor FROM inv.identificador_bien i
         JOIN inv.tipo_identificador_bien ti ON ti.tipo_identificador_bien_id=i.tipo_identificador_bien_id
         WHERE i.bien_tecnologico_id=fs.bien_tecnologico_id AND i.vigente_hasta IS NULL AND ti.codigo='CODIGO_PATRIMONIAL'
         ORDER BY i.vigente_desde DESC
       ) codigoPatrimonial
       OUTER APPLY (
         SELECT TOP 1 i.valor FROM inv.identificador_bien i
         JOIN inv.tipo_identificador_bien ti ON ti.tipo_identificador_bien_id=i.tipo_identificador_bien_id
         WHERE i.bien_tecnologico_id=fs.bien_tecnologico_id AND i.vigente_hasta IS NULL AND ti.codigo='SERIE'
         ORDER BY i.vigente_desde DESC
       ) serie
       OUTER APPLY (
         SELECT TOP 1 ab.persona_id personaId,up.nombre_oficial unidadNombre
         FROM inv.asignacion_bien ab
         JOIN org.unidad_organizacional up ON up.unidad_organizacional_id=ab.unidad_organizacional_id
         WHERE ab.bien_tecnologico_id=fs.bien_tecnologico_id
           AND ab.vigente_desde<DATEADD(DAY,1,CONVERT(DATETIME2(0),fs.fecha_intervencion))
           AND (ab.vigente_hasta IS NULL OR ab.vigente_hasta>CONVERT(DATETIME2(0),fs.fecha_intervencion))
         ORDER BY ab.vigente_desde DESC
       ) asignacion
       LEFT JOIN org.persona responsable ON responsable.persona_id=asignacion.personaId
       OUTER APPLY (
         SELECT TOP 1 aop.cargo_referencia
         FROM org.asignacion_organizacional_persona aop
         WHERE aop.persona_id=asignacion.personaId
           AND aop.vigente_desde<DATEADD(DAY,1,CONVERT(DATETIME2(0),fs.fecha_intervencion))
           AND (aop.vigente_hasta IS NULL OR aop.vigente_hasta>CONVERT(DATETIME2(0),fs.fecha_intervencion))
         ORDER BY aop.vigente_desde DESC
       ) cargo
       OUTER APPLY (
         SELECT TOP 1 uf.nombre FROM inv.movimiento_bien mb
         JOIN org.ubicacion_fisica uf ON uf.ubicacion_fisica_id=mb.ubicacion_destino_id
         WHERE mb.bien_tecnologico_id=fs.bien_tecnologico_id
           AND mb.fecha_efectiva<DATEADD(DAY,1,CONVERT(DATETIME2(0),fs.fecha_intervencion))
         ORDER BY mb.secuencia DESC
       ) ubicacion
       WHERE fs.ficha_soporte_tecnico_id=@0`,
        [id],
      )
    )[0];
    if (!row) throw this.err('FICHA_SOPORTE_NO_ENCONTRADA', 'La Ficha de Soporte no existe.', 404);
    return this.out(row);
  }
  async crear(actor: number, fp: number, input: Input) {
    const d = this.clean(input);
    return this.db.transaction(async (r) => {
      const f = (
        await r.query(
          `SELECT estado,requiere_ficha_soporte FROM sop.ficha_pedido WITH(UPDLOCK,HOLDLOCK) WHERE ficha_pedido_id=@0`,
          [fp],
        )
      )[0];
      if (!f) throw this.err('FICHA_PEDIDO_NO_ENCONTRADA', 'La Ficha de Pedido no existe.', 404);
      if (f.estado !== 'EN_PROCESO')
        throw this.err(
          'FICHA_PEDIDO_NO_EN_PROCESO',
          'La FS solo puede elaborarse desde una FP en proceso.',
          422,
        );
      if (!f.requiere_ficha_soporte)
        throw this.err(
          'FICHA_PEDIDO_FS_NO_REQUERIDA',
          'Defina primero que la FP requiere Ficha de Soporte.',
          422,
        );
      await this.validateReference(r, d);
      const row = (
        await r.query(
          `INSERT sop.ficha_soporte_tecnico(ficha_pedido_id,bien_tecnologico_id,componente_accesorio_id,identificacion_manual,caracteristicas_manual,fecha_intervencion,problema_reportado,diagnostico,trabajo_realizado,solucion_resultado,observaciones,cuenta_elaboradora_id) OUTPUT inserted.ficha_soporte_tecnico_id id,inserted.row_version rv VALUES(@0,@1,@2,@3,@4,@5,@6,@7,@8,@9,@10,@11)`,
          [
            fp,
            d.bienTecnologicoId ?? null,
            d.componenteAccesorioId ?? null,
            d.identificacionManual ?? null,
            d.caracteristicasManual ?? null,
            d.fechaIntervencion,
            d.problemaReportado ?? null,
            d.diagnostico ?? null,
            d.trabajoRealizado ?? null,
            d.solucionResultado ?? null,
            d.observaciones ?? null,
            actor,
          ],
        )
      )[0];
      await this.audit(r, actor, fp, 'CREAR_FICHA_SOPORTE_TECNICO', `FS ${row.id} en borrador.`);
      return { fichaSoporteTecnicoId: row.id, version: encodeVersion(Buffer.from(row.rv)) };
    });
  }
  async actualizar(actor: number, id: number, version: string, input: Input) {
    const d = this.clean(input);
    return this.db.transaction(async (r) => {
      const f = (
        await r.query(
          `SELECT fs.*,fp.ficha_pedido_id fp FROM sop.ficha_soporte_tecnico fs WITH(UPDLOCK,HOLDLOCK) JOIN sop.ficha_pedido fp ON fp.ficha_pedido_id=fs.ficha_pedido_id WHERE fs.ficha_soporte_tecnico_id=@0`,
          [id],
        )
      )[0];
      if (!f) throw this.err('FICHA_SOPORTE_NO_ENCONTRADA', 'La Ficha de Soporte no existe.', 404);
      if (!Buffer.from(f.row_version).equals(decodeVersion(version)))
        throw this.err(
          'CONCURRENCIA_REGISTRO_MODIFICADO',
          'La ficha fue modificada por otra operación.',
          409,
        );
      await this.validateReference(r, d);
      const result = (
        await r.query(
          `UPDATE sop.ficha_soporte_tecnico SET bien_tecnologico_id=@2,componente_accesorio_id=@3,identificacion_manual=@4,caracteristicas_manual=@5,fecha_intervencion=@6,problema_reportado=@7,diagnostico=@8,trabajo_realizado=@9,solucion_resultado=@10,observaciones=@11,fecha_actualizacion=SYSUTCDATETIME() OUTPUT inserted.row_version rv WHERE ficha_soporte_tecnico_id=@0 AND row_version=@1`,
          [
            id,
            decodeVersion(version),
            d.bienTecnologicoId ?? null,
            d.componenteAccesorioId ?? null,
            d.identificacionManual ?? null,
            d.caracteristicasManual ?? null,
            d.fechaIntervencion,
            d.problemaReportado ?? null,
            d.diagnostico ?? null,
            d.trabajoRealizado ?? null,
            d.solucionResultado ?? null,
            d.observaciones ?? null,
          ],
        )
      )[0];
      if (!result)
        throw this.err(
          'CONCURRENCIA_REGISTRO_MODIFICADO',
          'La ficha fue modificada por otra operación.',
          409,
        );
      await this.audit(r, actor, f.fp, 'ACTUALIZAR_FICHA_SOPORTE_TECNICO', `FS ${id} actualizada.`);
      return { fichaSoporteTecnicoId: id, version: encodeVersion(Buffer.from(result.rv)) };
    });
  }
  async generarPdf(
    actor: number,
    id: number,
    firmaSimulada = false,
    firmaDataUrl?: string,
    firmaX?: number,
    firmaY?: number,
  ) {
    const fs = await this.detalle(id);
    const snapshot = firmaSimulada
      ? { ...fs, firmaSimulada: true, firmaDataUrl, firmaX, firmaY }
      : fs;
    const bytes = await this.pdf.generar(snapshot as unknown as Record<string, unknown>);
    const saved = await this.storage.guardar(bytes);
    return this.db.transaction(async (r) => {
      const locked = (
        await r.query(
          `SELECT ficha_pedido_id FROM sop.ficha_soporte_tecnico WITH(UPDLOCK,HOLDLOCK) WHERE ficha_soporte_tecnico_id=@0`,
          [id],
        )
      )[0];
      if (!locked)
        throw this.err('FICHA_SOPORTE_NO_ENCONTRADA', 'La Ficha de Soporte no existe.', 404);
      const next = (
        await r.query(
          `SELECT ISNULL(MAX(numero_version),0)+1 n FROM sop.version_ficha_soporte_tecnico WITH(UPDLOCK,HOLDLOCK) WHERE ficha_soporte_tecnico_id=@0`,
          [id],
        )
      )[0].n;
      const contenidoSnapshot = JSON.stringify(snapshot);
      const row = (
        await r.query(
          `INSERT sop.version_ficha_soporte_tecnico(ficha_soporte_tecnico_id,numero_version,contenido_snapshot,clave_almacenamiento,hash_sha256,cuenta_generadora_id) OUTPUT inserted.version_ficha_soporte_tecnico_id id,inserted.numero_version numeroVersion VALUES(@0,@1,@2,@3,@4,@5)`,
          [id, next, contenidoSnapshot, saved.clave, saved.hash, actor],
        )
      )[0];
      await this.audit(
        r,
        actor,
        locked.ficha_pedido_id,
        firmaSimulada
          ? 'GENERAR_PDF_FIRMA_SIMULADA_FICHA_SOPORTE'
          : 'GENERAR_PDF_PROVISIONAL_FICHA_SOPORTE',
        firmaSimulada
          ? `FS ${id}, firma simulada v${row.numeroVersion}.`
          : `FS ${id}, versión ${row.numeroVersion}.`,
      );
      return { fichaSoporteTecnicoId: id, versionId: row.id, numeroVersion: row.numeroVersion };
    });
  }
  async firmarSimulado(
    actor: number,
    id: number,
    firmaDataUrl?: string,
    firmaX?: number,
    firmaY?: number,
  ) {
    if (process.env.NODE_ENV !== 'development' && process.env.NODE_ENV !== 'test')
      throw this.err(
        'FIRMA_SIMULADA_NO_PERMITIDA',
        'La firma simulada solo está disponible en desarrollo.',
        409,
      );
    return this.generarPdf(actor, id, true, firmaDataUrl, firmaX, firmaY);
  }
  async versiones(id: number) {
    return this.db.query<any>(
      `SELECT version_ficha_soporte_tecnico_id versionId,numero_version numeroVersion,fecha_generacion fechaGeneracion FROM sop.version_ficha_soporte_tecnico WHERE ficha_soporte_tecnico_id=@0 ORDER BY numero_version DESC`,
      [id],
    );
  }
  async archivo(id: number, versionId: number) {
    const row = (
      await this.db.query<any>(
        `SELECT clave_almacenamiento clave FROM sop.version_ficha_soporte_tecnico WHERE version_ficha_soporte_tecnico_id=@0 AND ficha_soporte_tecnico_id=@1`,
        [versionId, id],
      )
    )[0];
    if (!row)
      throw this.err(
        'VERSION_FICHA_SOPORTE_NO_ENCONTRADA',
        'La versión solicitada no existe.',
        404,
      );
    return this.storage.abrir(row.clave);
  }
  private async validateReference(r: any, d: Input) {
    const n = [d.bienTecnologicoId, d.componenteAccesorioId].filter(Boolean).length;
    if (n > 1 || (!n && !d.identificacionManual))
      throw this.err(
        'FICHA_SOPORTE_REFERENCIA_INVALIDA',
        'Seleccione un bien, un componente o identifique el equipo manualmente.',
        422,
      );
    if (
      d.bienTecnologicoId &&
      !(
        await r.query(`SELECT 1 FROM inv.bien_tecnologico WHERE bien_tecnologico_id=@0`, [
          d.bienTecnologicoId,
        ])
      ).length
    )
      throw this.err('BIEN_NO_ENCONTRADO', 'El bien seleccionado no existe.', 422);
    if (
      d.componenteAccesorioId &&
      !(
        await r.query(`SELECT 1 FROM stock.componente_accesorio WHERE componente_accesorio_id=@0`, [
          d.componenteAccesorioId,
        ])
      ).length
    )
      throw this.err('COMPONENTE_NO_ENCONTRADO', 'El componente seleccionado no existe.', 422);
  }
  private clean(x: Input) {
    const trim = (v?: string) => v?.trim() || undefined;
    return {
      ...x,
      bienTecnologicoId: x.bienTecnologicoId || undefined,
      componenteAccesorioId: x.componenteAccesorioId || undefined,
      identificacionManual: trim(x.identificacionManual),
      caracteristicasManual: trim(x.caracteristicasManual),
      problemaReportado: trim(x.problemaReportado),
      diagnostico: trim(x.diagnostico),
      trabajoRealizado: trim(x.trabajoRealizado),
      solucionResultado: trim(x.solucionResultado),
      observaciones: trim(x.observaciones),
    };
  }
  private out(x: any) {
    return {
      fichaSoporteTecnicoId: x.ficha_soporte_tecnico_id,
      fichaPedidoId: x.ficha_pedido_id,
      fechaIntervencion: x.fecha_intervencion,
      estado: x.estado,
      bienTecnologicoId: x.bien_tecnologico_id,
      componenteAccesorioId: x.componente_accesorio_id,
      identificacionManual: x.identificacion_manual,
      caracteristicasManual: x.caracteristicas_manual,
      problemaReportado: x.problema_reportado,
      diagnostico: x.diagnostico,
      trabajoRealizado: x.trabajo_realizado,
      solucionResultado: x.solucion_resultado,
      observaciones: x.observaciones,
      numeroDocumento: x.numeroDocumento,
      numeroExpediente: x.numeroExpediente,
      unidadNombre: x.unidadNombre,
      referenciaEquipo: x.bienDescripcion ?? x.componenteDenominacion ?? x.identificacion_manual,
      tipoBienNombre: x.tipoBienNombre,
      marcaNombre: x.marcaNombre,
      modeloBienNombre: x.modeloBienNombre,
      codigoInventario: x.codigoInventario,
      codigoPatrimonial: x.codigoPatrimonial,
      numeroSerie: x.numeroSerie,
      condicionBien: x.condicionBien,
      estadoTecnicoBien: x.estadoTecnicoBien,
      responsableBien: x.responsableBien,
      cargoResponsable: x.cargoResponsable,
      ambienteBien: x.ambienteBien,
      elaboradorNombre: x.elaboradorNombre,
      version: encodeVersion(Buffer.from(x.row_version)),
    };
  }
  private err(code: string, message: string, status: 400 | 404 | 409 | 422) {
    return new FichaPedidoError(code, message, status);
  }
  private audit(r: any, actor: number, fp: number, action: string, detail: string) {
    return r.query(
      `INSERT aud.registro_auditoria(fecha_evento,tipo_actor,cuenta_usuario_id,categoria,accion,tipo_objeto,clave_objeto,resultado,detalle) VALUES(SYSUTCDATETIME(),'CUENTA_USUARIO',@0,'SOPORTE',@1,'FichaPedido',CONVERT(NVARCHAR(200),@2),'EXITO',@3)`,
      [actor, action, fp, detail],
    );
  }
}
