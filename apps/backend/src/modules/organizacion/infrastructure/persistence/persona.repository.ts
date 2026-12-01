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
    apellidoPaterno: (row.apellidoPaterno as string | null) ?? null,
    apellidoMaterno: (row.apellidoMaterno as string | null) ?? null,
    dni: (row.dni as string | null) ?? null,
    fechaNacimiento: row.fechaNacimiento ? String(row.fechaNacimiento).slice(0, 10) : null,
    correoElectronico: (row.correoElectronico as string | null) ?? null,
    numeroTelefonico: (row.numeroTelefonico as string | null) ?? null,
    regimenLaboral: (row.regimenLaboral as 'NOMBRADO' | 'CAS' | 'LOCADOR' | null) ?? null,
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
        `INSERT INTO org.persona (nombres, apellidos, apellido_paterno, apellido_materno, dni, fecha_nacimiento, correo_electronico, numero_telefonico, regimen_laboral, observaciones, estado)
         OUTPUT inserted.persona_id AS personaId, inserted.nombres, inserted.apellidos,
                inserted.apellido_paterno AS apellidoPaterno, inserted.apellido_materno AS apellidoMaterno,
                inserted.dni, inserted.fecha_nacimiento AS fechaNacimiento, inserted.correo_electronico AS correoElectronico,
                inserted.numero_telefonico AS numeroTelefonico, inserted.regimen_laboral AS regimenLaboral,
                inserted.observaciones, inserted.estado, inserted.row_version AS rowVersion
         VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8, @9, @10);`,
        [input.nombres, input.apellidos, input.apellidoPaterno ?? null, input.apellidoMaterno ?? null, input.dni ?? null, input.fechaNacimiento ?? null, input.correoElectronico ?? null, input.numeroTelefonico ?? null, input.regimenLaboral ?? null, input.observaciones, input.estado],
      );
      return mapPersona(rows[0] as Record<string, unknown>);
    });
  }

  async update(id: number, input: Parameters<PersonaRepository['update']>[1]) {
    return this.database.transaction(async (runner) => {
      const current = await runner.query(
        `SELECT nombres, apellidos, apellido_paterno apellidoPaterno, apellido_materno apellidoMaterno, dni, fecha_nacimiento fechaNacimiento, correo_electronico correoElectronico, numero_telefonico numeroTelefonico, regimen_laboral regimenLaboral, observaciones, estado FROM org.persona WHERE persona_id = @0;`,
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
         SET nombres = @1, apellidos = @2, apellido_paterno = @3, apellido_materno = @4, dni = @5, fecha_nacimiento = @6, correo_electronico = @7, numero_telefonico = @8, regimen_laboral = @9, observaciones = @10, estado = @11
         OUTPUT inserted.persona_id AS personaId, inserted.nombres, inserted.apellidos,
                inserted.apellido_paterno AS apellidoPaterno, inserted.apellido_materno AS apellidoMaterno, inserted.dni,
                inserted.fecha_nacimiento AS fechaNacimiento, inserted.correo_electronico AS correoElectronico, inserted.numero_telefonico AS numeroTelefonico,
                inserted.regimen_laboral AS regimenLaboral, inserted.observaciones, inserted.estado, inserted.row_version AS rowVersion
         WHERE persona_id = @0 AND row_version = @12;`,
        [
          id,
          input.nombres ?? current[0].nombres, input.apellidos ?? current[0].apellidos,
          input.apellidoPaterno === undefined ? current[0].apellidoPaterno : input.apellidoPaterno,
          input.apellidoMaterno === undefined ? current[0].apellidoMaterno : input.apellidoMaterno,
          input.dni === undefined ? current[0].dni : input.dni, input.fechaNacimiento === undefined ? current[0].fechaNacimiento : input.fechaNacimiento,
          input.correoElectronico === undefined ? current[0].correoElectronico : input.correoElectronico, input.numeroTelefonico === undefined ? current[0].numeroTelefonico : input.numeroTelefonico,
          input.regimenLaboral === undefined ? current[0].regimenLaboral : input.regimenLaboral,
          input.observaciones === undefined ? current[0].observaciones : input.observaciones, input.estado ?? current[0].estado,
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
      `SELECT persona_id AS personaId, nombres, apellidos, apellido_paterno AS apellidoPaterno, apellido_materno AS apellidoMaterno, dni, fecha_nacimiento AS fechaNacimiento, correo_electronico AS correoElectronico, numero_telefonico AS numeroTelefonico, regimen_laboral AS regimenLaboral, observaciones, estado,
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
      `SELECT p.persona_id AS personaId, p.nombres, p.apellidos, p.apellido_paterno AS apellidoPaterno, p.apellido_materno AS apellidoMaterno, p.dni, p.fecha_nacimiento AS fechaNacimiento, p.correo_electronico AS correoElectronico, p.numero_telefonico AS numeroTelefonico, p.regimen_laboral AS regimenLaboral, p.observaciones, p.estado,
              p.row_version AS rowVersion,
              COUNT(1) OVER() AS totalItems
       FROM org.persona p
       LEFT JOIN seg.cuenta_usuario c ON c.persona_id = p.persona_id
       WHERE p.estado = 'ACTIVO'
         AND (c.cuenta_usuario_id IS NULL OR c.estado = 'ACTIVA')
         AND (@0 IS NULL OR p.nombres LIKE @0 OR p.apellidos LIKE @0)
       ORDER BY p.apellidos ASC, p.nombres ASC, p.persona_id ASC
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
