import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
@Injectable()
export class ReportesService {
  constructor(private readonly db: DatabaseService) {}
  async dashboard() {
    const [bienes, incidencias, componentes, fichas, atenciones, bajas, stock, licencias] = await Promise.all([
      this.q(
        'SELECT condicion etiqueta,COUNT(*) cantidad FROM inv.bien_tecnologico GROUP BY condicion',
      ),
      this.q("SELECT 'INCIDENCIAS' etiqueta,COUNT(*) cantidad FROM sop.incidencia"),
      this.q(
        "IF OBJECT_ID(N'stock.componente_accesorio',N'U') IS NULL SELECT 'NO_DISPONIBLE' etiqueta,CAST(0 AS INT) cantidad ELSE SELECT 'ACTIVOS' etiqueta,COUNT(*) cantidad FROM stock.componente_accesorio WHERE estado='ACTIVO'",
      ),
      this.q(
        "IF OBJECT_ID(N'sop.ficha_pedido',N'U') IS NULL SELECT 'NO_DISPONIBLE' etiqueta,CAST(0 AS INT) cantidad ELSE SELECT estado etiqueta,COUNT(*) cantidad FROM sop.ficha_pedido GROUP BY estado",
      ),
      this.q(
        "IF OBJECT_ID(N'tec.atencion_tecnica',N'U') IS NULL SELECT 'NO_DISPONIBLE' etiqueta,CAST(0 AS INT) cantidad ELSE SELECT estado etiqueta,COUNT(*) cantidad FROM tec.atencion_tecnica GROUP BY estado",
      ),
      this.q("IF OBJECT_ID(N'sop.ficha_baja',N'U') IS NULL SELECT 'NO_DISPONIBLE' etiqueta,CAST(0 AS INT) cantidad ELSE SELECT estado etiqueta,COUNT(*) cantidad FROM sop.ficha_baja GROUP BY estado"),
      this.q("IF OBJECT_ID(N'stock.movimiento_componente',N'U') IS NULL SELECT 'NO_DISPONIBLE' etiqueta,CAST(0 AS INT) cantidad ELSE SELECT 'MOVIMIENTOS_EFECTIVOS' etiqueta,COUNT(*) cantidad FROM stock.movimiento_componente WHERE estado='EFECTIVO'"),
      this.q("IF OBJECT_ID(N'sw.licencia_software',N'U') IS NULL SELECT 'NO_DISPONIBLE' etiqueta,CAST(0 AS INT) cantidad ELSE SELECT estado etiqueta,COUNT(*) cantidad FROM sw.licencia_software GROUP BY estado"),
    ]);
    return {
      generadoEn: new Date().toISOString(),
      bienes,
      incidencias,
      componentes,
      fichasPedido: fichas,
      atenciones,
      fichasBaja: bajas,
      stock,
      licencias,
    };
  }
  private async q(sql: string) {
    return (await this.db.query<{ etiqueta: string; cantidad: number }>(sql)).map((x) => ({
      etiqueta: x.etiqueta,
      cantidad: Number(x.cantidad),
    }));
  }
}
