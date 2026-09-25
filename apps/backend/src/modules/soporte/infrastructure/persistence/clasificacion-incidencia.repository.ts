import { Injectable } from '@nestjs/common';
import type { QueryRunner } from 'typeorm';
import { DatabaseService } from '../../../../infrastructure/database/database.service';

export interface ClasificacionIncidenciaFila {
  clasificacionIncidenciaId: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  estado: 'ACTIVO' | 'INACTIVO';
  rowVersion: Buffer;
}

@Injectable()
export class ClasificacionIncidenciaRepository {
  constructor(private readonly database: DatabaseService) {}

  listar() {
    return this.database.query<ClasificacionIncidenciaFila>(
      `SELECT clasificacion_incidencia_id AS clasificacionIncidenciaId, codigo, nombre, descripcion,
              estado, row_version AS rowVersion
       FROM sop.clasificacion_incidencia
       ORDER BY nombre, clasificacion_incidencia_id;`,
    );
  }

  obtener(id: number) {
    return this.database.query<ClasificacionIncidenciaFila>(
      `SELECT clasificacion_incidencia_id AS clasificacionIncidenciaId, codigo, nombre, descripcion,
              estado, row_version AS rowVersion
       FROM sop.clasificacion_incidencia WHERE clasificacion_incidencia_id=@0;`,
      [id],
    );
  }

  crear(
    runner: QueryRunner,
    data: Omit<ClasificacionIncidenciaFila, 'clasificacionIncidenciaId' | 'rowVersion' | 'estado'>,
  ) {
    return runner.query(
      `INSERT sop.clasificacion_incidencia(codigo,nombre,descripcion)
       OUTPUT inserted.clasificacion_incidencia_id AS clasificacionIncidenciaId, inserted.row_version AS rowVersion
       VALUES(@0,@1,@2);`,
      [data.codigo, data.nombre, data.descripcion],
    ) as Promise<Array<{ clasificacionIncidenciaId: number; rowVersion: Buffer }>>;
  }

  actualizar(
    runner: QueryRunner,
    id: number,
    version: Buffer,
    data: Omit<ClasificacionIncidenciaFila, 'clasificacionIncidenciaId' | 'rowVersion'>,
  ) {
    return runner.query(
      `UPDATE sop.clasificacion_incidencia SET codigo=@2,nombre=@3,descripcion=@4,estado=@5
       OUTPUT inserted.row_version AS rowVersion
       WHERE clasificacion_incidencia_id=@0 AND row_version=@1;`,
      [id, version, data.codigo, data.nombre, data.descripcion, data.estado],
    ) as Promise<Array<{ rowVersion: Buffer }>>;
  }
}
