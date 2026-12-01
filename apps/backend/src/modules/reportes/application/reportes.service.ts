import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';

@Injectable()
export class ReportesService {
  constructor(private readonly db: DatabaseService) {}

  async dashboard(range: { from?: string | undefined; to?: string | undefined } = {}) {
    const from = this.validDate(range.from) ?? '1900-01-01';
    const to = this.validDate(range.to) ?? '9999-12-30';
    const date = (column: string) => `${column} >= '${from}T00:00:00' AND ${column} < DATEADD(day, 1, '${to}T00:00:00')`;
    const [bienes, incidencias, componentes, fichas, atenciones, bajas, stock, licencias] = await Promise.all([
      this.q('SELECT condicion etiqueta,COUNT(*) cantidad FROM inv.bien_tecnologico GROUP BY condicion'),
      this.q(`SELECT 'INCIDENCIAS' etiqueta,COUNT(*) cantidad FROM sop.incidencia i JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id WHERE ${date('s.fecha_recepcion')}`),
      this.q("IF OBJECT_ID(N'stock.componente_accesorio',N'U') IS NULL SELECT 'NO_DISPONIBLE' etiqueta,CAST(0 AS INT) cantidad ELSE SELECT 'ACTIVOS' etiqueta,COUNT(*) cantidad FROM stock.componente_accesorio WHERE estado='ACTIVO'"),
      this.q(`IF OBJECT_ID(N'sop.ficha_pedido',N'U') IS NULL SELECT 'NO_DISPONIBLE' etiqueta,CAST(0 AS INT) cantidad ELSE SELECT estado etiqueta,COUNT(*) cantidad FROM sop.ficha_pedido WHERE ${date('fecha_registro')} GROUP BY estado`),
      this.q(`IF OBJECT_ID(N'tec.atencion_tecnica',N'U') IS NULL SELECT 'NO_DISPONIBLE' etiqueta,CAST(0 AS INT) cantidad ELSE SELECT estado etiqueta,COUNT(*) cantidad FROM tec.atencion_tecnica WHERE ${date('fecha_creacion')} GROUP BY estado`),
      this.q(`IF OBJECT_ID(N'sop.ficha_baja',N'U') IS NULL SELECT 'NO_DISPONIBLE' etiqueta,CAST(0 AS INT) cantidad ELSE SELECT estado etiqueta,COUNT(*) cantidad FROM sop.ficha_baja WHERE ${date('fecha_creacion')} GROUP BY estado`),
      this.q("IF OBJECT_ID(N'stock.movimiento_componente',N'U') IS NULL SELECT 'NO_DISPONIBLE' etiqueta,CAST(0 AS INT) cantidad ELSE SELECT 'MOVIMIENTOS_EFECTIVOS' etiqueta,COUNT(*) cantidad FROM stock.movimiento_componente WHERE estado='EFECTIVO'"),
      this.q("IF OBJECT_ID(N'sw.licencia_software',N'U') IS NULL SELECT 'NO_DISPONIBLE' etiqueta,CAST(0 AS INT) cantidad ELSE SELECT estado etiqueta,COUNT(*) cantidad FROM sw.licencia_software GROUP BY estado"),
    ]);
    const [usuariosActivos, mensual, actividad, incidenciasEstado, incidenciasHoy, incidenciasAtendidas, incidenciasPrioritarias] = await Promise.all([
      this.q(`SELECT 'ACTIVOS' etiqueta,COUNT(*) cantidad FROM seg.cuenta_usuario WHERE estado='ACTIVA' AND ${date('fecha_creacion')}`),
      this.q(`SELECT periodo etiqueta,SUM(cantidad) cantidad FROM (
        SELECT CONVERT(char(7),fecha_recepcion,120) periodo,COUNT(*) cantidad FROM sop.solicitud_soporte WHERE ${date('fecha_recepcion')} GROUP BY CONVERT(char(7),fecha_recepcion,120)
        UNION ALL SELECT CONVERT(char(7),s.fecha_recepcion,120),COUNT(*) FROM sop.incidencia i JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id WHERE ${date('s.fecha_recepcion')} GROUP BY CONVERT(char(7),s.fecha_recepcion,120)
        UNION ALL SELECT CONVERT(char(7),fecha_registro,120),COUNT(*) FROM sop.ficha_pedido WHERE ${date('fecha_registro')} GROUP BY CONVERT(char(7),fecha_registro,120)
      ) x GROUP BY periodo ORDER BY periodo`),
      this.db.query<{ accion: string; tipoObjeto: string; claveObjeto: string | null; fechaEvento: string; nombreUsuario: string | null; resultado: string }>(
        `SELECT TOP 8 a.accion,a.tipo_objeto tipoObjeto,a.clave_objeto claveObjeto,a.fecha_evento fechaEvento,c.nombre_usuario nombreUsuario,a.resultado
         FROM aud.registro_auditoria a LEFT JOIN seg.cuenta_usuario c ON c.cuenta_usuario_id=a.cuenta_usuario_id
         WHERE ${date('a.fecha_evento')} ORDER BY a.fecha_evento DESC`,
      ),
      this.q(`SELECT ISNULL(e.estado_nuevo,'REGISTRADA') etiqueta,COUNT(*) cantidad
        FROM sop.incidencia i
        OUTER APPLY (SELECT TOP (1) estado_nuevo FROM sop.cambio_estado_incidencia
          WHERE incidencia_id=i.incidencia_id ORDER BY secuencia DESC) e
        INNER JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id
        WHERE ${date('s.fecha_recepcion')}
        GROUP BY e.estado_nuevo`),
      this.q(`SELECT 'HOY' etiqueta,COUNT(*) cantidad
        FROM sop.incidencia i
        INNER JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id
        WHERE CONVERT(date,DATEADD(hour,-5,s.fecha_recepcion))=CONVERT(date,DATEADD(hour,-5,SYSUTCDATETIME()))`),
      this.q(`SELECT 'ATENDIDAS' etiqueta,COUNT(*) cantidad
        FROM sop.incidencia i
        INNER JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id
        OUTER APPLY (SELECT TOP (1) estado_nuevo FROM sop.cambio_estado_incidencia
          WHERE incidencia_id=i.incidencia_id ORDER BY secuencia DESC) e
        WHERE ${date('s.fecha_recepcion')} AND e.estado_nuevo IN ('RESUELTA','CERRADA')`),
      this.db.query<{
        incidenciaId: number; codigo: string; problema: string; estado: string; prioridad: string | null;
      }>(`SELECT TOP (5) i.incidencia_id incidenciaId,i.codigo,i.problema,
          ISNULL(e.estado_nuevo,'REGISTRADA') estado,p.prioridad_snapshot prioridad
        FROM sop.incidencia i
        INNER JOIN sop.solicitud_soporte s ON s.solicitud_soporte_id=i.solicitud_soporte_id
        OUTER APPLY (SELECT TOP (1) estado_nuevo FROM sop.cambio_estado_incidencia
          WHERE incidencia_id=i.incidencia_id ORDER BY secuencia DESC) e
        OUTER APPLY (SELECT TOP (1) prioridad_snapshot FROM sop.determinacion_prioridad_incidencia
          WHERE incidencia_id=i.incidencia_id ORDER BY secuencia DESC) p
        WHERE ${date('s.fecha_recepcion')} AND ISNULL(e.estado_nuevo,'REGISTRADA') NOT IN ('RESUELTA','CERRADA','ANULADA')
        ORDER BY CASE p.prioridad_snapshot WHEN 'CRITICA' THEN 1 WHEN 'ALTA' THEN 2 WHEN 'MEDIA' THEN 3 WHEN 'BAJA' THEN 4 ELSE 5 END,
          i.incidencia_id DESC`),
    ]);
    return {
      generadoEn: new Date().toISOString(), bienes, incidencias, componentes, fichasPedido: fichas,
      atenciones, fichasBaja: bajas, stock, licencias, usuariosActivos, mensual, actividad,
      incidenciasEstado,
      incidenciasHoy: Number(incidenciasHoy[0]?.cantidad ?? 0),
      incidenciasAtendidas: Number(incidenciasAtendidas[0]?.cantidad ?? 0),
      incidenciasPrioritarias,
    };
  }

  private validDate(value?: string): string | undefined {
    return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
  }

  private async q(sql: string) {
    return (await this.db.query<{ etiqueta: string; cantidad: number }>(sql)).map((x) => ({ etiqueta: x.etiqueta, cantidad: Number(x.cantidad) }));
  }
}
