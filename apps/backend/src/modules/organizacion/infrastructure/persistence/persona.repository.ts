import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../../../infrastructure/database/database.service';
import { OrganizacionError } from '../../domain/organizacion.errors';
import { PersonaRepository } from '../../domain/repositories/organizacion.repositories';
import { encodeVersion } from '../../domain/organizacion.values';

function mapPersona(row: Record<string, unknown>) {
  return {
    personaId: Number(row.personaId),
    nombres: String(row.nombres),
    apellidos: String(row.apellidos),
    observaciones: (row.observaciones as string | null) ?? null,
    estado: row.estado as 'ACTIVO' | 'INACTIVO',
    version: encodeVersion(Buffer.from(row.rowVersion as Buffer)),
  };
}

@Injectable()
export class SqlPersonaRepository extends PersonaRepository {
  constructor(private readonly database: DatabaseService) {
    super();
  }

  async create(input: Parameters<PersonaRepository['create']>[0]) {
    return this.database.transaction(async (runner) => {
      const rows = await runner.query(
        `INSERT INTO org.persona (nombres, apellidos, observaciones, estado)
         OUTPUT inserted.persona_id AS personaId, inserted.nombres, inserted.apellidos,
                inserted.observaciones, inserted.estado, inserted.row_version AS rowVersion
         VALUES (@0, @1, @2, @3);`,
        [input.nombres, input.apellidos, input.observaciones, input.estado],
      );
      return mapPersona(rows[0] as Record<string, unknown>);
    });
  }

  async update(id: number, input: Parameters<PersonaRepository['update']>[1]) {
    return this.database.transaction(async (runner) => {
      const current = await runner.query(
        `SELECT nombres, apellidos, observaciones, estado FROM org.persona WHERE persona_id = @0;`,
        [id],
      );
      if (!current[0]) {
        throw new OrganizacionError(
          'ORGANIZACION_PERSONA_NO_ENCONTRADA',
          'La Persona no existe.',
          404,
        );
      }
      const rows = await runner.query(
        `UPDATE org.persona
         SET nombres = @1, apellidos = @2, observaciones = @3, estado = @4
         OUTPUT inserted.persona_id AS personaId, inserted.nombres, inserted.apellidos,
                inserted.observaciones, inserted.estado, inserted.row_version AS rowVersion
         WHERE persona_id = @0 AND row_version = @5;`,
        [
          id,
          input.nombres ?? current[0].nombres,
          input.apellidos ?? current[0].apellidos,
          input.observaciones === undefined ? current[0].observaciones : input.observaciones,
          input.estado ?? current[0].estado,
          input.version,
        ],
      );
      if (rows[0]) return mapPersona(rows[0] as Record<string, unknown>);
      throw new OrganizacionError(
        'ORGANIZACION_VERSION_CONFLICTO',
        'El registro fue modificado por otra operaciÃ³n.',
        409,
      );
    });
  }

  async get(id: number) {
    const rows = await this.database.query(
      `SELECT persona_id AS personaId, nombres, apellidos, observaciones, estado,
              row_version AS rowVersion
       FROM org.persona WHERE persona_id = @0;`,
      [id],
    );
    if (!rows[0]) {
      throw new OrganizacionError(
        'ORGANIZACION_PERSONA_NO_ENCONTRADA',
        'La Persona no existe.',
        404,
      );
    }
    return mapPersona(rows[0] as Record<string, unknown>);
  }

  async list(page: number, size: number, search?: string) {
    const offset = (page - 1) * size;
    const pattern = search ? `%${search}%` : null;
    const rows = await this.database.query(
      `SELECT persona_id AS personaId, nombres, apellidos, observaciones, estado,
              row_version AS rowVersion,
              COUNT(1) OVER() AS totalItems
       FROM org.persona
       WHERE @0 IS NULL OR nombres LIKE @0 OR apellidos LIKE @0
       ORDER BY apellidos ASC, nombres ASC, persona_id ASC
       OFFSET @1 ROWS FETCH NEXT @2 ROWS ONLY;`,
      [pattern, offset, size],
    );
    const totalItems = rows[0] ? Number((rows[0] as { totalItems: number }).totalItems) : 0;
    return {
      items: rows.map((row) => mapPersona(row as Record<string, unknown>)),
      pagination: { page, pageSize: size, totalItems, totalPages: Math.ceil(totalItems / size) },
    };
  }
}
