import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../../infrastructure/database/database.service';

@Injectable()
export class IdentificadorBienRepository {
  constructor(private readonly database: DatabaseService) {}
  tipos() {
    return this.database.query(
      `SELECT tipo_identificador_bien_id AS tipoIdentificadorBienId,codigo,nombre,alcance_unicidad AS alcanceUnicidad,estado,row_version AS rowVersion FROM inv.tipo_identificador_bien WHERE estado='ACTIVO' ORDER BY nombre,tipo_identificador_bien_id;`,
    );
  }
  historial(bienId: number) {
    return this.database.query(
      `SELECT i.identificador_bien_id AS identificadorId,i.tipo_identificador_bien_id AS tipoIdentificadorBienId,t.codigo AS tipoCodigo,t.nombre AS tipoNombre,t.alcance_unicidad AS alcanceUnicidad,i.valor,i.periodo_anual AS periodoAnual,i.vigente_desde AS vigenteDesde,i.vigente_hasta AS vigenteHasta,t.estado AS tipoEstado,i.row_version AS rowVersion FROM inv.identificador_bien i INNER JOIN inv.tipo_identificador_bien t ON t.tipo_identificador_bien_id=i.tipo_identificador_bien_id WHERE i.bien_tecnologico_id=@0 ORDER BY i.vigente_desde DESC,i.identificador_bien_id DESC;`,
      [bienId],
    );
  }
  async bienExiste(r: QueryRunner, id: number) {
    return (
      await r.query(`SELECT 1 AS existe FROM inv.bien_tecnologico WHERE bien_tecnologico_id=@0;`, [
        id,
      ])
    )[0];
  }
  async tipo(r: QueryRunner, id: number) {
    return (
      await r.query(
        `SELECT tipo_identificador_bien_id AS tipoId,alcance_unicidad AS alcanceUnicidad,estado FROM inv.tipo_identificador_bien WHERE tipo_identificador_bien_id=@0;`,
        [id],
      )
    )[0];
  }
  cadena(r: QueryRunner, bienId: number, tipoId: number) {
    return r.query(
      `SELECT identificador_bien_id AS identificadorId,valor,vigente_desde AS vigenteDesde,vigente_hasta AS vigenteHasta,row_version AS rowVersion FROM inv.identificador_bien WITH (UPDLOCK,HOLDLOCK,INDEX(ix_identificador_bien_bien_tipo_desde)) WHERE bien_tecnologico_id=@0 AND tipo_identificador_bien_id=@1 ORDER BY vigente_desde DESC,identificador_bien_id DESC;`,
      [bienId, tipoId],
    );
  }
  global(r: QueryRunner, tipoId: number, valor: string, periodoAnual?: number) {
    return r.query(
      `SELECT bien_tecnologico_id AS bienId FROM inv.identificador_bien WITH (UPDLOCK,HOLDLOCK,INDEX(ix_identificador_bien_tipo_valor)) WHERE tipo_identificador_bien_id=@0 AND valor=@1 AND (@2 IS NULL OR periodo_anual=@2);`,
      [tipoId, valor, periodoAnual ?? null],
    );
  }
  fila(r: QueryRunner, bienId: number, id: number) {
    return r.query(
      `SELECT identificador_bien_id AS identificadorId,tipo_identificador_bien_id AS tipoId,valor,vigente_desde AS vigenteDesde,vigente_hasta AS vigenteHasta,row_version AS rowVersion FROM inv.identificador_bien WHERE bien_tecnologico_id=@0 AND identificador_bien_id=@1;`,
      [bienId, id],
    );
  }
  insertar(r: QueryRunner, bienId: number, tipoId: number, valor: string, desde: Date, periodoAnual?: number) {
    return r.query(
      `INSERT INTO inv.identificador_bien(bien_tecnologico_id,tipo_identificador_bien_id,valor,periodo_anual,vigente_desde,vigente_hasta) OUTPUT inserted.identificador_bien_id AS identificadorId,inserted.row_version AS rowVersion VALUES(@0,@1,@2,@4,@3,NULL);`,
      [bienId, tipoId, valor, desde, periodoAnual ?? null],
    );
  }
  cerrar(r: QueryRunner, id: number, hasta: Date, version: Buffer) {
    return r.query(
      `UPDATE inv.identificador_bien SET vigente_hasta=@1 OUTPUT inserted.row_version AS rowVersion WHERE identificador_bien_id=@0 AND row_version=@2 AND vigente_hasta IS NULL;`,
      [id, hasta, version],
    );
  }
}
