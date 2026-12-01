/* eslint-disable @typescript-eslint/no-explicit-any -- Adaptador SQL transitorio: contratos de filas se tipan al estabilizar las fichas. */
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { decodeVersion, encodeVersion } from '../../soporte/domain/soporte.values';
import { FichaPedidoError } from '../domain/fichas-pedido.errors';
import { PdfFichaBajaGenerator } from '../infrastructure/pdf-ficha-baja.generator';
import { PdfFichaSoporteStorage } from '../infrastructure/pdf-ficha-soporte.storage';
type I = {
  fechaEvaluacion: string;
  bienTecnologicoId?: number | undefined;
  componenteAccesorioId?: number | undefined;
  identificacionManual?: string | undefined;
  caracteristicasManual?: string | undefined;
  diagnostico?: string | undefined;
  justificacionBaja?: string | undefined;
  observaciones?: string | undefined;
  recomendacion: string;
  causales: Array<{ codigo: string; detalleOtros?: string }>;
};
@Injectable()
export class FichasBajaService {
  constructor(
    private db: DatabaseService,
    private pdf: PdfFichaBajaGenerator,
    private storage: PdfFichaSoporteStorage,
  ) {}
  err(c: string, m: string, s: 400 | 404 | 409 | 422) {
    return new FichaPedidoError(c, m, s);
  }
  async requisito(a: number, id: number, v: boolean) {
    return this.db.transaction(async (r) => {
      const f = (
        await r.query(
          `SELECT estado FROM sop.ficha_pedido WITH(UPDLOCK,HOLDLOCK) WHERE ficha_pedido_id=@0`,
          [id],
        )
      )[0];
      if (!f) throw this.err('FICHA_PEDIDO_NO_ENCONTRADA', 'La Ficha de Pedido no existe.', 404);
      if (f.estado === 'ATENDIDO')
        throw this.err('FICHA_PEDIDO_ATENDIDA', 'No puede alterarse una FP atendida.', 409);
      if (
        !v &&
        (await r.query(`SELECT 1 FROM sop.ficha_baja WHERE ficha_pedido_id=@0`, [id])).length
      )
        throw this.err(
          'FICHA_PEDIDO_FB_EXISTENTE',
          'No se puede retirar el requisito con FB existentes.',
          422,
        );
      await r.query(`UPDATE sop.ficha_pedido SET requiere_ficha_baja=@1 WHERE ficha_pedido_id=@0`, [
        id,
        v ? 1 : 0,
      ]);
      await this.audit(
        r,
        a,
        id,
        'DEFINIR_REQUISITO_FICHA_BAJA',
        v ? 'Requiere FB.' : 'No requiere FB.',
      );
      return { fichaPedidoId: id, requiereFichaBaja: v };
    });
  }
  async listar(fp: number) {
    return this.db.query<any>(
      `SELECT b.ficha_baja_id fichaBajaId,b.fecha_evaluacion fechaEvaluacion,b.estado,b.identificacion_manual identificacionManual,b.bien_tecnologico_id bienTecnologicoId,b.componente_accesorio_id componenteAccesorioId,
       CAST(CASE WHEN EXISTS(SELECT 1 FROM sop.firma_ficha_baja f WHERE f.ficha_baja_id=b.ficha_baja_id AND f.paso='ESPECIALISTA') THEN 1 ELSE 0 END AS bit) firmaEspecialista,
       CAST(CASE WHEN EXISTS(SELECT 1 FROM sop.firma_ficha_baja f WHERE f.ficha_baja_id=b.ficha_baja_id AND f.paso='JEFE_UEI') THEN 1 ELSE 0 END AS bit) firmaJefeUei
       FROM sop.ficha_baja b WHERE b.ficha_pedido_id=@0 ORDER BY b.fecha_creacion DESC`,
      [fp],
    );
  }
  async listarTodas() {
    return this.db.query<any>(
      `SELECT b.ficha_baja_id fichaBajaId,b.ficha_pedido_id fichaPedidoId,b.estado,b.identificacion_manual identificacionManual,
       b.recomendacion,b.fecha_evaluacion fechaEvaluacion,f.numero_documento numeroDocumento,f.numero_expediente numeroExpediente,
       COALESCE(bt.descripcion_institucional,c.denominacion,b.identificacion_manual,N'Bien sin identificar') referenciaObjeto,
       CAST(CASE WHEN EXISTS(SELECT 1 FROM sop.firma_ficha_baja fe WHERE fe.ficha_baja_id=b.ficha_baja_id AND fe.paso='ESPECIALISTA') THEN 1 ELSE 0 END AS bit) firmaEspecialista,
       CAST(CASE WHEN EXISTS(SELECT 1 FROM sop.firma_ficha_baja fj WHERE fj.ficha_baja_id=b.ficha_baja_id AND fj.paso='JEFE_UEI') THEN 1 ELSE 0 END AS bit) firmaJefeUei
       FROM sop.ficha_baja b
       INNER JOIN sop.ficha_pedido f ON f.ficha_pedido_id=b.ficha_pedido_id
       LEFT JOIN inv.bien_tecnologico bt ON bt.bien_tecnologico_id=b.bien_tecnologico_id
       LEFT JOIN stock.componente_accesorio c ON c.componente_accesorio_id=b.componente_accesorio_id
       ORDER BY b.fecha_creacion DESC,b.ficha_baja_id DESC`,
    );
  }
  async pendientesFirmaEspecialista() {
    return this.db.query<any>(
      `SELECT b.ficha_baja_id fichaBajaId,b.ficha_pedido_id fichaPedidoId,b.identificacion_manual identificacionManual,
        b.recomendacion,f.numero_documento numeroDocumento,f.numero_expediente numeroExpediente,
        COALESCE(bt.descripcion_institucional,c.denominacion,b.identificacion_manual,N'Bien sin identificar') referenciaObjeto,
        CAST(CASE WHEN EXISTS(SELECT 1 FROM sop.firma_ficha_baja fe WHERE fe.ficha_baja_id=b.ficha_baja_id AND fe.paso='JEFE_UEI') THEN 1 ELSE 0 END AS bit) firmaJefeUei
       FROM sop.ficha_baja b
       INNER JOIN sop.ficha_pedido f ON f.ficha_pedido_id=b.ficha_pedido_id
       LEFT JOIN inv.bien_tecnologico bt ON bt.bien_tecnologico_id=b.bien_tecnologico_id
       LEFT JOIN stock.componente_accesorio c ON c.componente_accesorio_id=b.componente_accesorio_id
       WHERE NOT EXISTS(SELECT 1 FROM sop.firma_ficha_baja fe WHERE fe.ficha_baja_id=b.ficha_baja_id AND fe.paso='ESPECIALISTA')
       ORDER BY f.fecha_registro DESC,b.ficha_baja_id DESC`,
    );
  }
  async detalle(id: number) {
    const x = (
      await this.db.query<any>(
        `SELECT b.*,f.numero_documento numeroDocumento,f.numero_expediente numeroExpediente,bt.descripcion_institucional bienDescripcion,c.denominacion componenteDenominacion FROM sop.ficha_baja b JOIN sop.ficha_pedido f ON f.ficha_pedido_id=b.ficha_pedido_id LEFT JOIN inv.bien_tecnologico bt ON bt.bien_tecnologico_id=b.bien_tecnologico_id LEFT JOIN stock.componente_accesorio c ON c.componente_accesorio_id=b.componente_accesorio_id WHERE b.ficha_baja_id=@0`,
        [id],
      )
    )[0];
    if (!x) throw this.err('FICHA_BAJA_NO_ENCONTRADA', 'La Ficha de Baja no existe.', 404);
    const causales = await this.db.query<any>(
      `SELECT codigo,detalle_otros detalleOtros FROM sop.ficha_baja_causal WHERE ficha_baja_id=@0 ORDER BY codigo`,
      [id],
    );
    const contextoBien = x.bien_tecnologico_id
      ? (
          await this.db.query<any>(
            `SELECT b.descripcion_institucional descripcion,b.condicion,b.estado_tecnico estadoTecnico,b.color,b.fecha_adquisicion fechaAdquisicion,
              t.nombre tipo,m.nombre marca,COALESCE(b.modelo_manual,mo.denominacion) modelo,
              serie.valor serie,inventario.valor inventario,p.nombres+' '+p.apellidos responsable,u.nombre_oficial unidad,
              ubic.ambiente ambiente
             FROM inv.bien_tecnologico b
             JOIN inv.tipo_elemento_tecnologico t ON t.tipo_elemento_tecnologico_id=b.tipo_elemento_tecnologico_id
             LEFT JOIN inv.marca m ON m.marca_id=b.marca_id
             LEFT JOIN inv.modelo_tecnologico mo ON mo.modelo_tecnologico_id=b.modelo_tecnologico_id
             OUTER APPLY(
               SELECT TOP 1 ab.persona_id, ab.unidad_organizacional_id
               FROM inv.asignacion_bien ab
               WHERE ab.bien_tecnologico_id=b.bien_tecnologico_id
                 -- fecha_evaluacion es una fecha civil; incluye asignaciones
                 -- iniciadas en cualquier hora de ese mismo día.
                 AND ab.vigente_desde < DATEADD(day, 1, CONVERT(date, @1))
                 AND (ab.vigente_hasta IS NULL OR ab.vigente_hasta > CONVERT(date, @1))
               ORDER BY ab.vigente_desde DESC, ab.asignacion_bien_id DESC
             ) a
             LEFT JOIN org.persona p ON p.persona_id=a.persona_id
             LEFT JOIN org.unidad_organizacional u ON u.unidad_organizacional_id=a.unidad_organizacional_id
             OUTER APPLY(SELECT TOP 1 ib.valor FROM inv.identificador_bien ib JOIN inv.tipo_identificador_bien ti ON ti.tipo_identificador_bien_id=ib.tipo_identificador_bien_id WHERE ib.bien_tecnologico_id=b.bien_tecnologico_id AND ib.vigente_hasta IS NULL AND ti.codigo='SERIE') serie
             OUTER APPLY(SELECT TOP 1 ib.valor FROM inv.identificador_bien ib JOIN inv.tipo_identificador_bien ti ON ti.tipo_identificador_bien_id=ib.tipo_identificador_bien_id WHERE ib.bien_tecnologico_id=b.bien_tecnologico_id AND ib.vigente_hasta IS NULL AND ti.codigo='CODIGO_PATRIMONIAL') inventario
             OUTER APPLY(
               SELECT TOP 1 uf.nombre AS ambiente
               FROM inv.movimiento_bien mb
               JOIN org.ubicacion_fisica uf ON uf.ubicacion_fisica_id=mb.ubicacion_destino_id
               WHERE mb.bien_tecnologico_id=b.bien_tecnologico_id
                 AND mb.fecha_efectiva < DATEADD(day, 1, CONVERT(date, @1))
               ORDER BY mb.fecha_efectiva DESC, mb.secuencia DESC
             ) ubic
             WHERE b.bien_tecnologico_id=@0`,
            [x.bien_tecnologico_id, x.fecha_evaluacion],
          )
        )[0]
      : null;
    return this.out({ ...x, causales, contextoBien });
  }
  async crear(a: number, fp: number, i: I) {
    return this.db.transaction(async (r) => {
      const f = (
        await r.query(
          `SELECT estado,requiere_ficha_baja FROM sop.ficha_pedido WITH(UPDLOCK,HOLDLOCK) WHERE ficha_pedido_id=@0`,
          [fp],
        )
      )[0];
      if (!f) throw this.err('FICHA_PEDIDO_NO_ENCONTRADA', 'La FP no existe.', 404);
      if (f.estado !== 'EN_PROCESO' || !f.requiere_ficha_baja)
        throw this.err(
          'FICHA_PEDIDO_FB_NO_REQUERIDA',
          'La FP debe estar en proceso y requerir FB.',
          422,
        );
      await this.ref(r, i);
      const x = (
        await r.query(
          `INSERT sop.ficha_baja(ficha_pedido_id,bien_tecnologico_id,componente_accesorio_id,identificacion_manual,caracteristicas_manual,fecha_evaluacion,diagnostico,justificacion_baja,observaciones,recomendacion,cuenta_elaboradora_id) OUTPUT inserted.ficha_baja_id id,inserted.row_version rv VALUES(@0,@1,@2,@3,@4,@5,@6,@7,@8,@9,@10)`,
          [
            fp,
            i.bienTecnologicoId ?? null,
            i.componenteAccesorioId ?? null,
            i.identificacionManual?.trim() || null,
            i.caracteristicasManual?.trim() || null,
            i.fechaEvaluacion,
            i.diagnostico?.trim() || null,
            i.justificacionBaja?.trim() || null,
            i.observaciones?.trim() || null,
            i.recomendacion,
            a,
          ],
        )
      )[0];
      await this.guardarCausales(r, x.id, i.causales);
      await this.audit(r, a, fp, 'CREAR_FICHA_BAJA', `FB ${x.id} borrador.`);
      return { fichaBajaId: x.id, version: encodeVersion(Buffer.from(x.rv)) };
    });
  }
  async actualizar(a: number, id: number, v: string, i: I) {
    return this.db.transaction(async (r) => {
      const x = (
        await r.query(
          `SELECT ficha_pedido_id,row_version FROM sop.ficha_baja WITH(UPDLOCK,HOLDLOCK) WHERE ficha_baja_id=@0`,
          [id],
        )
      )[0];
      if (!x) throw this.err('FICHA_BAJA_NO_ENCONTRADA', 'La FB no existe.', 404);
      if (!Buffer.from(x.row_version).equals(decodeVersion(v)))
        throw this.err('CONCURRENCIA_REGISTRO_MODIFICADO', 'La ficha cambió.', 409);
      await this.ref(r, i);
      const z = (
        await r.query(
          `UPDATE sop.ficha_baja SET bien_tecnologico_id=@2,componente_accesorio_id=@3,identificacion_manual=@4,caracteristicas_manual=@5,fecha_evaluacion=@6,diagnostico=@7,justificacion_baja=@8,observaciones=@9,recomendacion=@10,fecha_actualizacion=SYSUTCDATETIME() OUTPUT inserted.row_version rv WHERE ficha_baja_id=@0 AND row_version=@1`,
          [
            id,
            decodeVersion(v),
            i.bienTecnologicoId ?? null,
            i.componenteAccesorioId ?? null,
            i.identificacionManual?.trim() || null,
            i.caracteristicasManual?.trim() || null,
            i.fechaEvaluacion,
            i.diagnostico?.trim() || null,
            i.justificacionBaja?.trim() || null,
            i.observaciones?.trim() || null,
            i.recomendacion,
          ],
        )
      )[0];
      await this.guardarCausales(r, id, i.causales);
      await this.audit(r, a, x.ficha_pedido_id, 'ACTUALIZAR_FICHA_BAJA', `FB ${id}.`);
      return { fichaBajaId: id, version: encodeVersion(Buffer.from(z.rv)) };
    });
  }
  async pdfGenerar(a: number, id: number) {
    const detalle = await this.detalle(id),
      d = detalle,
      bytes = await this.pdf.generar(d),
      file = await this.storage.guardar(bytes);
    return this.db.transaction(async (r) => {
      const x = (
        await r.query(
          `SELECT ficha_pedido_id FROM sop.ficha_baja WITH(UPDLOCK,HOLDLOCK) WHERE ficha_baja_id=@0`,
          [id],
        )
      )[0];
      if (!x) throw this.err('FICHA_BAJA_NO_ENCONTRADA', 'La FB no existe.', 404);
      const n = (
        await r.query(
          `SELECT ISNULL(MAX(numero_version),0)+1 n FROM sop.version_ficha_baja WITH(UPDLOCK,HOLDLOCK) WHERE ficha_baja_id=@0`,
          [id],
        )
      )[0].n;
      const z = (
        await r.query(
          `INSERT sop.version_ficha_baja(ficha_baja_id,numero_version,contenido_snapshot,clave_almacenamiento,hash_sha256,cuenta_generadora_id) OUTPUT inserted.version_ficha_baja_id id,inserted.numero_version n VALUES(@0,@1,@2,@3,@4,@5)`,
          [id, n, JSON.stringify(d), file.clave, file.hash, a],
        )
      )[0];
      await this.audit(
        r,
        a,
        x.ficha_pedido_id,
        'GENERAR_PDF_PROVISIONAL_FICHA_BAJA',
        `FB ${id}, v${z.n}.`,
      );
      return { versionId: z.id, numeroVersion: z.n };
    });
  }
  async firmarSimulado(
    a: number,
    id: number,
    paso: 'ESPECIALISTA' | 'JEFE_UEI',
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
    if (!firmaDataUrl?.startsWith('data:image/png;base64,'))
      throw this.err('FIRMA_SIMULADA_REQUERIDA', 'Dibuje la firma antes de confirmar.', 422);
    const firmas = await this.firmas(id);
    const detalle = await this.detalle(id);
    const firmaActual = {
      paso,
      firmaDataUrl,
      firmaX: this.posicion(firmaX, paso === 'ESPECIALISTA' ? 23 : 50),
      firmaY: this.posicion(firmaY, 84),
    };
    const bytes = await this.pdf.generar({
      ...detalle,
      firmaSimulada: true,
      firmasSimuladas: [...firmas, firmaActual],
    });
    const file = await this.storage.guardar(bytes);
    return this.db.transaction(async (r) => {
      const ficha = (
        await r.query(
          `SELECT ficha_pedido_id,bien_tecnologico_id,recomendacion FROM sop.ficha_baja WITH(UPDLOCK,HOLDLOCK) WHERE ficha_baja_id=@0`,
          [id],
        )
      )[0];
      if (!ficha) throw this.err('FICHA_BAJA_NO_ENCONTRADA', 'La FB no existe.', 404);
      const existentes = await r.query(
        `SELECT paso,cuenta_firmante_id cuentaFirmanteId FROM sop.firma_ficha_baja WITH(UPDLOCK,HOLDLOCK) WHERE ficha_baja_id=@0 ORDER BY firma_ficha_baja_id`,
        [id],
      );
      const especialista = existentes.find((f: any) => f.paso === 'ESPECIALISTA');
      const jefe = existentes.find((f: any) => f.paso === 'JEFE_UEI');
      if ((paso === 'ESPECIALISTA' && especialista) || (paso === 'JEFE_UEI' && jefe))
        throw this.err(
          'FIRMA_FICHA_BAJA_PASO_NO_HABILITADO',
          `La firma del ${paso === 'ESPECIALISTA' ? 'Especialista' : 'Jefe de la UEI'} ya fue registrada.`,
          409,
        );
      if (
        (especialista?.cuentaFirmanteId === a && paso === 'JEFE_UEI') ||
        (jefe?.cuentaFirmanteId === a && paso === 'ESPECIALISTA')
      )
        throw this.err(
          'FIRMA_FICHA_BAJA_FIRMANTE_REPETIDO',
          'Las firmas deben corresponder a dos cuentas distintas.',
          422,
        );
      const n = (
        await r.query(
          `SELECT ISNULL(MAX(numero_version),0)+1 n FROM sop.version_ficha_baja WITH(UPDLOCK,HOLDLOCK) WHERE ficha_baja_id=@0`,
          [id],
        )
      )[0].n;
      const version = (
        await r.query(
          `INSERT sop.version_ficha_baja(ficha_baja_id,numero_version,contenido_snapshot,clave_almacenamiento,hash_sha256,cuenta_generadora_id) OUTPUT inserted.version_ficha_baja_id id,inserted.numero_version n VALUES(@0,@1,@2,@3,@4,@5)`,
          [
            id,
            n,
            JSON.stringify({
              ...detalle,
              firmaSimulada: true,
              firmasSimuladas: [...firmas, firmaActual],
            }),
            file.clave,
            file.hash,
            a,
          ],
        )
      )[0];
      await r.query(
        `INSERT sop.firma_ficha_baja(ficha_baja_id,paso,cuenta_firmante_id,firma_data_url,posicion_x,posicion_y,version_ficha_baja_id) VALUES(@0,@1,@2,@3,@4,@5,@6)`,
        [id, paso, a, firmaDataUrl, firmaActual.firmaX, firmaActual.firmaY, version.id],
      );
      const finalizada = Boolean(especialista || jefe);
      if (finalizada && ficha.bien_tecnologico_id && ficha.recomendacion === 'DAR_DE_BAJA') {
        await r.query(
          `UPDATE inv.bien_tecnologico SET estado_patrimonial='BAJA_RECOMENDADA' WHERE bien_tecnologico_id=@0 AND estado_patrimonial='ACTIVO'`,
          [ficha.bien_tecnologico_id],
        );
        await this.audit(
          r,
          a,
          ficha.ficha_pedido_id,
          'MARCAR_BIEN_BAJA_RECOMENDADA',
          `Bien ${ficha.bien_tecnologico_id} recomendado para baja por FB ${id}, tras ambas firmas.`,
        );
      }
      if (finalizada) {
        await r.query(
          `UPDATE sop.ficha_pedido SET estado='ATENDIDO' WHERE ficha_pedido_id=@0 AND estado<>'ATENDIDO'`,
          [ficha.ficha_pedido_id],
        );
        await this.audit(
          r,
          a,
          ficha.ficha_pedido_id,
          'CERRAR_FICHA_PEDIDO_POR_FIRMAS_BAJA',
          `Ficha de Pedido atendida tras completar las dos firmas de la FB ${id}.`,
        );
      }
      await this.audit(
        r,
        a,
        ficha.ficha_pedido_id,
        'FIRMAR_FICHA_BAJA',
        `FB ${id}: ${paso}${finalizada ? '; flujo completado.' : '; pendiente la otra firma obligatoria.'}`,
      );
      const firmaEspecialista = paso === 'ESPECIALISTA' || Boolean(especialista);
      const firmaJefeUei = paso === 'JEFE_UEI' || Boolean(jefe);
      const estadoFirma = finalizada
        ? 'FIRMAS_COMPLETAS'
        : firmaEspecialista
          ? 'PENDIENTE_JEFE_UEI'
          : 'PENDIENTE_ESPECIALISTA';
      return {
        versionId: version.id,
        numeroVersion: version.n,
        paso,
        flujoCompletado: finalizada,
        firmaEspecialista,
        firmaJefeUei,
        estadoFirma,
      };
    });
  }
  async firmas(id: number) {
    return this.db.query<any>(
      `SELECT paso,firma_data_url firmaDataUrl,CONVERT(float,posicion_x) firmaX,CONVERT(float,posicion_y) firmaY FROM sop.firma_ficha_baja WHERE ficha_baja_id=@0 ORDER BY firma_ficha_baja_id`,
      [id],
    );
  }
  posicion(valor: number | undefined, fallback: number) {
    return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 && valor <= 100
      ? valor
      : fallback;
  }
  async versiones(id: number) {
    return this.db.query<any>(
      `SELECT v.version_ficha_baja_id versionId,v.numero_version numeroVersion,v.fecha_generacion fechaGeneracion,
       CAST(CASE WHEN EXISTS(SELECT 1 FROM sop.firma_ficha_baja f WHERE f.version_ficha_baja_id=v.version_ficha_baja_id) THEN 1 ELSE 0 END AS bit) tieneFirma
       FROM sop.version_ficha_baja v
       WHERE v.ficha_baja_id=@0
       ORDER BY CASE WHEN EXISTS(SELECT 1 FROM sop.firma_ficha_baja f WHERE f.version_ficha_baja_id=v.version_ficha_baja_id) THEN 0 ELSE 1 END,
       v.numero_version DESC`,
      [id],
    );
  }
  async archivo(id: number, v: number) {
    const x = (
      await this.db.query<any>(
        `SELECT clave_almacenamiento clave FROM sop.version_ficha_baja WHERE ficha_baja_id=@0 AND version_ficha_baja_id=@1`,
        [id, v],
      )
    )[0];
    if (!x) throw this.err('VERSION_FICHA_BAJA_NO_ENCONTRADA', 'Versión no existe.', 404);
    return this.storage.abrir(x.clave);
  }
  async ref(r: any, i: I) {
    const n = Number(!!i.bienTecnologicoId) + Number(!!i.componenteAccesorioId);
    if (n > 1 || (!n && !i.identificacionManual?.trim()))
      throw this.err(
        'FICHA_BAJA_OBJETO_INVALIDO',
        'Seleccione un único objeto o identifíquelo manualmente.',
        422,
      );
    const seen = new Set<string>();
    if (!i.causales?.length || i.causales.some((x) => seen.has(x.codigo) || !seen.add(x.codigo)))
      throw this.err(
        'FICHA_BAJA_CAUSALES_INVALIDAS',
        'Seleccione una o más causales sin repetir.',
        422,
      );
    if (i.causales.some((x) => x.codigo === 'OTROS' && !x.detalleOtros?.trim()))
      throw this.err('FICHA_BAJA_OTROS_REQUERIDO', 'Describa la causal Otros.', 422);
  }
  async guardarCausales(r: any, fichaBajaId: number, causales: I['causales']) {
    await r.query(`DELETE FROM sop.ficha_baja_causal WHERE ficha_baja_id=@0`, [fichaBajaId]);
    for (const causal of causales)
      await r.query(
        `INSERT sop.ficha_baja_causal(ficha_baja_id,codigo,detalle_otros) VALUES(@0,@1,@2)`,
        [
          fichaBajaId,
          causal.codigo,
          causal.codigo === 'OTROS' ? causal.detalleOtros!.trim() : null,
        ],
      );
  }
  out(x: any) {
    return {
      fichaBajaId: x.ficha_baja_id,
      fichaPedidoId: x.ficha_pedido_id,
      bienTecnologicoId: x.bien_tecnologico_id,
      fechaEvaluacion: x.fecha_evaluacion,
      diagnostico: x.diagnostico,
      justificacionBaja: x.justificacion_baja,
      observaciones: x.observaciones,
      recomendacion: x.recomendacion,
      causales: x.causales ?? [],
      contextoBien: x.contextoBien ?? null,
      identificacionManual: x.identificacion_manual,
      referenciaObjeto: x.bienDescripcion ?? x.componenteDenominacion ?? x.identificacion_manual,
      numeroDocumento: x.numeroDocumento,
      numeroExpediente: x.numeroExpediente,
      version: encodeVersion(Buffer.from(x.row_version)),
    };
  }
  audit(r: any, a: number, id: number, ac: string, d: string) {
    return r.query(
      `INSERT aud.registro_auditoria(fecha_evento,tipo_actor,cuenta_usuario_id,categoria,accion,tipo_objeto,clave_objeto,resultado,detalle) VALUES(SYSUTCDATETIME(),'CUENTA_USUARIO',@0,'SOPORTE',@1,'FichaPedido',CONVERT(NVARCHAR(200),@2),'EXITO',@3)`,
      [a, ac, id, d],
    );
  }
}
