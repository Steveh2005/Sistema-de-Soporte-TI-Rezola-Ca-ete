import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../infrastructure/database/database.service';
import { SoporteError } from '../domain/soporte.errors';
import { decodeVersion, encodeVersion, textoRequerido } from '../domain/soporte.values';
import {
  ClasificacionIncidenciaRepository,
  type ClasificacionIncidenciaFila,
} from '../infrastructure/persistence/clasificacion-incidencia.repository';

export interface CrearClasificacionIncidencia {
  codigo: string;
  nombre: string;
  descripcion?: string | null;
}
export interface ActualizarClasificacionIncidencia extends CrearClasificacionIncidencia {
  estado: 'ACTIVO' | 'INACTIVO';
  version: string;
}

@Injectable()
export class ClasificacionIncidenciaService {
  constructor(
    private readonly database: DatabaseService,
    private readonly repository: ClasificacionIncidenciaRepository,
  ) {}

  listar() {
    return this.repository.listar().then((rows) => rows.map((row) => this.map(row)));
  }
  async obtenerPorId(id: number) {
    return this.map(await this.fila(id));
  }

  crear(input: CrearClasificacionIncidencia) {
    const data = this.data(input);
    return this.database.transaction(async (runner) => {
      const inserted = (await this.repository.crear(runner, data))[0];
      if (!inserted) throw new Error('No se obtuvo la Clasificacion creada.');
      return {
        clasificacionIncidenciaId: inserted.clasificacionIncidenciaId,
        version: encodeVersion(Buffer.from(inserted.rowVersion)),
      };
    });
  }

  actualizar(id: number, input: ActualizarClasificacionIncidencia) {
    const data = { ...this.data(input), estado: input.estado };
    if (data.estado !== 'ACTIVO' && data.estado !== 'INACTIVO')
      throw new SoporteError(
        'SOPORTE_CLASIFICACION_ESTADO_INVALIDO',
        'El estado no es valido.',
        422,
      );
    return this.database.transaction(async (runner) => {
      const changed = (
        await this.repository.actualizar(runner, id, decodeVersion(input.version), data)
      )[0];
      if (!changed)
        throw new SoporteError(
          'SOPORTE_CLASIFICACION_VERSION_CONFLICTO',
          'La Clasificacion fue modificada por otra operacion.',
          409,
        );
      return {
        clasificacionIncidenciaId: id,
        version: encodeVersion(Buffer.from(changed.rowVersion)),
      };
    });
  }

  private async fila(id: number): Promise<ClasificacionIncidenciaFila> {
    const row = (await this.repository.obtener(id))[0];
    if (!row)
      throw new SoporteError(
        'SOPORTE_CLASIFICACION_NO_ENCONTRADA',
        'La Clasificacion no existe.',
        404,
      );
    return row;
  }
  private data(input: CrearClasificacionIncidencia) {
    return {
      codigo: textoRequerido(input.codigo, 'El codigo'),
      nombre: textoRequerido(input.nombre, 'El nombre'),
      descripcion: input.descripcion ?? null,
    };
  }
  private map(row: ClasificacionIncidenciaFila) {
    const { rowVersion, ...value } = row;
    return { ...value, version: encodeVersion(Buffer.from(rowVersion)) };
  }
}
